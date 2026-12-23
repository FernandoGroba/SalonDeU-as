"""Alta, búsqueda y cancelación de reservas."""

import secrets
from dataclasses import dataclass
from datetime import datetime, time, timedelta

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from ..extensions import db
from ..models import Booking, BookingBlock, BookingStatus, Professional, Service
from .availability import blocks_between, find_openings

CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # sin caracteres que se confundan


class SlotUnavailable(Exception):
    """El horario pedido no existe o acaba de ocuparse."""


class CancellationClosed(Exception):
    """El turno ya empezó y no puede cancelarse."""


@dataclass(frozen=True)
class Customer:
    name: str
    email: str
    phone: str


def create_booking(
    service: Service,
    professional: Professional | None,
    starts_at: datetime,
    customer: Customer,
    now: datetime,
    tone: str | None = None,
) -> Booking:
    """Reserva un horario. Sin profesional, asigna a quien tenga menos turnos ese día."""
    day = starts_at.date()
    pool = [professional] if professional else service.professionals
    free = find_openings(service, pool, day, day, now).get(day, {}).get(starts_at.time(), [])
    ends_at = starts_at + timedelta(minutes=service.duration_minutes)
    service_id, price = service.id, service.price
    load = {item.id: _bookings_on(item.id, starts_at) for item in free}

    for professional_id in sorted(load, key=load.get):
        booking = Booking(
            code=_new_code(),
            service_id=service_id,
            professional_id=professional_id,
            starts_at=starts_at,
            ends_at=ends_at,
            price=price,
            tone=tone,
            customer_name=customer.name,
            customer_email=customer.email,
            customer_phone=customer.phone,
            created_at=now,
            blocks=[
                BookingBlock(professional_id=professional_id, starts_at=block)
                for block in blocks_between(starts_at, ends_at)
            ],
        )
        db.session.add(booking)
        try:
            db.session.commit()
        except IntegrityError:  # alguien ocupó el horario entre la consulta y el alta
            db.session.rollback()
            continue
        return booking
    raise SlotUnavailable


def cancel_booking(booking: Booking, now: datetime) -> None:
    if booking.is_cancelled:
        return
    if booking.starts_at <= now:
        raise CancellationClosed
    booking.status = BookingStatus.CANCELLED
    booking.blocks.clear()  # libera la agenda
    db.session.commit()


def find_booking(code: str, email: str | None = None) -> Booking | None:
    booking = db.session.scalar(select(Booking).where(Booking.code == code.strip().upper()))
    if booking and email is not None and booking.customer_email != email.strip().lower():
        return None
    return booking


def _bookings_on(professional_id: int, moment: datetime) -> int:
    start = datetime.combine(moment.date(), time.min)
    return db.session.scalar(
        select(func.count(Booking.id)).where(
            Booking.professional_id == professional_id,
            Booking.status == BookingStatus.CONFIRMED,
            Booking.starts_at >= start,
            Booking.starts_at < start + timedelta(days=1),
        )
    )


def _new_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(8))

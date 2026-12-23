"""Reservas. Las fechas se guardan en hora local de Buenos Aires, sin zona."""

from datetime import datetime
from enum import StrEnum

from sqlalchemy import ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..data.tones import TONES
from ..extensions import db
from .catalog import Professional, Service


class BookingStatus(StrEnum):
    CONFIRMED = "confirmada"
    CANCELLED = "cancelada"


class Booking(db.Model):
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(unique=True)
    service_id: Mapped[int] = mapped_column(ForeignKey("service.id"))
    professional_id: Mapped[int] = mapped_column(ForeignKey("professional.id"))
    starts_at: Mapped[datetime] = mapped_column(index=True)
    ends_at: Mapped[datetime]
    price: Mapped[int]  # precio al momento de reservar
    tone: Mapped[str | None]  # vacío: se elige en el salón
    customer_name: Mapped[str]
    customer_email: Mapped[str] = mapped_column(index=True)
    customer_phone: Mapped[str]
    status: Mapped[BookingStatus] = mapped_column(default=BookingStatus.CONFIRMED)
    created_at: Mapped[datetime]

    service: Mapped[Service] = relationship()
    professional: Mapped[Professional] = relationship()
    blocks: Mapped[list[BookingBlock]] = relationship(cascade="all, delete-orphan")

    @property
    def is_cancelled(self) -> bool:
        return self.status == BookingStatus.CANCELLED

    @property
    def tone_name(self) -> str:
        return TONES[self.tone].name if self.tone in TONES else "Se elige en el salón"


class BookingBlock(db.Model):
    """Cuarto de hora ocupado de una agenda.

    La restricción única hace que la base rechace un turno doble aunque dos
    personas confirmen el mismo horario a la vez.
    """

    __table_args__ = (UniqueConstraint("professional_id", "starts_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("booking.id"), index=True)
    professional_id: Mapped[int] = mapped_column(ForeignKey("professional.id"))
    starts_at: Mapped[datetime]

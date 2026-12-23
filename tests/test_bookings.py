from datetime import date, datetime, time

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from salon.extensions import db
from salon.models import BookingBlock, Professional, Service
from salon.services import bookings
from salon.services.availability import find_openings
from salon.services.bookings import (
    CancellationClosed,
    Customer,
    SlotUnavailable,
    cancel_booking,
    create_booking,
    find_booking,
)

CUSTOMER = Customer("Ana Prueba", "ana@example.com", "1155550100")
TUESDAY = date(2027, 3, 2)


def get(model, slug):
    return db.session.scalar(select(model).where(model.slug == slug))


def times(service, professional, day, now):
    return list(find_openings(service, [professional], day, day, now).get(day, {}))


def at(hour, minute=0):
    return datetime.combine(TUESDAY, time(hour, minute))


def test_shift_limits_and_duration(app, now):
    ines, service = get(Professional, "ines-duarte"), get(Service, "manicura-rusa")
    free = times(service, ines, TUESDAY, now)
    assert free[0] == time(10)
    assert free[-1] == time(16, 30)  # 75 minutos: termina 17:45, antes de las 18


def test_closed_on_mondays_holidays_and_outside_window(app, now):
    ines, service = get(Professional, "ines-duarte"), get(Service, "semipermanente")
    assert times(service, ines, date(2027, 3, 1), now) == []
    assert times(service, ines, date(2027, 5, 1), datetime(2027, 4, 20, 9)) == []  # feriado, sábado
    assert times(service, ines, date(2027, 6, 1), now) == []  # a más de 60 días


def test_minimum_notice(app):
    ines, service = get(Professional, "ines-duarte"), get(Service, "semipermanente")
    assert times(service, ines, TUESDAY, at(11, 10))[0] == time(13, 30)


def test_booking_blocks_overlapping_times(app, now):
    ines, service = get(Professional, "ines-duarte"), get(Service, "semipermanente")
    create_booking(service, ines, at(12), CUSTOMER, now)
    free = times(service, ines, TUESDAY, now)
    assert time(11) in free and time(13) in free
    assert not {time(11, 30), time(12), time(12, 30)} & set(free)
    with pytest.raises(SlotUnavailable):
        create_booking(service, ines, at(12, 30), CUSTOMER, now)


def test_database_rejects_double_booking(app, now):
    ines, service = get(Professional, "ines-duarte"), get(Service, "semipermanente")
    booking = create_booking(service, ines, at(12), CUSTOMER, now)
    db.session.add(BookingBlock(booking_id=booking.id, professional_id=ines.id, starts_at=at(12)))
    with pytest.raises(IntegrityError):
        db.session.commit()
    db.session.rollback()


def test_race_between_check_and_insert(app, now, monkeypatch):
    """Dos personas ven libre el mismo horario: la segunda recibe un aviso."""
    ines, service = get(Professional, "ines-duarte"), get(Service, "semipermanente")
    stale = find_openings(service, [ines], TUESDAY, TUESDAY, now)
    create_booking(service, ines, at(12), CUSTOMER, now)
    monkeypatch.setattr(bookings, "find_openings", lambda *args: stale)
    with pytest.raises(SlotUnavailable):
        create_booking(service, ines, at(12), CUSTOMER, now)


def test_no_preference_shares_the_load(app, now):
    service = get(Service, "semipermanente")
    first = create_booking(service, None, at(12), CUSTOMER, now)
    second = create_booking(service, None, at(14), CUSTOMER, now)
    assert first.professional_id != second.professional_id


def test_cancel_frees_the_slot(app, now):
    ines, service = get(Professional, "ines-duarte"), get(Service, "semipermanente")
    booking = create_booking(service, ines, at(12), CUSTOMER, now)
    cancel_booking(booking, now)
    assert booking.is_cancelled
    assert time(12) in times(service, ines, TUESDAY, now)


def test_cannot_cancel_after_start(app, now):
    service = get(Service, "semipermanente")
    booking = create_booking(service, None, at(12), CUSTOMER, now)
    with pytest.raises(CancellationClosed):
        cancel_booking(booking, at(12))


def test_lookup_needs_matching_email(app, now):
    booking = create_booking(get(Service, "semipermanente"), None, at(12), CUSTOMER, now)
    assert find_booking(booking.code.lower(), "ANA@example.com") is booking
    assert find_booking(booking.code, "otra@example.com") is None

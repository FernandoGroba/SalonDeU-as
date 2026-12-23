"""Mide el sistema real con 100, 1.000, 10.000 y 100.000 reservas guardadas.

Usa una base temporal: nunca toca `instance/salon.db`.
"""

import random
import tempfile
from datetime import datetime, time, timedelta
from pathlib import Path

from sqlalchemy import func, insert, select

from salon import create_app
from salon.config import TestConfig
from salon.data.catalog import seed_catalog
from salon.extensions import db
from salon.models import Booking, BookingBlock, BookingStatus, Professional, Service
from salon.services.availability import BLOCK, booking_window, find_openings, local_now
from salon.services.bookings import Customer, cancel_booking, create_booking, find_booking

from .timing import SIZES, measure, save

HOUR = timedelta(hours=1)
CUSTOMER = Customer("Ana Prueba", "ana@example.com", "1155550100")


def fill(size: int, last_day) -> None:
    """Turnos de una hora desde el final de la agenda hacia atrás, con 30% de huecos."""
    rng = random.Random(7)
    people = db.session.scalars(select(Professional.id)).all()
    service_id = db.session.scalar(select(Service.id))
    bookings, blocks, day = [], [], last_day
    while len(bookings) < size:
        for person in people:
            for hour in range(10, 19):
                if len(bookings) == size or rng.random() < 0.3:
                    continue
                start = datetime.combine(day, time(hour))
                number = len(bookings) + 1
                bookings.append(
                    {
                        "id": number,
                        "code": f"T{number:07}",
                        "service_id": service_id,
                        "professional_id": person,
                        "starts_at": start,
                        "ends_at": start + HOUR,
                        "price": 1,
                        "customer_name": "Prueba",
                        "customer_email": f"persona{number}@example.com",
                        "customer_phone": "1155550100",
                        "status": BookingStatus.CONFIRMED,
                        "created_at": start,
                    }
                )
                blocks += [
                    {
                        "booking_id": number,
                        "professional_id": person,
                        "starts_at": start + BLOCK * i,
                    }
                    for i in range(4)
                ]
        day -= timedelta(days=1)
    db.session.execute(insert(Booking), bookings)
    db.session.execute(insert(BookingBlock), blocks)
    db.session.commit()


def measure_size(size: int, folder: Path) -> dict[str, float]:
    class Config(TestConfig):
        SQLALCHEMY_DATABASE_URI = f"sqlite:///{(folder / f'{size}.db').as_posix()}"

    app = create_app(Config)
    with app.app_context():
        db.create_all()
        seed_catalog()
        now = local_now()
        first, last = booking_window(now)
        fill(size, last)
        assert db.session.scalar(select(func.count(Booking.id))) == size

        service = db.session.scalar(select(Service).where(Service.slug == "semipermanente"))
        code, email = f"T{size // 2:07}", f"persona{size // 2}@example.com"
        client = app.test_client()

        def openings():
            return find_openings(service, service.professionals, first, last, now)

        def by_email():
            query = select(Booking.id).where(Booking.customer_email == email)
            return db.session.scalar(query)

        def page():
            return client.get("/reservas/?servicio=semipermanente")

        assert find_booking(code).customer_email == email and by_email() == size // 2
        assert page().status_code == 200
        free = openings()
        times = {
            "Buscar una reserva por código": measure(lambda: find_booking(code)),
            "Buscar por email": measure(by_email),
            "Calcular horarios libres de 60 días": measure(openings, budget=0.1),
            "Abrir la página de reserva": measure(page, budget=0.1),
        }
        # Cada alta ocupa un horario distinto, así que se miden cinco días diferentes.
        slots = iter([datetime.combine(day, next(iter(hours))) for day, hours in free.items()][-6:])
        times["Confirmar una reserva"] = measure(
            lambda: create_booking(service, None, next(slots), CUSTOMER, now), budget=0
        )
        assert db.session.scalar(select(func.count(Booking.id))) == size + 6
        booked = iter(db.session.scalars(select(Booking).where(Booking.id > size)).all())
        times["Cancelar una reserva"] = measure(lambda: cancel_booking(next(booked), now), budget=0)
        db.session.remove()
        db.engine.dispose()
    return {name: value / 1000 for name, value in times.items()}


def run() -> None:
    with tempfile.TemporaryDirectory() as folder:
        results = {size: measure_size(size, Path(folder)) for size in SIZES}
    save(
        "system",
        "Sistema completo",
        "Milisegundos por operación según las reservas guardadas. Menos es mejor.",
        [
            (name, "sitio", {size: results[size][name] for size in SIZES})
            for name in results[SIZES[0]]
        ],
    )


if __name__ == "__main__":
    run()

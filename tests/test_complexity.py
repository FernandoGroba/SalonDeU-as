"""Ninguna consulta sobre reservas puede recorrer la tabla entera: máximo O(log n)."""

import re

import pytest
from sqlalchemy import event, select

from salon.extensions import db
from salon.models import Booking

# Catálogo que la página muestra completo: leerlo entero es el objetivo.
LISTED_IN_FULL = {"service", "professional"}
BOOKING = {
    "servicio": "semipermanente",
    "fecha": "2027-03-02",
    "hora": "12:00",
    "tono": "fucsia",
    "nombre": "Ana Prueba",
    "email": "ana@example.com",
    "telefono": "11 5555 0100",
}


@pytest.fixture
def queries(app):
    """Consultas ejecutadas durante el test, con sus parámetros."""
    seen = []

    def record(_conn, _cursor, statement, parameters, _context, _many):
        if statement.startswith(("SELECT", "UPDATE", "DELETE")):
            seen.append((statement, parameters))

    event.listen(db.engine, "before_cursor_execute", record)
    yield seen
    event.remove(db.engine, "before_cursor_execute", record)


def full_scans(queries) -> set[str]:
    """Tablas que SQLite recorrería enteras, según su propio plan."""
    scans = set()
    cursor = db.session.connection().connection.cursor()
    for statement, parameters in list(queries):
        if isinstance(parameters, list):
            parameters = parameters[0]
        for *_, detail in cursor.execute(f"EXPLAIN QUERY PLAN {statement}", parameters):
            if match := re.match(r"SCAN (\w+)", detail):
                scans.add(match[1])
    return scans


def test_every_step_of_a_booking_uses_an_index(client, queries):
    client.get("/")
    client.get("/reservas/?servicio=semipermanente")
    location = client.post("/reservas/", data=BOOKING).location
    client.get(location)
    code = location.strip("/").split("/")[-1]
    client.post("/reservas/consultar", data={"codigo": code, "email": BOOKING["email"]})
    client.post(f"/reservas/{code}/cancelar")
    assert "Turno cancelado" in client.get(location).text

    assert any("booking_block" in statement for statement, _ in queries)
    assert full_scans(queries) <= LISTED_IN_FULL


def test_bookings_can_be_found_by_email(app, queries):
    db.session.scalars(select(Booking).where(Booking.customer_email == "ana@example.com")).all()
    assert full_scans(queries) == set()

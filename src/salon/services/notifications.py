"""Correo de confirmación.

Todavía no se envía nada: el texto se guarda en `instance/outbox/`. Para enviarlo
de verdad, reemplazar el cuerpo de `_deliver` por el proveedor elegido.
"""

from pathlib import Path

from flask import current_app, render_template

from ..models import Booking


def booking_confirmed(booking: Booking) -> None:
    _deliver(booking.code, render_template("emails/confirmation.txt", booking=booking))


def _deliver(name: str, body: str) -> None:
    if current_app.testing:
        return
    outbox = Path(current_app.instance_path) / "outbox"
    outbox.mkdir(parents=True, exist_ok=True)
    (outbox / f"{name}.txt").write_text(body, encoding="utf-8")

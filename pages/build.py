"""Genera la versión estática para GitHub Pages en `dist/pages`.

Pages no ejecuta Python: las páginas salen de las mismas plantillas de Flask y la reserva
funciona en el navegador con `demo.js`, que guarda los turnos solo en ese dispositivo.
"""

import json
import re
import shutil
import tempfile
from pathlib import Path

from flask import Flask
from sqlalchemy import select

from salon import create_app
from salon.config import TestConfig
from salon.data.catalog import seed_catalog
from salon.data.legal import PAGES
from salon.data.tones import TONES
from salon.extensions import db
from salon.filters import MONTHS, WEEKDAYS, clock, duration, price
from salon.models import Professional, Service
from salon.services.availability import local_now, next_openings

HERE = Path(__file__).parent
OUTPUT = HERE.parent / "dist" / "pages"
SCRIPTS = ("availability.js", "demo.js", "demo-store.js", "admin.js")
NOTICE = (
    "Esto es una demostración: la reserva se guarda solo en este navegador y el salón no existe. "
    "Conviene usar datos inventados."
)


def demo_data(app: Flask) -> dict:
    """Catálogo y reglas que necesita `demo.js`, tomados de la misma fuente que el sitio."""
    config = app.config
    services = db.session.scalars(select(Service).order_by(Service.position))
    people = db.session.scalars(select(Professional).order_by(Professional.position))
    return {
        "services": [
            {
                "slug": item.slug,
                "name": item.name,
                "category": item.category,
                "description": item.description,
                "minutes": item.duration_minutes,
                "duration": duration(item.duration_minutes),
                "price": price(item.price),
                "priceAmount": item.price,
                "position": item.position,
                "professionals": [person.slug for person in item.professionals],
                "active": True,
            }
            for item in services
        ],
        "professionals": [
            {
                "slug": person.slug,
                "name": person.name,
                "specialty": person.specialty,
                "position": person.position,
                "active": True,
                "shifts": {
                    shift.weekday: [
                        shift.starts.hour * 60 + shift.starts.minute,
                        shift.ends.hour * 60 + shift.ends.minute,
                    ]
                    for shift in person.shifts
                },
            }
            for person in people
        ],
        "tones": {
            slug: {**tone._asdict(), "active": True} for slug, tone in TONES.items()
        },
        "weekdays": WEEKDAYS,
        "months": MONTHS,
        "timezone": str(config["TIMEZONE"]),
        "windowDays": config["BOOKING_WINDOW_DAYS"],
        "noticeMinutes": config["BOOKING_MIN_NOTICE_MINUTES"],
        "stepMinutes": config["BOOKING_STEP_MINUTES"],
        "closedDays": [f"{month:02}-{day:02}" for month, day in sorted(config["CLOSED_DAYS"])],
    }


def booking_pages(client) -> tuple[str, str]:
    """El detalle de un turno confirmado y el de uno cancelado, como modelos."""
    now = local_now()
    service = db.session.scalar(select(Service).where(Service.slug == "semipermanente"))
    day, times = next_openings(service, now)[-1]
    contact = {"nombre": "Modelo", "email": "modelo@example.com", "telefono": "11 5555 0100"}
    choice = {"servicio": service.slug, "fecha": day.isoformat(), "hora": clock(times[0])}
    location = client.post("/reservas/", data=contact | choice).location
    confirmed = client.get(location).text
    client.post(f"{location}cancelar")
    return confirmed, client.get(location).text


def adapt(html: str, folder: str) -> str:
    """Enlaces relativos, para que el sitio funcione dentro de cualquier carpeta."""
    root = "../" * (folder.count("/") + 1) if folder else "./"
    html = html.replace('"/reservas/consultar"', '"/reservas/consultar/"')
    html = re.sub(r'((?:href|src|srcset|action)="|, )/(?!/)', rf"\1{root}", html)
    html = re.sub(r'\s*<input[^>]*name="csrf_token"[^>]*>', "", html)
    if folder.startswith("reservas"):
        html = html.replace("</h1>", f'</h1>\n  <p class="lead">{NOTICE}</p>')
    script = f'<script src="{root}static/js/demo.js" type="module"></script>\n  '
    if not folder:
        script += f'<script src="{root}static/js/catalog-ui.js" type="module"></script>\n  '
        html = html.replace(
            "</div>\n</header>",
            '<a class="btn btn--quiet admin-entry" href="./admin/">Panel de demo</a>\n'
            "  </div>\n"
            "</header>",
            1,
        )
    return html.replace(
        f'<script src="{root}static/js/app.js"', f'{script}<script src="{root}static/js/app.js"'
    )


def build() -> None:
    shutil.rmtree(OUTPUT, ignore_errors=True)
    shutil.copytree(HERE.parent / "src" / "salon" / "static", OUTPUT / "static")
    for name in SCRIPTS:
        shutil.copy(HERE / name, OUTPUT / "static" / "js" / name)
    shutil.copy(HERE / "catalog-ui.js", OUTPUT / "static" / "js" / "catalog-ui.js")

    with tempfile.TemporaryDirectory() as folder:

        class Config(TestConfig):
            SQLALCHEMY_DATABASE_URI = f"sqlite:///{(Path(folder) / 'pages.db').as_posix()}"

        app = create_app(Config)
        with app.app_context():
            db.create_all()
            seed_catalog()
            client = app.test_client()
            pages = {
                "": client.get("/").text,
                "reservas": client.get("/reservas/").text,
                "reservas/consultar": client.get("/reservas/consultar").text,
            }
            pages |= {f"legales/{slug}": client.get(f"/legales/{slug}/").text for slug in PAGES}
            confirmed, cancelled = booking_pages(client)
            body = re.search(r'<main id="main">(.*?)</main>', cancelled, re.S)[1]
            template = f'<template id="cancelled">{body}</template>\n</body>'
            pages["reservas/detalle"] = confirmed.replace("</body>", template)
            data = json.dumps(demo_data(app), ensure_ascii=False)
            db.session.remove()
            db.engine.dispose()

    for folder, html in pages.items():
        target = OUTPUT / folder / "index.html"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(adapt(html, folder), encoding="utf-8")
    admin = OUTPUT / "admin" / "index.html"
    admin.parent.mkdir(parents=True, exist_ok=True)
    admin.write_text((HERE / "admin.html").read_text(encoding="utf-8"), encoding="utf-8")
    (OUTPUT / "static" / "js" / "data.js").write_text(f"export default {data};\n", encoding="utf-8")
    print(f"{len(pages)} páginas en {OUTPUT}")


if __name__ == "__main__":
    build()

"""Estado del formulario de reserva, leído de la URL o del envío.

Cada valor se valida contra la disponibilidad real: lo que no corresponde se
descarta y la persona vuelve a ese paso.
"""

from calendar import Calendar
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta

from sqlalchemy import select

from ...data.tones import TONES
from ...extensions import db
from ...models import Professional, Service
from ...services.availability import Openings, booking_window, find_openings


@dataclass
class Selection:
    services: list[Service]
    service: Service | None = None
    professional: Professional | None = None
    day: date | None = None
    time: time | None = None
    tone: str | None = None
    month: date | None = None
    openings: Openings = field(default_factory=dict)
    previous_month: date | None = None
    next_month: date | None = None

    @property
    def is_complete(self) -> bool:
        return self.time is not None

    @property
    def starts_at(self) -> datetime | None:
        return datetime.combine(self.day, self.time) if self.is_complete else None

    @property
    def weeks(self) -> list[list[date]]:
        return Calendar().monthdatescalendar(self.month.year, self.month.month)

    @property
    def day_times(self) -> list[time]:
        return list(self.openings.get(self.day, {}))


def read_selection(values: Mapping[str, str], now: datetime) -> Selection:
    services = db.session.scalars(select(Service).order_by(Service.position)).all()
    selection = Selection(services=list(services))
    selection.tone = values.get("tono") if values.get("tono") in TONES else None
    selection.service = _by_slug(services, values.get("servicio"))
    if selection.service is None:
        # Desde la tabla del equipo se llega con profesional y sin servicio.
        team = db.session.scalars(select(Professional)).all()
        selection.professional = _by_slug(team, values.get("profesional"))
        if selection.professional:
            offered = set(selection.professional.services)
            selection.services = [item for item in services if item in offered]
        return selection

    team = selection.service.professionals
    selection.professional = _by_slug(team, values.get("profesional"))
    pool = [selection.professional] if selection.professional else team

    first, last = booking_window(now)
    openings = find_openings(selection.service, pool, first, last, now)
    day = _parse(date.fromisoformat, values.get("fecha"))
    selection.day = day if day in openings else None

    first_month, last_month = first.replace(day=1), last.replace(day=1)
    requested = _parse(lambda raw: date.fromisoformat(f"{raw}-01"), values.get("mes"))
    fallback = selection.day or next(iter(openings), first)
    month = requested or fallback.replace(day=1)
    selection.month = min(max(month, first_month), last_month)
    if selection.month > first_month:
        selection.previous_month = (selection.month - timedelta(days=1)).replace(day=1)
    if selection.month < last_month:
        selection.next_month = (selection.month + timedelta(days=32)).replace(day=1)

    selection.openings = openings
    chosen = _parse(time.fromisoformat, values.get("hora"))
    selection.time = chosen if chosen in selection.day_times else None
    return selection


def _by_slug(items, slug):
    return next((item for item in items if item.slug == slug), None)


def _parse(parser, raw):
    try:
        return parser(raw) if raw else None
    except ValueError:
        return None

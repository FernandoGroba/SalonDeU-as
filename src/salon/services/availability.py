"""Cálculo de horarios libres."""

from collections import defaultdict
from collections.abc import Sequence
from datetime import date, datetime, time, timedelta

from flask import current_app
from sqlalchemy import select

from ..extensions import db
from ..models import BookingBlock, Professional, Service

BLOCK = timedelta(minutes=15)

# {día: {hora: [profesionales libres]}}
Openings = dict[date, dict[time, list[Professional]]]


def local_now() -> datetime:
    """Hora actual en Buenos Aires, sin zona, igual que en la base."""
    return datetime.now(current_app.config["TIMEZONE"]).replace(tzinfo=None)


def booking_window(now: datetime) -> tuple[date, date]:
    first = now.date()
    return first, first + timedelta(days=current_app.config["BOOKING_WINDOW_DAYS"])


def blocks_between(starts_at: datetime, ends_at: datetime) -> list[datetime]:
    count = -(-(ends_at - starts_at) // BLOCK)
    return [starts_at + BLOCK * index for index in range(count)]


def find_openings(
    service: Service,
    professionals: Sequence[Professional],
    first: date,
    last: date,
    now: datetime,
) -> Openings:
    """Horarios libres para un servicio entre dos fechas, ambas incluidas."""
    config = current_app.config
    window_start, window_end = booking_window(now)
    first, last = max(first, window_start), min(last, window_end)
    if first > last or not professionals:
        return {}

    earliest = now + timedelta(minutes=config["BOOKING_MIN_NOTICE_MINUTES"])
    step = timedelta(minutes=config["BOOKING_STEP_MINUTES"])
    length = timedelta(minutes=service.duration_minutes)
    busy = _busy_blocks(professionals, first, last)

    openings: Openings = {}
    for offset in range((last - first).days + 1):
        day = first + timedelta(days=offset)
        if (day.month, day.day) in config["CLOSED_DAYS"]:
            continue
        times: dict[time, list[Professional]] = defaultdict(list)
        for professional in professionals:
            shift = professional.shift_on(day.weekday())
            if shift is None:
                continue
            start = datetime.combine(day, shift.starts)
            closing = datetime.combine(day, shift.ends)
            while start + length <= closing:
                taken = busy[professional.id].intersection(blocks_between(start, start + length))
                if start >= earliest and not taken:
                    times[start.time()].append(professional)
                start += step
        if times:
            openings[day] = dict(sorted(times.items()))
    return openings


def next_openings(service: Service, now: datetime, days: int = 4, per_day: int = 4):
    """Los próximos días con lugar y algunos horarios repartidos en cada uno."""
    first, _ = booking_window(now)
    openings = find_openings(service, service.professionals, first, first + timedelta(days=21), now)
    return [(day, _spread(list(times), per_day)) for day, times in list(openings.items())[:days]]


def _spread(times: list[time], count: int) -> list[time]:
    if len(times) <= count:
        return times
    return [times[index * (len(times) - 1) // (count - 1)] for index in range(count)]


def _busy_blocks(professionals, first: date, last: date) -> dict[int, set[datetime]]:
    rows = db.session.execute(
        select(BookingBlock.professional_id, BookingBlock.starts_at).where(
            BookingBlock.professional_id.in_([item.id for item in professionals]),
            BookingBlock.starts_at >= datetime.combine(first, time.min),
            BookingBlock.starts_at < datetime.combine(last + timedelta(days=1), time.min),
        )
    )
    busy: dict[int, set[datetime]] = defaultdict(set)
    for professional_id, starts_at in rows:
        busy[professional_id].add(starts_at)
    return busy

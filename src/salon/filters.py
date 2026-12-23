"""Filtros de Jinja para mostrar fechas, precios y duraciones en castellano."""

from datetime import date, time

from flask import Flask

WEEKDAYS = ("lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo")
MONTHS = (
    "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
    "agosto", "septiembre", "octubre", "noviembre", "diciembre",
)  # fmt: skip


def price(value: int) -> str:
    return "$\u00a0" + f"{value:,}".replace(",", ".")


def duration(minutes: int) -> str:
    hours, rest = divmod(minutes, 60)
    if not hours:
        return f"{rest}\u00a0min"
    return f"{hours}\u00a0h" + (f" {rest}\u00a0min" if rest else "")


def long_date(value: date) -> str:
    return f"{WEEKDAYS[value.weekday()]} {value.day} de {MONTHS[value.month - 1]}"


def weekday(value: date) -> str:
    return WEEKDAYS[value.weekday()]


def month_name(value: date) -> str:
    return f"{MONTHS[value.month - 1]} de {value.year}"


def clock(value: time) -> str:
    return value.strftime("%H:%M")


def register_filters(app: Flask) -> None:
    for function in (price, duration, long_date, weekday, month_name, clock):
        app.add_template_filter(function)

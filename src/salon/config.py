"""Configuración de la aplicación y datos del local."""

import os
from dataclasses import dataclass
from zoneinfo import ZoneInfo


@dataclass(frozen=True)
class Studio:
    """Datos del local. Cambiar el nombre acá lo cambia en todo el sitio."""

    name: str = "Nácar"
    neighbourhood: str = "Recoleta"
    city: str = "Ciudad de Buenos Aires"
    address: str = "Pasaje Nácar 22"  # dirección ficticia
    email: str = "hola@nacar.example"  # dominio reservado, no recibe correo
    hours: str = "Martes a sábado, de 10 a 20"
    # El local es ficticio: cada enlace abre la red, no un perfil. Reemplazar por los propios.
    social: tuple[tuple[str, str, str], ...] = (
        ("instagram", "Instagram", "https://www.instagram.com/"),
        ("tiktok", "TikTok", "https://www.tiktok.com/"),
        ("facebook", "Facebook", "https://www.facebook.com/"),
        ("pinterest", "Pinterest", "https://www.pinterest.com/"),
    )


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY")
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL", "sqlite:///salon.db")
    SESSION_COOKIE_SAMESITE = "Lax"

    STUDIO = Studio()
    TIMEZONE = ZoneInfo("America/Argentina/Buenos_Aires")

    BOOKING_WINDOW_DAYS = 60
    BOOKING_MIN_NOTICE_MINUTES = 120
    BOOKING_STEP_MINUTES = 30
    # Feriados de fecha fija en que el local cierra: (mes, día)
    CLOSED_DAYS = frozenset({(1, 1), (5, 1), (5, 25), (7, 9), (12, 8), (12, 25)})


class TestConfig(Config):
    TESTING = True
    SECRET_KEY = "solo-para-tests"
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    WTF_CSRF_ENABLED = False

"""Catálogo inicial (ficticio). Se carga con `flask init-db`."""

from datetime import time

from sqlalchemy import select

from ..extensions import db
from ..models import Professional, Service, Shift

# slug, nombre, categoría, descripción, minutos, precio en pesos
SERVICES = [
    ("manicura-clasica", "Manicura clásica", "Manos", "Limado, cutículas y esmalte tradicional.", 45, 38_000),
    ("semipermanente", "Semipermanente", "Manos", "Color de brillo intenso, sin tiempo de secado.", 60, 54_000),
    ("manicura-rusa", "Manicura rusa", "Manos", "Cutícula trabajada en seco, al detalle.", 75, 62_000),
    ("kapping-gel", "Kapping en gel", "Extensiones", "Una capa que refuerza la uña natural.", 90, 78_000),
    ("soft-gel", "Soft gel", "Extensiones", "Largo y forma a elección, con aspecto liviano.", 120, 96_000),
    ("nail-art", "Nail art de autor", "Extensiones", "Un diseño pintado a mano, pieza única.", 120, 110_000),
    ("ritual-manos", "Ritual de manos", "Rituales", "Exfoliación, máscara tibia y masaje.", 60, 68_000),
    ("pedicura-spa", "Pedicura spa", "Rituales", "Baño de sales, masaje y esmaltado.", 75, 74_000),
]  # fmt: skip

ALL = [service[0] for service in SERVICES]
# slug, nombre, especialidad, servicios, días (1 = martes), entrada, salida
PROFESSIONALS = [
    ("ines-duarte", "Inés Duarte", "Manicura rusa", ALL[:4], (1, 2, 3, 4, 5), 10, 18),
    ("olivia-ferran", "Olivia Ferrán", "Nail art", ALL[:6], (1, 2, 3, 4), 12, 20),
    ("camila-roth", "Camila Roth", "Extensiones", ALL[1:6], (2, 3, 4, 5), 10, 20),
    ("vera-lucero", "Vera Lucero", "Rituales y pedicura", [*ALL[:2], *ALL[6:]], (1, 3, 4, 5), 11, 20),
]  # fmt: skip


def seed_catalog() -> bool:
    """Carga el catálogo si la base está vacía. Devuelve si cargó algo."""
    if db.session.scalar(select(Service).limit(1)):
        return False
    services = {}
    for position, (slug, name, category, description, minutes, price) in enumerate(SERVICES):
        services[slug] = Service(
            slug=slug, name=name, category=category, description=description,
            duration_minutes=minutes, price=price, position=position,
        )  # fmt: skip
    db.session.add_all(services.values())
    for position, (slug, name, specialty, offered, days, start, end) in enumerate(PROFESSIONALS):
        db.session.add(
            Professional(
                slug=slug, name=name, specialty=specialty, position=position,
                services=[services[item] for item in offered],
                shifts=[Shift(weekday=day, starts=time(start), ends=time(end)) for day in days],
            )
        )  # fmt: skip
    db.session.commit()
    return True

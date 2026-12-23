"""Servicios, profesionales y horarios de trabajo."""

from datetime import time

from sqlalchemy import Column, ForeignKey, Table
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..extensions import Base, db

professional_services = Table(
    "professional_services",
    Base.metadata,
    Column("professional_id", ForeignKey("professional.id"), primary_key=True),
    Column("service_id", ForeignKey("service.id"), primary_key=True, index=True),
)


class Service(db.Model):
    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(unique=True)
    name: Mapped[str]
    category: Mapped[str]
    description: Mapped[str]
    duration_minutes: Mapped[int]  # múltiplo de 15
    price: Mapped[int]  # pesos argentinos
    position: Mapped[int]

    professionals: Mapped[list[Professional]] = relationship(
        secondary=professional_services, back_populates="services", order_by="Professional.position"
    )


class Professional(db.Model):
    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(unique=True)
    name: Mapped[str]
    specialty: Mapped[str]
    position: Mapped[int]

    services: Mapped[list[Service]] = relationship(
        secondary=professional_services, back_populates="professionals"
    )
    shifts: Mapped[list[Shift]] = relationship(
        back_populates="professional", cascade="all, delete-orphan"
    )

    def shift_on(self, weekday: int) -> Shift | None:
        return next((shift for shift in self.shifts if shift.weekday == weekday), None)


class Shift(db.Model):
    """Jornada de una profesional en un día de la semana (0 = lunes)."""

    id: Mapped[int] = mapped_column(primary_key=True)
    professional_id: Mapped[int] = mapped_column(ForeignKey("professional.id"), index=True)
    weekday: Mapped[int]
    starts: Mapped[time]
    ends: Mapped[time]

    professional: Mapped[Professional] = relationship(back_populates="shifts")

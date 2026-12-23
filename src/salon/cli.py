import click
from flask import Flask
from sqlalchemy import inspect, text

from .data.catalog import seed_catalog
from .extensions import db


def register_commands(app: Flask) -> None:
    @app.cli.command("init-db")
    def init_db():
        """Crea o actualiza las tablas y carga el catálogo inicial. No borra datos."""
        db.create_all()
        _add_missing_columns()
        click.echo(
            "Catálogo cargado." if seed_catalog() else "La base ya tenía datos: sin cambios."
        )


def _add_missing_columns() -> None:
    """Actualiza bases creadas antes de que las reservas guardaran el tono."""
    columns = {column["name"] for column in inspect(db.engine).get_columns("booking")}
    if "tone" not in columns:
        db.session.execute(text("ALTER TABLE booking ADD COLUMN tone VARCHAR"))
        db.session.commit()
        click.echo("Columna del tono agregada a las reservas.")

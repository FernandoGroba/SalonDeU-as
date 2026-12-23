"""Prueba el muestrario con muchos colores.

`python -m benchmarks.tones --serve 200` abre el sitio con 200 tonos en el puerto 5050,
sobre una base temporal, para probarlo a mano.
"""

import argparse
import tempfile
from pathlib import Path

from salon import create_app
from salon.config import TestConfig
from salon.data.catalog import seed_catalog
from salon.data.tones import TONES, Tone
from salon.extensions import db

from .timing import measure, save

COUNTS = (7, 50, 200, 1_000)
FAMILIES = ["Rosa", "Rojo", "Naranja", "Dorado", "Verde", "Turquesa", "Azul", "Violeta"]


def grow(count: int) -> None:
    """Completa el catálogo con tonos inventados, repartidos por familia."""
    for index in range(len(TONES), count):
        family = index % len(FAMILIES)
        light = 34 + index * 37 % 54
        color = f"oklch({light}% 0.12 {family * 45})"
        TONES[f"prueba-{index}"] = Tone(f"{FAMILIES[family]} {index}", color, FAMILIES[family])


def build_app(folder: str):
    class Config(TestConfig):
        SQLALCHEMY_DATABASE_URI = f"sqlite:///{(Path(folder) / 'tones.db').as_posix()}"

    app = create_app(Config)
    with app.app_context():
        db.create_all()
        seed_catalog()
    return app


def close(app) -> None:
    with app.app_context():
        db.engine.dispose()


def run() -> None:
    weight, speed = {}, {}
    original = dict(TONES)
    with tempfile.TemporaryDirectory() as folder:
        app = build_app(folder)
        client = app.test_client()
        for count in COUNTS:
            grow(count)
            page = client.get("/")
            assert page.status_code == 200 and page.text.count("data-pick=") == count
            weight[count] = len(page.data) / 1024
            speed[count] = measure(lambda: client.get("/"), budget=0.1) / 1000
        close(app)
    TONES.clear()
    TONES.update(original)
    save(
        "tones",
        "Muestrario con muchos tonos",
        "La portada completa según la cantidad de tonos del catálogo.",
        [("Peso de la página", "KB", weight), ("Armar la página", "ms", speed)],
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--serve", type=int, metavar="TONOS")
    amount = parser.parse_args().serve
    if amount is None:
        run()
    else:
        grow(amount)
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temporary:
            build_app(temporary).run(port=5050)

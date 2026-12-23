# Nácar

Landing y reserva de turnos para un salón de uñas ficticio en Recoleta, Buenos Aires.
Python, Flask, Jinja, SQLAlchemy y SQLite, con [uv](https://docs.astral.sh/uv/) como gestor.

## Puesta en marcha

```powershell
python -m uv sync                     # crea .venv e instala las dependencias
Copy-Item .env.example .env           # completar SECRET_KEY (ya hecho en esta máquina)
python -m uv run flask init-db        # crea la base y carga el catálogo
python -m uv run flask run --debug    # http://localhost:5000
```

Tests y estilo: `python -m uv run pytest` y `python -m uv run ruff check .`

## Estructura

```
src/salon/
  config.py            nombre y datos del local, reglas de reserva, feriados
  data/catalog.py      servicios, precios, profesionales y jornadas iniciales
  data/tones.py        tonos de esmalte
  models/              tablas
  services/            disponibilidad, reservas y avisos (sin nada de HTML)
  blueprints/          rutas: main (landing) y booking (reservas)
  templates/macros/    componentes: chrome, ui, forms, salon, booking, swatches, scene (foto a sangre y vidrio), icons (logo y redes)
  static/css/          tokens, base, components, swatches, landing, booking, motion (relieves y movimiento)
  static/js/           muestrario, pestañas y reserva
tests/
benchmarks/            pruebas de rendimiento y sus resultados
```

## Para tener en cuenta

- El catálogo se carga una sola vez: después de editar `catalog.py` hay que borrar
  `instance/salon.db` (se pierden las reservas) y repetir `flask init-db`.
- Un turno ocupa bloques de 15 minutos con una restricción única en la base, que
  rechaza reservas dobles aunque lleguen a la vez. Las duraciones van en múltiplos de 15.
- El correo no se envía: queda en `instance/outbox/`. El punto a reemplazar es
  `services/notifications.py`.
- Cada escena usa una foto de `static/img` en dos anchos (`nombre-1000.webp` y `nombre-2200.webp`): para cambiarla alcanza con reemplazar ambos archivos.
- Los perfiles de redes sociales se cargan en `config.py` (`Studio.social`) y los textos legales en `data/legal.py`. Son un modelo: debe revisarlos un profesional antes de publicar.
- Los tonos están en `data/tones.py`: agregar uno es sumar una línea. Con más de 12 aparece un buscador. La reserva guarda el tono elegido, que es opcional.
- `flask init-db` también actualiza una base anterior, sin borrar reservas.
- `flask run` es solo para desarrollo.

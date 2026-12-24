# Nácar

Landing con reserva de turnos para un salón de uñas de Buenos Aires.
El salón, el equipo y los precios son ficticios.

**[Probar la demo](https://fernandogroba.github.io/SalonDeU-as/)**: la reserva funciona en el navegador y no se envía a nadie.

![Portada con los próximos turnos libres](docs/portada.webp)

## El problema

Sacar un turno suele ser una conversación: escribir, esperar respuesta, preguntar qué días hay,
descubrir que el horario ya se ocupó y volver a empezar. El salón, mientras tanto, atiende
mensajes en lugar de clientas y anota a mano, con el riesgo de dar dos veces el mismo horario.

## La solución

La agenda está a la vista y la reserva se hace en una sola página, sin llamadas ni cuenta:

1. **Servicio**, con precio y duración.
2. **Profesional**, o "Sin preferencia" para ver todos los horarios.
3. **Día y horario.** Solo se pueden elegir los que están libres de verdad.
4. **Tono de esmalte**, opcional: queda guardado en la reserva.
5. **Datos de contacto** y confirmación inmediata, con un código para consultar o cancelar.

La portada ya muestra los próximos turnos libres: tocar uno lleva a la reserva con el servicio,
el día y la hora cargados. Si dos personas confirman el mismo horario a la vez, la base acepta
una sola y la otra recibe un aviso para elegir de nuevo.

![Elección de horario y tono, con el resumen al costado](docs/reserva.webp)

## Estructuras de datos

La regla del proyecto: buscar, agregar o cancelar una reserva no puede costar más que
**O(log n)**, donde n es la cantidad de reservas guardadas.

| Estructura | Dónde se usa | Para qué | Costo |
|---|---|---|---|
| Árbol B | Tablas e índices de SQLite | Encontrar una reserva o los turnos entre dos fechas | O(log n) |
| Diccionario | `services/availability.py` | `{día: {hora: [profesionales libres]}}` | O(1) en promedio |
| Conjunto | `services/availability.py` | Saber si un bloque de 15 minutos está ocupado | O(1) en promedio |
| Lista | Resultados de consultas | Mostrar servicios, equipo y horarios en orden | O(k), los que se muestran |

Traer varios turnos seguidos cuesta O(log n + k): encontrar el primero y leer los k siguientes.
El calendario mira como máximo 60 días, así que k tiene un tope.

El árbol AVL, el heap, la cola y el grafo se midieron para comparar, pero el sitio no los usa.
El árbol B cumple la función del AVL y además guarda los datos en disco.

## Pruebas con volumen

Medidas con 100, 1.000, 10.000 y 100.000 elementos.

**El sitio completo**, en milisegundos según las reservas guardadas:

| Operación | 100 | 1.000 | 10.000 | 100.000 |
|---|---:|---:|---:|---:|
| Buscar por código | 0,37 | 0,37 | 0,76 | 0,37 |
| Buscar por email | 0,32 | 0,33 | 0,82 | 0,32 |
| Calcular horarios libres de 60 días | 12,4 | 19,7 | 51,3 | 25,7 |
| Abrir la página de reserva | 15,8 | 23,7 | 57,1 | 28,1 |
| Confirmar una reserva | 38,3 | 12,7 | 17,8 | 13,2 |
| Cancelar una reserva | 39,4 | 7,18 | 10,6 | 6,33 |

**Las estructuras por separado**, en microsegundos por operación:

| Operación | Estructura | 100 | 1.000 | 10.000 | 100.000 |
|---|---|---:|---:|---:|---:|
| Buscar por clave | Diccionario | 0,06 | 0,07 | 0,06 | 0,06 |
| Buscar por clave | Árbol B (SQLite) | 2,77 | 2,92 | 2,99 | 3,05 |
| Buscar por clave | Árbol AVL | 0,70 | 1,22 | 0,63 | 0,82 |
| Agregar y quitar | Árbol B (SQLite) | 4,70 | 4,56 | 4,77 | 4,12 |
| Ver si 8 bloques están libres | Conjunto | 0,14 | 0,15 | 0,14 | 0,15 |
| Agregar y sacar el menor | Heap | 0,28 | 0,44 | 0,51 | 0,58 |
| Sumar uno y atender al primero | Cola | 0,10 | 0,14 | 0,15 | 0,17 |
| Servicios de una profesional | Grafo | 0,06 | 0,06 | 0,06 | 0,05 |

**Comparaciones en el peor caso medido**, que no dependen de la máquina:

| Operación | 100 | 1.000 | 10.000 | 100.000 |
|---|---:|---:|---:|---:|
| Buscar en el árbol AVL | 15 | 23 | 29 | 37 |
| Agregar y sacar del heap | 12 | 18 | 23 | 25 |
| Límite: 3·log2(n) + 3 | 22,9 | 32,9 | 42,9 | 52,8 |

Son mediciones en una sola computadora, con una persona por vez. Los tiempos tienen ruido
(por ejemplo, las escrituras con 100 reservas); por eso el límite se controla de otra forma:
`tests/test_complexity.py` falla si una consulta sobre reservas recorre la tabla entera.

El muestrario también se probó con 1.000 tonos: la portada pesa 322 KB y se arma en 18 ms.
Más detalle y cómo repetir todo en [benchmarks](benchmarks/README.md).

## Puesta en marcha

Python 3.15, Flask, Jinja, SQLAlchemy y SQLite, con [uv](https://docs.astral.sh/uv/) como gestor.

```powershell
python -m uv sync                     # crea .venv e instala las dependencias
Copy-Item .env.example .env           # completar SECRET_KEY
python -m uv run flask init-db        # crea o actualiza la base, sin borrar reservas
python -m uv run flask run --debug    # http://localhost:5000
```

Tests y estilo: `python -m uv run pytest` y `python -m uv run ruff check .`

## Demo en GitHub Pages

Pages no ejecuta Python, así que `pages/build.py` genera una versión estática con las mismas
plantillas. La reserva funciona en el navegador y se guarda solo en ese dispositivo.
`tests/test_demo.py` comprueba que ofrezca los mismos horarios que el sitio.

```powershell
python -m uv run python -m pages.build                      # genera dist/pages
python -m http.server 8000 --directory dist/pages           # http://localhost:8000
```

`.github/workflows/pages.yml` la publica con cada push a `main`, si pasan las pruebas. En el
repositorio hay que elegir una vez **Settings > Pages > Source: GitHub Actions**.

### Panel de demostración

La demo también incluye un panel accesible desde **Panel de demo** en la portada o en
`/admin/`. Permite administrar servicios, profesionales y tonos, revisar turnos y probar
los estados pendiente, confirmado, atendido, cancelado y ausente. El resumen muestra
reservas por servicio y profesionales activos.

Es una simulación: todos los datos son ficticios y los cambios se guardan solo en el
`localStorage` del navegador actual. **No ingresar datos personales ni usarlo para
administrar un salón real.** El botón **Restaurar demo** borra los cambios locales y
recupera el catálogo inicial. GitHub Pages no ejecuta Flask ni comparte esos datos.

## Estructura

```
src/salon/
  config.py            datos del local, reglas de reserva, feriados
  data/                catálogo inicial, tonos y textos legales
  models/              tablas e índices
  services/            disponibilidad, reservas y avisos (sin nada de HTML)
  blueprints/          rutas: landing, reservas y legales
  templates/macros/    componentes de Jinja
  static/              estilos, scripts e imágenes
pages/                 versión estática para GitHub Pages
tests/                 pruebas automáticas
benchmarks/            pruebas de rendimiento y sus resultados
```

## Para tener en cuenta

- El catálogo se carga una sola vez: después de editar `catalog.py` hay que borrar
  `instance/salon.db` (se pierden las reservas) y repetir `flask init-db`.
- Un turno ocupa bloques de 15 minutos. Las duraciones van en múltiplos de 15.
- El correo no se envía: queda en `instance/outbox/`. Se reemplaza en `services/notifications.py`.
- Los tonos están en `data/tones.py`: agregar uno es sumar una línea. Con más de 12 aparece un
  buscador en el sitio (la demo de Pages muestra la lista completa).
- Los textos legales son un modelo: debe revisarlos un profesional antes de usarlos.
- Las redes sociales de `config.py` abren cada plataforma, no un perfil.
- Las fotos son de Pexels, con sus autores en el pie del sitio.
- `flask run` es solo para desarrollo.

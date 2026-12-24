# Guía visual del proyecto Nácar

Esta guía explica qué hace cada parte de la raíz del proyecto y cómo se conectan.
El proyecto es una aplicación de ejemplo para un salón ficticio: tiene un sitio
Flask con reservas y una demo estática para GitHub Pages.

## El proyecto de un vistazo

```text
                         PROYECTO NÁCAR
                               |
             +-----------------+-----------------+
             |                                   |
      Sitio Flask real                    Demo estática
       (Python + SQLite)                  (GitHub Pages)
             |                                   |
   src/salon/ + instance/              pages/ + dist/pages/
             |                                   |
     Reserva en servidor               Reserva en este navegador
```

La demo usa el mismo catálogo, las mismas plantillas visuales y reglas parecidas
de disponibilidad, pero **no comparte reservas con el sitio Flask**. En Pages,
las reservas se guardan solamente en el navegador de quien la prueba. El panel
`/admin/` también es parte de esta demo: permite modificar catálogo y turnos
ficticios en el navegador, sin autenticación ni almacenamiento compartido.

## Mapa de la raíz

```text
Proyecto_Nails_services/
├── src/salon/          Aplicación web Flask y sus recursos
├── pages/              Generador, demo estática y panel local de demostración
├── tests/              Pruebas automáticas
├── benchmarks/         Mediciones de rendimiento y resultados
├── docs/               Imágenes y documentación del proyecto
├── referencias/        Imágenes de referencia del diseño
├── instance/           Base SQLite y outbox locales
├── dist/               Archivos generados para publicar la demo
├── .github/            Automatización de GitHub Actions
├── .claude/            Configuración/habilidades locales de herramientas
├── .hallmark/          Material local de diseño y capturas
├── pyproject.toml      Dependencias y configuración Python
├── uv.lock             Versiones exactas resueltas de dependencias
├── .env.example        Plantilla de variables de entorno
├── .flaskenv           Indica a Flask qué aplicación cargar
├── .gitignore          Archivos que Git debe ignorar
├── PRODUCT.md          Hechos y límites funcionales del producto
└── README.md           Presentación, uso y comandos principales
```

Los nombres `.venv`, `.pytest_cache` y `.ruff_cache` también pueden aparecer
después de instalar dependencias o correr verificaciones. Son carpetas locales
generadas, no partes funcionales del sitio.

## Qué contiene cada elemento de la raíz

| Elemento | Función | ¿Se necesita para ejecutar el sitio? |
|---|---|---|
| `src/` | Código de la aplicación Flask: páginas, reglas, base de datos, estilos, scripts e imágenes. | Sí |
| `pages/` | Construye la demo estática e incluye su panel de administración local (`admin.html`, `admin.js`), almacenamiento del navegador (`demo-store.js`) y sincronización del catálogo público (`catalog-ui.js`). | Solo para generar/probar la demo |
| `tests/` | Comprueba reservas, páginas, demo y requisitos de complejidad. | Para verificar cambios |
| `benchmarks/` | Ejecuta pruebas de rendimiento de estructuras, sitio y muestrario de tonos; guarda resultados en `results/`. | No |
| `docs/` | Documentación e imágenes usadas por el README y esta guía. | No para ejecutar |
| `referencias/` | Imágenes de referencia visual; no forman parte del sitio publicado. | No |
| `instance/` | Datos locales de Flask: archivos SQLite y mensajes de confirmación en `outbox/`. | Sí para conservar datos locales |
| `dist/` | Salida generada por `pages/build.py`; contiene el sitio listo para Pages. | Solo para servir/publicar la demo ya construida |
| `.github/` | Workflows de GitHub Actions. `workflows/pages.yml` prueba, construye y publica Pages al actualizar `main` o manualmente. | Solo automatización de GitHub |
| `.claude/` | Configuración local de herramientas de desarrollo. | No |
| `.hallmark/` | Material de apoyo/historial y capturas de diseño; no lo usa la aplicación en ejecución. | No |
| `.venv/` | Entorno virtual local con Python y paquetes instalados. Se crea al sincronizar dependencias. | Sí para el flujo local documentado |
| `.pytest_cache/` | Caché creada por pytest. | No |
| `.ruff_cache/` | Caché creada por Ruff. | No |
| `.env` | Configuración privada local, por ejemplo `SECRET_KEY`. No se versiona. | Sí: hay que configurarlo localmente |
| `.env.example` | Plantilla segura que indica qué variables se pueden configurar. | No, sirve para crear `.env` |
| `.flaskenv` | Configura `FLASK_APP=salon` para que Flask encuentre la aplicación. | Conveniente para los comandos Flask |
| `.gitignore` | Evita subir entornos, bases locales, `.env`, caches, salida `dist/` y referencias privadas. | No |
| `PRODUCT.md` | Registra que el panel es una demo ficticia, local al navegador y no apta para datos reales. | No |
| `pyproject.toml` | Define Python requerido, dependencias, comandos de pruebas y reglas de Ruff. | Sí |
| `uv.lock` | Fija las versiones concretas de paquetes para reproducir el entorno. | Sí, especialmente en CI |
| `README.md` | Explica el producto, puesta en marcha, demo y benchmarks en forma resumida. | No para ejecutar |
| `.git/` | Historial y metadatos internos del repositorio Git. | No es código de la aplicación |

> **Importante:** `.env`, las bases de `instance/` y otros datos locales pueden
> contener configuración o información que no debe publicarse. La guía no copia
> valores privados de esos archivos.

## Dentro de `src/salon/`

La aplicación está organizada por responsabilidad para que las rutas web no
tengan que resolver todo por sí mismas.

```text
Navegador
   |
   v
blueprints/          decide qué ruta atender y qué respuesta mostrar
   |
   +----> services/  aplica reglas de disponibilidad y reservas
   |          |
   |          +----> models/ + extensions.py ----> SQLite
   |          |
   |          +----> notifications.py -----------> instance/outbox/
   |
   +----> templates/ genera HTML con Jinja
                  |
                  +----> static/ CSS, JavaScript e imágenes
```

### Archivos y carpetas principales

| Parte | Qué hace |
|---|---|
| `__init__.py` | Fábrica `create_app`: configura Flask, inicializa SQLAlchemy y protección CSRF, registra rutas, filtros y comandos; también prepara datos comunes de las plantillas y la página 404. |
| `config.py` | Datos del salón y reglas centrales: zona horaria, base de datos, días cerrados, ventana de reserva y anticipación mínima. Incluye configuración aislada para tests. |
| `extensions.py` | Crea las extensiones compartidas de SQLAlchemy y CSRF para que se inicialicen con cada aplicación. |
| `cli.py` | Registra `flask init-db`: crea tablas, agrega compatibilidad para bases anteriores e inserta el catálogo inicial si está vacío. |
| `filters.py` | Filtros de presentación de Jinja, como precio, duración, hora, meses y días. |
| `data/` | Datos iniciales y estáticos: `catalog.py` (servicios, profesionales y horarios), `tones.py` (tonos) y `legal.py` (contenido de páginas legales). |
| `models/` | Esquema de la base: servicios, profesionales, turnos de trabajo, reservas y bloques ocupados. |
| `services/` | Reglas de negocio independientes del HTML: `availability.py` calcula horarios; `bookings.py` crea, busca y cancela; `notifications.py` guarda el texto de confirmación localmente. |
| `blueprints/` | Endpoints agrupados por área: `main/` muestra la portada, `booking/` gestiona reserva/consulta/cancelación y `legal/` muestra páginas legales. |
| `templates/` | HTML de Jinja. `main/` tiene la portada; `booking/` las pantallas de reserva; `legal/` y `errors/` otras páginas; `emails/` el texto de confirmación; `layouts/` y `macros/` reúnen estructura y componentes reutilizables. |
| `static/css/` | Estilos del sitio, separados por base, componentes, portada, reserva, movimiento, tonos y tokens visuales. `site.css` reúne/importa estilos del sitio. |
| `static/js/` | Interacciones del sitio Flask, como reserva, pestañas y selector/buscador de tonos. |
| `static/img/` | Imágenes optimizadas en varios tamaños y favicon. |
| `static/css/admin.css` | Estilos del panel demostrativo de Pages; no añade una ruta administrativa a Flask. |

## Cómo viaja una reserva

```text
1. Portada o enlace directo
          |
          v
2. Elegir servicio, profesional, día y hora
          |
          v
3. GET /reservas/ -> selection.py valida selección y disponibilidad
          |
          v
4. Completar contacto y enviar formulario
          |
          v
5. POST /reservas/ -> validar datos + volver a comprobar el horario
          |
          v
6. bookings.py crea Booking y sus bloques de 15 minutos
          |
          v
7. SQLite confirma la reserva (índice único evita doble ocupación)
          |
          +----> notifications.py deja confirmación en instance/outbox/
          |
          v
8. Se muestra el detalle con código; luego se puede consultar/cancelar
```

La disponibilidad que ve la persona se vuelve a revisar al confirmar. Si dos
personas intentan tomar el mismo bloque simultáneamente, la restricción única de
la base rechaza el segundo intento y la aplicación pide elegir otro horario.
Cancelar antes del inicio cambia el estado de la reserva y libera sus bloques.

## Relación entre los datos

```text
                 +----------------------+
                 |       Service        |
                 | servicio, precio,    |
                 | duración             |
                 +----------+-----------+
                            |
                 muchos a muchos
                            |
                 +----------+-----------+
                 | professional_services|
                 +----------+-----------+
                            |
                 +----------v-----------+
                 |     Professional     |
                 | profesional          |
                 +----+------------+----+
                      |            |
                  tiene turnos   atiende reservas
                      |            |
                +-----v----+   +---v----------------+
                |  Shift   |   |      Booking       |
                | jornada  |   | contacto, horario, |
                +----------+   | precio, tono, estado|
                               +---------+----------+
                                         |
                               ocupa bloques de 15 min
                                         |
                               +---------v----------+
                               |   BookingBlock     |
                               | profesional + hora |
                               +--------------------+
```

| Tabla/modelo | Relación o propósito |
|---|---|
| `Service` | Servicio, duración y precio. Se relaciona con profesionales mediante `professional_services`. |
| `Professional` | Profesional del equipo. Puede ofrecer muchos servicios y tener varios `Shift`. |
| `Shift` | Día de la semana y horario de trabajo de una profesional. |
| `Booking` | Reserva confirmada o cancelada; guarda una foto del precio al reservar, los datos de contacto y el tono opcional. |
| `BookingBlock` | Cada cuarto de hora ocupado por una reserva. Una regla única por profesional y hora protege contra solapamientos. |
| `professional_services` | Tabla intermedia que conecta los servicios que realiza cada profesional. |

## La demo de GitHub Pages

GitHub Pages publica archivos estáticos; no ejecuta Flask ni tiene una base
SQLite compartida. Por eso el proceso es distinto:

```text
pages/build.py
   |
   +--> inicia una app Flask temporal y una base temporal
   +--> reutiliza catálogo, plantillas y datos del salón
   +--> genera páginas HTML y datos JavaScript
   +--> copia recursos a dist/pages/
   |
   v
GitHub Actions publica dist/pages/
   |
   v
La persona prueba la reserva en su propio navegador (demo.js)
```

`pages/availability.js` calcula disponibilidad del lado del navegador y
`pages/demo.js` hace funcionar el flujo de demostración sin servidor. Al
construir se reemplazan enlaces y se adaptan formularios para que funcionen
desde una carpeta estática. El resultado `dist/` es regenerable: no es el
código fuente principal.

`pages/admin.js` presenta el resumen, la agenda y los formularios para servicios,
profesionales y tonos. `pages/demo-store.js` persiste los cambios y turnos en el
`localStorage` de ese navegador; `pages/catalog-ui.js` refleja el catálogo editado
en la portada y en la reserva. **No ingresar información real:** no hay usuarios,
autenticación ni base de datos compartida. **Restaurar demo** borra esos cambios
locales y recupera el catálogo inicial.

## Pruebas y rendimiento

| Carpeta | Qué comprueba |
|---|---|
| `tests/test_bookings.py` | Reglas y flujo de alta, consulta y cancelación de reservas. |
| `tests/test_complexity.py` | Que las consultas importantes usen índices y no recorran toda la tabla de reservas. |
| `tests/test_demo.py` | Que la demo estática ofrezca disponibilidad coherente con la aplicación. |
| `tests/test_pages.py` | Contenido y respuestas de las páginas web. |
| `tests/conftest.py` | App, cliente, base temporal y reloj fijo que comparten los tests. |
| `benchmarks/` | Experimentos de escala; los CSV sirven para planillas y los Markdown para leer resultados. No son pruebas de aceptación del sitio. |

GitHub Actions (`.github/workflows/pages.yml`) sincroniza dependencias, ejecuta
Ruff y pytest, construye `dist/pages` y publica el resultado. Si falla una
verificación, no continúa con la publicación.

## Puesta en marcha local

Desde PowerShell, en la raíz del repositorio:

```powershell
python -m uv sync
Copy-Item .env.example .env
# Completar SECRET_KEY en .env
python -m uv run flask init-db
python -m uv run flask run --debug
```

La aplicación local queda en `http://localhost:5000`. Para probar la demo
estática, primero se genera y luego se sirve la carpeta de salida:

```powershell
python -m uv run python -m pages.build
python -m http.server 8000 --directory dist/pages
```

Las pruebas se ejecutan con `python -m uv run pytest`; el chequeo de estilo,
con `python -m uv run ruff check .`.

## En síntesis

- **`src/salon/` es la aplicación y sus fuentes.**
- **`instance/` contiene datos locales**, no el catálogo fuente.
- **`pages/` transforma la aplicación en una demo estática limitada.**
- **`dist/` es salida generada**, lista para publicar, no para editar a mano.
- **`tests/` verifica comportamiento** y **`benchmarks/` mide rendimiento**.
- **`.env` y la base local se mantienen privados**; el repositorio trae una
  plantilla `.env.example` para empezar sin exponer secretos.

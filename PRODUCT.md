# Product

<!-- impeccable:product-schema 1 -->

## Platform
web

## Users
La demo de reservas está destinada a visitantes que exploran un salón ficticio.
El panel nuevo es una demostración para una persona administradora; no tiene
cuentas ni roles.

## Product Purpose
Nácar muestra cómo un salón de uñas podría publicar servicios, profesionales,
horarios y un flujo de reserva online. El panel demostrativo permite explorar
cómo se administrarían esos datos y turnos con información completamente ficticia.

## Positioning
La experiencia pública permite consultar disponibilidad y reservar sin crear
una cuenta. GitHub Pages publica una demo estática: las reservas y cambios de
administración de la demo quedan en el navegador actual, no se comparten con el
salón ni con otros visitantes.

## Operating Context
El proyecto contiene una aplicación Flask con SQLite y una demo independiente
para GitHub Pages. La demo pública no ejecuta Python ni ofrece persistencia de
servidor. No se deben ingresar datos personales o de un negocio real.

## Capabilities and Constraints
- La aplicación usa Flask, Jinja, SQLAlchemy y SQLite.
- La demo estática se genera desde `pages/` y utiliza JavaScript en el navegador.
- El catálogo y el equipo actuales son datos ficticios.
- La administración solicitada es solo demostrativa y se persiste localmente
  en el navegador; no se presenta como un panel autenticado o multiusuario.
- Las reservas web existentes se confirman inmediatamente.
- Los estados del panel incluyen pendiente, confirmado, atendido, cancelado y
  ausente. “Pendiente” representa una reserva que aún necesita confirmación.

## Evidence on Hand
- `README.md`: comportamiento del producto, datos ficticios y puesta en marcha.
- `pages/`: construcción y funcionamiento de la demo estática.
- `src/salon/`: implementación Flask y catálogo ficticio actual.
- No hay datos operativos reales, clientes reales ni identidad comercial real.

## Product Principles
- Diferenciar claramente la demo de una herramienta de producción.
- No pedir ni persistir datos personales reales en GitHub Pages.
- Preservar el flujo de reserva actual y hacer explícitos los cambios que son
  locales al navegador.
- Los indicadores deben derivarse de los turnos y explicar qué estados cuentan.

## Accessibility & Inclusion
Las pantallas web deben ser navegables con teclado, tener etiquetas asociadas a
los controles, estados comunicados con texto y una disposición adaptable a
pantallas chicas.

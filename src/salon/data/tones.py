"""Tonos de esmalte que se pueden elegir al reservar.

Para agregar un color alcanza con sumar una línea. La clave se guarda en la reserva:
no conviene cambiarla después. Con más de 12 tonos aparece solo el buscador, que
encuentra por nombre y por familia.
"""

from typing import NamedTuple


class Tone(NamedTuple):
    name: str
    color: str  # cualquier color CSS
    family: str


TONES = {
    "nacar": Tone("Nácar", "oklch(90% 0.028 50)", "nude claro"),
    "oro": Tone("Oro", "oklch(82% 0.13 88)", "dorado amarillo"),
    "coral": Tone("Coral", "oklch(71% 0.16 36)", "naranja"),
    "granate": Tone("Granate", "oklch(37% 0.135 18)", "rojo"),
    "fucsia": Tone("Fucsia", "oklch(48% 0.2 355)", "rosa"),
    "malva": Tone("Malva", "oklch(73% 0.09 330)", "violeta lila"),
    "petroleo": Tone("Petróleo", "oklch(37% 0.07 215)", "azul verde"),
}
DEFAULT_TONE = "granate"  # el que muestra la portada al abrir

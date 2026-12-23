"""Corre todas las pruebas, una detrás de otra para que no se estorben."""

from . import structures, system, tones

for suite in (structures, system, tones):
    suite.run()

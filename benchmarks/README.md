# Pruebas de rendimiento

Miden con 100, 1.000, 10.000 y 100.000 elementos. Tardan alrededor de un minuto y
usan bases temporales: no tocan las reservas reales.

```powershell
python -m uv run python -m benchmarks               # todas
python -m uv run python -m benchmarks.structures    # solo una
python -m uv run python -m benchmarks.tones --serve 200   # abrir el sitio con 200 tonos en http://127.0.0.1:5050
```

| Archivo | Qué prueba |
|---|---|
| `structures.py` | Diccionario, conjunto, árbol B, árbol AVL, heap, cola y grafo. Se detiene si una operación supera O(log n) |
| `system.py` | El sitio real: buscar, calcular horarios, abrir la página, confirmar y cancelar |
| `tones.py` | La portada con 7, 50, 200 y 1.000 tonos |
| `avl.py` | Árbol AVL de comparación: el sitio no lo usa |
| `results/` | Última corrida: `.md` para leer, `.csv` para una planilla |

`tests/test_complexity.py` controla lo mismo en el sitio: falla si una consulta sobre
reservas recorre la tabla entera en lugar de usar un índice.

Cada variante se comprueba antes de medirla: si alguna da otro resultado, la prueba se
detiene. Los tiempos cambian según la máquina y lo que esté abierto; importa cómo crecen.
El árbol B se mide con SQLite en memoria e incluye el costo de la consulta SQL, por eso
no compite de igual a igual con las estructuras que viven en Python.

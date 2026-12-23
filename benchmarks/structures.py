"""Estructuras que usa la reserva, y sus alternativas, con un límite de O(log n).

Además del tiempo se cuentan las comparaciones de los árboles y del heap. Ese número no
depende de la máquina: si una operación supera O(log n), la prueba se detiene.
"""

import heapq
import random
import sqlite3
from collections import defaultdict, deque
from math import log2

from . import avl
from .timing import SIZES, measure, save


class Counted(int):
    """Número que cuenta cuántas veces se lo compara."""

    comparisons = 0

    def _count(name):
        compare = getattr(int, name)

        def method(self, other):
            Counted.comparisons += 1
            return compare(self, other)

        return method

    __lt__, __le__, __gt__, __ge__ = map(_count, ("__lt__", "__le__", "__gt__", "__ge__"))
    __eq__, __ne__ = map(_count, ("__eq__", "__ne__"))
    __hash__ = int.__hash__


def build_tree(keys):
    root = None
    for key in keys:
        root = avl.insert(root, key, key * 2)
    return root


def timings(size: int) -> dict[tuple[str, str], float]:
    """Microsegundos por operación. Cada resultado se comprueba antes de medir."""
    keys = list(range(size))
    random.Random(7).shuffle(keys)
    pairs = [(key, key * 2) for key in keys]
    target, first, last = keys[size // 3], size // 2, size // 2 + 50
    in_range = [key * 2 for key in range(first, last)]

    table, root, taken = dict(pairs), build_tree(keys), set(keys)
    wanted = {size + index for index in range(8)}
    queue, heap = deque(keys), keys.copy()
    heapq.heapify(heap)
    graph = defaultdict(set)
    for edge in range(size):
        graph[edge // 10].add(edge % 10)

    base = sqlite3.connect(":memory:")
    base.execute("CREATE TABLE turno (clave INTEGER, valor INTEGER)")
    base.execute("CREATE INDEX indice ON turno (clave)")
    base.executemany("INSERT INTO turno VALUES (?, ?)", pairs)
    find = "SELECT valor FROM turno WHERE clave = ?"
    span = "SELECT valor FROM turno WHERE clave >= ? AND clave < ? ORDER BY clave"
    for query, values in ((find, (target,)), (span, (first, last))):
        plan = base.execute(f"EXPLAIN QUERY PLAN {query}", values).fetchall()
        assert all(row[3].startswith("SEARCH") for row in plan), plan

    def rewrite():
        base.execute("INSERT INTO turno VALUES (?, 0)", (size,))
        return base.execute("DELETE FROM turno WHERE clave = ?", (size,)).rowcount

    def requeue():
        queue.append(queue.popleft())
        return len(queue)

    def push_and_pop():
        heapq.heappush(heap, -1)
        return heapq.heappop(heap)

    checks = {
        ("Buscar por clave", "Diccionario, O(1)"): (lambda: table[target], target * 2),
        ("Buscar por clave", "Árbol B en SQLite, O(log n)"): (
            lambda: base.execute(find, (target,)).fetchone()[0],
            target * 2,
        ),
        ("Buscar por clave", "Árbol AVL, O(log n)"): (lambda: avl.find(root, target), target * 2),
        ("Agregar y quitar", "Árbol B en SQLite, O(log n)"): (rewrite, 1),
        ("Traer 50 turnos seguidos", "Árbol B en SQLite, O(log n + 50)"): (
            lambda: [row[0] for row in base.execute(span, (first, last))],
            in_range,
        ),
        ("Traer 50 turnos seguidos", "Árbol AVL, O(log n + 50)"): (
            lambda: list(avl.between(root, first, last)),
            in_range,
        ),
        ("Ver si 8 bloques están libres", "Conjunto, O(1)"): (
            lambda: taken.isdisjoint(wanted),
            True,
        ),
        ("Agregar y sacar el menor", "Heap, O(log n)"): (push_and_pop, -1),
        ("Sumar uno y atender al primero", "Cola, O(1)"): (requeue, size),
        ("Servicios de una profesional", "Grafo, O(1)"): (lambda: graph[1], set(range(10))),
    }
    for name, (action, expected) in checks.items():
        assert action() == expected, name
    return {name: measure(action) for name, (action, _) in checks.items()}


def comparisons(size: int) -> dict[tuple[str, str], float]:
    """El peor caso entre 200 operaciones, comparado con el límite 3·log2(n) + 3."""
    rng = random.Random(7)
    keys = [Counted(key) for key in range(size)]
    rng.shuffle(keys)
    root, heap = build_tree(keys), keys.copy()
    heapq.heapify(heap)

    def worst(action) -> int:
        highest = 0
        for key in rng.sample(range(size), min(size, 200)):
            Counted.comparisons = 0
            action(Counted(key))
            highest = max(highest, Counted.comparisons)
        return highest

    results = {
        ("Buscar por clave", "Árbol AVL"): worst(lambda key: avl.find(root, key)),
        ("Agregar uno", "Árbol AVL"): worst(lambda key: avl.insert(root, key, 0)),
        ("Agregar y sacar el menor", "Heap"): worst(lambda key: heapq.heappushpop(heap, key)),
    }
    limit = 3 * log2(size) + 3
    for name, count in results.items():
        assert count <= limit, f"{name} supera O(log n): {count} comparaciones con {size}"
    return results | {("Máximo permitido", "3·log2(n) + 3"): limit}


def by_size(function) -> list[tuple[str, str, dict[int, float]]]:
    columns = {size: function(size) for size in SIZES}
    return [
        (*name, {size: column[name] for size, column in columns.items()})
        for name in columns[SIZES[0]]
    ]


def run() -> None:
    save(
        "structures",
        "Estructuras de datos",
        "Microsegundos por operación según la cantidad de elementos. Menos es mejor.",
        by_size(timings),
    )
    save(
        "comparisons",
        "Comparaciones por operación",
        "El peor caso medido. Al multiplicar los datos por 10 solo se suman unos pocos pasos.",
        by_size(comparisons),
    )


if __name__ == "__main__":
    run()

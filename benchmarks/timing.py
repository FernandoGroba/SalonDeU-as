"""Medición y tablas compartidas por las pruebas de rendimiento."""

import csv
from collections.abc import Callable
from pathlib import Path
from time import perf_counter

SIZES = (100, 1_000, 10_000, 100_000)
RESULTS = Path(__file__).parent / "results"


def measure(action: Callable, rounds: int = 5, budget: float = 0.02) -> float:
    """Microsegundos por ejecución: la mejor tanda, con menos ruido de la máquina."""
    start = perf_counter()
    action()
    repeat = max(1, min(20_000, int(budget / max(perf_counter() - start, 1e-7))))
    samples = []
    for _ in range(rounds):
        start = perf_counter()
        for _ in range(repeat):
            action()
        samples.append((perf_counter() - start) / repeat)
    return min(samples) * 1e6


def number(value: float) -> str:
    decimals = 0 if value >= 100 else 1 if value >= 10 else 2
    return f"{value:,.{decimals}f}".replace(",", "_").replace(".", ",").replace("_", ".")


def save(name: str, title: str, note: str, rows: list[tuple[str, str, dict[int, float]]]) -> None:
    """Guarda `name`.csv con los datos y `name`.md con la tabla legible."""
    RESULTS.mkdir(exist_ok=True)
    columns = list(rows[0][2])
    with (RESULTS / f"{name}.csv").open("w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(["prueba", "variante", *columns])
        for test, variant, values in rows:
            writer.writerow([test, variant, *(round(value, 3) for value in values.values())])
    head = " | ".join(number(size) if size >= 100 else str(size) for size in columns)
    lines = [f"# {title}", "", note, "", f"| Prueba | Variante | {head} |"]
    lines.append("|---|---|" + "---:|" * len(columns))
    lines += [
        f"| {test} | {variant} | {' | '.join(number(value) for value in values.values())} |"
        for test, variant, values in rows
    ]
    text = "\n".join(lines) + "\n"
    (RESULTS / f"{name}.md").write_text(text, encoding="utf-8")
    print(text)

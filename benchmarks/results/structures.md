# Estructuras de datos

Microsegundos por operación según la cantidad de elementos. Menos es mejor.

| Prueba | Variante | 100 | 1.000 | 10.000 | 100.000 |
|---|---|---:|---:|---:|---:|
| Buscar por clave | Diccionario, O(1) | 0,06 | 0,07 | 0,06 | 0,06 |
| Buscar por clave | Árbol B en SQLite, O(log n) | 2,77 | 2,92 | 2,99 | 3,05 |
| Buscar por clave | Árbol AVL, O(log n) | 0,70 | 1,22 | 0,63 | 0,82 |
| Agregar y quitar | Árbol B en SQLite, O(log n) | 4,70 | 4,56 | 4,77 | 4,12 |
| Traer 50 turnos seguidos | Árbol B en SQLite, O(log n + 50) | 39,2 | 41,9 | 39,2 | 48,0 |
| Traer 50 turnos seguidos | Árbol AVL, O(log n + 50) | 36,4 | 24,0 | 42,9 | 29,5 |
| Ver si 8 bloques están libres | Conjunto, O(1) | 0,14 | 0,15 | 0,14 | 0,15 |
| Agregar y sacar el menor | Heap, O(log n) | 0,28 | 0,44 | 0,51 | 0,58 |
| Sumar uno y atender al primero | Cola, O(1) | 0,10 | 0,14 | 0,15 | 0,17 |
| Servicios de una profesional | Grafo, O(1) | 0,06 | 0,06 | 0,06 | 0,05 |

# Comparaciones por operación

El peor caso medido. Al multiplicar los datos por 10 solo se suman unos pocos pasos.

| Prueba | Variante | 100 | 1.000 | 10.000 | 100.000 |
|---|---|---:|---:|---:|---:|
| Buscar por clave | Árbol AVL | 15,0 | 23,0 | 29,0 | 37,0 |
| Agregar uno | Árbol AVL | 8,00 | 12,0 | 15,0 | 19,0 |
| Agregar y sacar el menor | Heap | 12,0 | 18,0 | 23,0 | 25,0 |
| Máximo permitido | 3·log2(n) + 3 | 22,9 | 32,9 | 42,9 | 52,8 |

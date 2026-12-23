"""Árbol AVL mínimo, solo para comparar: el sitio no lo usa."""


class Node:
    __slots__ = ("key", "value", "left", "right", "height")

    def __init__(self, key, value):
        self.key, self.value = key, value
        self.left = self.right = None
        self.height = 1


def height(node):
    return node.height if node else 0


def _update(node):
    node.height = 1 + max(height(node.left), height(node.right))


def _rotate(node, side, other):
    child = getattr(node, side)
    setattr(node, side, getattr(child, other))
    setattr(child, other, node)
    _update(node)
    _update(child)
    return child


def insert(node, key, value):
    if node is None:
        return Node(key, value)
    if key < node.key:
        node.left = insert(node.left, key, value)
    else:
        node.right = insert(node.right, key, value)
    _update(node)
    balance = height(node.left) - height(node.right)
    if balance > 1:
        if height(node.left.left) < height(node.left.right):
            node.left = _rotate(node.left, "right", "left")
        return _rotate(node, "left", "right")
    if balance < -1:
        if height(node.right.right) < height(node.right.left):
            node.right = _rotate(node.right, "left", "right")
        return _rotate(node, "right", "left")
    return node


def find(node, key):
    while node and node.key != key:
        node = node.left if key < node.key else node.right
    return node.value if node else None


def between(node, first, last):
    """Valores con clave entre `first` (incluida) y `last` (excluida), en orden."""
    if node is None:
        return
    if first < node.key:
        yield from between(node.left, first, last)
    if first <= node.key < last:
        yield node.value
    if node.key < last:
        yield from between(node.right, first, last)

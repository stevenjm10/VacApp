"""Lo que el núcleo necesita de afuera. Cada puerto lo cumple un adaptador, y en las pruebas uno en memoria."""
from collections.abc import Callable
from contextlib import AbstractContextManager
from typing import Protocol, TypeVar
from uuid import UUID

Repos = TypeVar("Repos")

# Al entrar abre una transacción y entrega los repositorios; al salir confirma o, si hubo un error, deshace todo.
Transaccion = Callable[[], AbstractContextManager[Repos]]


class Archivos(Protocol):
    def cuantos(self, tipo: str, ids: list[UUID], finca_id: UUID) -> int: ...
    def rutas(self, ids: list[UUID]) -> dict[UUID, str]: ...


class Almacen(Protocol):
    def guardar(self, ruta: str, datos: bytes) -> None: ...
    def leer(self, ruta: str) -> bytes: ...

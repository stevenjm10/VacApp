"""Lo que el análisis de fotos necesita de afuera."""
from datetime import date
from typing import TYPE_CHECKING, Any, Protocol
from uuid import UUID

from app.comun.nucleo.puertos import Archivos

if TYPE_CHECKING:
    from app.modulos.vision.nucleo.analisis_service import Pedido

Foto = Any  # la foto ya abierta: el núcleo solo la pasa de una función a otra
Caja = tuple[float, float, float, float]  # izquierda, arriba, derecha y abajo, de 0 a 1


class FotoIlegible(ValueError):
    """El archivo está dañado o es demasiado grande."""


class Modelos(Protocol):
    MODELO: str  # con qué se analizó; se guarda con el resultado

    def abrir(self, datos: bytes) -> Foto:
        """Lanza FotoIlegible si no se puede leer."""

    def animales(self, foto: Foto) -> list[Caja]:
        """Dónde está cada animal, del más grande al más pequeño."""

    def problemas(self, foto: Foto) -> tuple[float, ...]:
        """Qué tan seguro está cada modelo, de 0 a 1, de que algo no se ve sano."""


class RepoAnalisis(Protocol):
    def guardado(self, finca_id: UUID, clave: UUID) -> dict | None: ...
    def guardar(self, pedido: "Pedido", usuario_id: UUID, nivel: str | None, valor: float | None, modelo: str | None) -> None:
        """Si la clave ya se usó, no hace nada."""

    def del_animal(self, finca_id: UUID, animal_id: UUID | None) -> list[dict]:
        """Sin animal, los de animales que no son de la finca. Primero el más reciente."""

    def entre(self, finca_id: UUID, desde: date, hasta: date) -> list[dict]: ...
    def pasar_a_la_finca(self, finca_id: UUID, nombre: str, animal_id: UUID) -> None: ...


class Animales(Protocol):
    def especie(self, animal_id: UUID, finca_id: UUID) -> str | None:
        """None si no existe o es de otra finca."""


class Repos(Protocol):
    analisis: RepoAnalisis
    animales: Animales
    archivos: Archivos

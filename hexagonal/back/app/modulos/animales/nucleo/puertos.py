"""Lo que animales, bitácora y tratamientos necesitan de afuera."""
from datetime import date
from typing import TYPE_CHECKING, Protocol
from uuid import UUID

from app.comun.nucleo.puertos import Archivos, Cambios

if TYPE_CHECKING:
    from app.modulos.animales.nucleo.animales_service import DatosDeAnimal
    from app.modulos.animales.nucleo.bitacoras_service import NuevaNovedad
    from app.modulos.animales.nucleo.tratamientos_service import NuevaAplicacion

# «para_cambiar» aparta el registro hasta que termine la transacción. Si algo no existe o es de otra finca, es None


class RepoAnimales(Protocol):
    def especie(self, animal_id: UUID, finca_id: UUID) -> str | None: ...
    def existe_arete(self, arete: str, finca_id: UUID) -> bool:
        """Sin distinguir mayúsculas ni espacios a los lados."""

    def guardar(self, animal: "DatosDeAnimal", qr: str, usuario_id: UUID, finca_id: UUID) -> dict:
        """Lanza Conflicto si otra persona registró ese arete a la vez."""

    def para_cambiar(self, animal_id: UUID, finca_id: UUID) -> dict | None: ...
    def inventario(self, finca_id: UUID, especie: str | None) -> list[dict]: ...
    def registros(self, animal_id: UUID, finca_id: UUID) -> list[dict]:
        """El animal, sus novedades y sus aplicaciones: quién registró cada cosa y cuándo."""

    def qr(self, animal_id: UUID, finca_id: UUID) -> str | None: ...
    def por_qr(self, codigo: UUID, finca_id: UUID) -> dict | None: ...
    def ficha(self, animal_id: UUID, finca_id: UUID) -> dict | None:
        """El animal con los datos de su finca y de quien lo registró."""

    def poner_ultimo_peso(self, animal_id: UUID) -> None:
        """El animal muestra su pesaje más reciente, aunque se anote uno atrasado."""


class RepoNovedades(Protocol):
    def guardar(self, novedad: "NuevaNovedad", origen: str, usuario_id: UUID) -> dict | None:
        """Si ya estaba, la misma. None si la clave la usó otra persona."""

    def para_cambiar(self, novedad_id: UUID, finca_id: UUID) -> dict | None: ...
    def entre(self, finca_id: UUID, desde: date, hasta: date, animal_id: UUID | None) -> list[dict]: ...


class RepoAplicaciones(Protocol):
    def guardar(self, aplicacion: "NuevaAplicacion", usuario_id: UUID) -> dict | None:
        """Si ya estaba, la misma. None si la clave la usó otra persona."""

    def para_cambiar(self, aplicacion_id: UUID, finca_id: UUID) -> dict | None: ...
    def de_animal(self, animal_id: UUID) -> list[dict]: ...
    def entre(self, finca_id: UUID, desde: date, hasta: date) -> list[dict]: ...
    def activas(self, finca_id: UUID) -> list[dict]: ...


class Dictados(Protocol):
    def es_de_la_finca(self, dictado_id: UUID, animal_id: UUID, finca_id: UUID) -> bool: ...
    def es_del_animal(self, dictado_id: UUID, animal_id: UUID) -> bool: ...


class Tareas(Protocol):
    def cumplidos(self, finca_id: UUID, desde: date, hasta: date) -> list[dict]: ...


class Repos(Protocol):
    animales: RepoAnimales
    novedades: RepoNovedades
    aplicaciones: RepoAplicaciones
    archivos: Archivos
    cambios: Cambios
    dictados: Dictados
    tareas: Tareas

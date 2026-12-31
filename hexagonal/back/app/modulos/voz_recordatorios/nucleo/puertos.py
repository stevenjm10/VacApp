"""Lo que el dictado y los recordatorios necesitan de afuera."""
from datetime import date
from typing import TYPE_CHECKING, Protocol
from uuid import UUID

from app.comun.nucleo.puertos import Archivos

if TYPE_CHECKING:
    from app.modulos.voz_recordatorios.nucleo.dictados_service import NuevoDictado
    from app.modulos.voz_recordatorios.nucleo.recordatorios_service import NuevoRecordatorio


class Transcriptor(Protocol):
    def transcribir(self, audio: bytes, tipo: str) -> str:
        """Lanza ServicioExterno, LimiteAlcanzado o SinConfigurar si no se puede."""


class Interprete(Protocol):
    def extraer(self, texto: str, hoy: date) -> tuple[list[dict], list[dict]]:
        """Las novedades y los pendientes, tal como se dijeron. Lanza lo mismo que Transcriptor."""


class RepoDictados(Protocol):
    def guardar(self, dictado: "NuevoDictado", usuario_id: UUID) -> dict | None:
        """El dictado guardado; si ya estaba, el mismo. None si la clave la usó otra persona."""


class RepoRecordatorios(Protocol):
    def guardar(self, recordatorio: "NuevoRecordatorio", usuario_id: UUID) -> bool:
        """Si ya estaba no lo duplica. False si el identificador lo usó otra persona."""

    def guardar_siguiente(self, recordatorio: "NuevoRecordatorio", usuario_id: UUID) -> None:
        """Si ya estaba, no hace nada."""

    def de_animales(self, animal_ids: list[UUID]) -> list[dict]:
        """Los pendientes, por fecha, y los últimos 10 completados."""

    def para_cambiar(self, recordatorio_id: UUID) -> dict | None:
        """Lo aparta hasta que termine la transacción, para que nadie más lo cambie a la vez."""

    def marcar(self, recordatorio_id: UUID, completado: bool) -> None: ...
    def esta_completado(self, recordatorio_id: UUID) -> bool: ...
    def borrar(self, recordatorio_id: UUID) -> None: ...


class Animales(Protocol):
    def especie(self, animal_id: UUID, finca_id: UUID) -> str | None:
        """None si no existe o es de otra finca."""

    def de_la_finca(self, finca_id: UUID) -> list[dict]:
        """id, nombre, arete y lote de cada uno."""


class Repos(Protocol):
    dictados: RepoDictados
    recordatorios: RepoRecordatorios
    animales: Animales
    archivos: Archivos

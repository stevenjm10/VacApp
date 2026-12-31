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
    def vencidos(self) -> list[dict]:
        """Los pendientes de todas las fincas que vencieron en el último día, con su `finca_id`."""


class RepoAvisos(Protocol):
    def suscribir(self, usuario_id: UUID, suscripcion: dict) -> None:
        """Un teléfono avisa a una sola persona: la última que lo suscribió."""

    def quitar(self, usuario_id: UUID, endpoint: str) -> None:
        """Solo si es de esa persona."""

    def olvidar(self, endpoint: str) -> None: ...
    def suscripciones(self, usuario_id: UUID) -> list[dict]: ...
    def ya_avisado(self, usuario_id: UUID, recordatorio_id: UUID, vence: date) -> bool: ...
    def anotar(self, usuario_id: UUID, recordatorio_id: UUID, vence: date) -> None: ...


class Mensajero(Protocol):
    def configurado(self) -> bool: ...
    def clave_publica(self) -> str | None: ...
    def enviar(self, suscripcion: dict, mensaje: dict) -> None:
        """Lanza NoEncontrado si ese teléfono ya no recibe avisos, o ServicioExterno si falló el envío."""


class Animales(Protocol):
    def especie(self, animal_id: UUID, finca_id: UUID) -> str | None:
        """None si no existe o es de otra finca."""

    def de_la_finca(self, finca_id: UUID) -> list[dict]:
        """id, nombre, arete y lote de cada uno."""


class Repos(Protocol):
    dictados: RepoDictados
    recordatorios: RepoRecordatorios
    avisos: RepoAvisos
    animales: Animales
    archivos: Archivos

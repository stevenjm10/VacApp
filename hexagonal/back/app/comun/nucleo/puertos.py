"""Lo que el núcleo necesita de afuera. Cada puerto lo cumple un adaptador, y en las pruebas uno en memoria."""
from collections.abc import Callable
from contextlib import AbstractContextManager
from typing import Any, Protocol, TypeVar
from uuid import UUID

Repos = TypeVar("Repos")

# Al entrar abre una transacción y entrega los repositorios; al salir confirma o, si hubo un error, deshace todo.
Transaccion = Callable[[], AbstractContextManager[Repos]]


class AuthRepository(Protocol):
    def get_finca_by_id(self, finca_id: UUID) -> dict[str, Any] | None: ...
    def get_finca_by_nombre_normalizado(self, nombre_normalizado: str) -> dict[str, Any] | None: ...
    def create_finca(
        self,
        *,
        nombre: str,
        nombre_normalizado: str,
        ciudad: str | None = None,
        direccion: str | None = None,
    ) -> dict[str, Any]: ...
    def get_usuario_by_correo(self, correo_norm: str) -> dict[str, Any] | None: ...
    def get_usuario_by_telefono(self, telefono_norm: str) -> dict[str, Any] | None: ...
    def get_usuario_by_id(self, usuario_id: UUID) -> dict[str, Any] | None: ...
    def create_usuario(
        self,
        *,
        finca_id: UUID,
        nombre: str,
        correo: str | None,
        telefono: str | None,
        clave_hash: str,
    ) -> dict[str, Any]: ...
    def registrar_cambio(
        self,
        *,
        usuario_id: UUID,
        entidad: str,
        entidad_id: UUID,
        accion: str,
        detalle: dict[str, Any] | None = None,
    ) -> None: ...
    def personas(self, finca_id: UUID) -> list[dict[str, Any]]: ...
    def apartar(self, usuario_id: UUID) -> None:
        """Nadie más cambia esa cuenta hasta que termine la transacción."""

    def pidio_enlace_hace_poco(self, usuario_id: UUID) -> bool: ...
    def cambiar_clave(self, usuario_id: UUID, nueva: str, anterior: str) -> bool:
        """False si `anterior` ya no es la clave guardada."""


class Cambios(Protocol):
    def quien_cambio(self, entidad_id: UUID, campos: list[str]) -> str | None:
        """La última persona que cambió alguno de esos campos."""

    def actualizar(self, entidad: str, entidad_id: UUID, valores: dict) -> dict:
        """Lanza Conflicto si otro registro ya tiene un dato que no se puede repetir."""

    def registrar(self, usuario_id: UUID, entidad: str, entidad_id: UUID, detalle: dict) -> None: ...
    def de(self, ids: list[UUID]) -> list[dict]:
        """Quién corrigió esos registros, cuándo y qué decían antes."""

    def en_pantalla(self, valor: Any) -> Any:
        """El valor como lo recibe la app, para compararlo con lo que la persona vio."""


class Archivos(Protocol):
    def guardar(self, usuario_id: UUID, tipo: str, ruta: str, huella: str, clave: UUID) -> dict | None:
        """None si esa clave ya se usó."""

    def guardado(self, clave: UUID, usuario_id: UUID) -> dict | None: ...
    def ruta(self, archivo_id: UUID, finca_id: UUID) -> str | None: ...
    def cuantos(self, tipo: str, ids: list[UUID], finca_id: UUID) -> int: ...
    def rutas(self, ids: list[UUID]) -> dict[UUID, str]: ...


class Almacen(Protocol):
    def guardar(self, ruta: str, datos: bytes) -> None: ...
    def leer(self, ruta: str) -> bytes: ...


class Correo(Protocol):
    def configurado(self) -> bool: ...
    def direccion_web(self) -> str:
        """Dónde se abre la app, sin la barra final."""

    def enviar(self, para: str, asunto: str, texto: str) -> None: ...

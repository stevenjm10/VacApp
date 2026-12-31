from __future__ import annotations 

import hashlib
import os
import re
import threading
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Protocol
from uuid import UUID

import bcrypt
import jwt

JWT_SECRET = os.environ["JWT_SECRET"]  # sin valor por defecto: si falta, la API no arranca

INTENTOS_MAXIMOS = 5  # VAC-79: tras cinco claves equivocadas hay que esperar
ESPERA_SEGUNDOS = 15 * 60
MAXIMO_CLAVES_EN_MEMORIA = 10_000
_INTENTOS: dict[str, tuple[int, float]] = {}  # clave del identificador -> (fallos, hasta)
_candado = threading.Lock()


class AuthError(Exception):
    """Error de autenticacion, validacion o aislamiento por finca."""


class AuthBloqueado(AuthError):
    """Demasiados intentos fallidos para este identificador (VAC-79)."""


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


@dataclass(frozen=True)
class SesionFinca:
    """Sesion autenticada sin roles: todos ven y hacen todo dentro de finca_id."""

    usuario_id: UUID
    finca_id: UUID
    nombre: str
    finca_nombre: str
    correo: str | None
    telefono: str | None


def normalizar_finca(nombre: str) -> str:
    return " ".join(nombre.strip().lower().split())


def normalizar_correo(correo: str | None) -> str | None:
    if not correo:
        return None
    limpio = correo.strip().lower()
    return limpio or None


def normalizar_telefono(telefono: str | None) -> str | None:
    if not telefono:
        return None
    limpio = re.sub(r"[^\d+]", "", telefono.strip())
    return limpio or None


def _hash_password(password: str) -> str:
    if len(password) < 8:
        raise AuthError("La contrasena debe tener al menos 8 caracteres.")
    if len(password.encode("utf-8")) > 72:  # limite de bcrypt
        raise AuthError("La contrasena es demasiado larga.")
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def _verify_password(password: str, clave_hash: str) -> bool:
    if not clave_hash or len(password.encode("utf-8")) > 72:
        return False
    return bcrypt.checkpw(password.encode("utf-8"), clave_hash.encode("utf-8"))


class AuthService:
    """Servicio monolitico de cuentas por finca (sin roles) y autoria."""

    def __init__(
        self,
        repo: AuthRepository,
        jwt_ttl_horas: int = 24,
    ) -> None:
        self.repo = repo
        self.jwt_ttl_horas = jwt_ttl_horas

    def registrar(
        self,
        *,
        nombre: str,
        password: str,
        finca_nombre: str | None = None,
        codigo_finca: UUID | None = None,
        correo: str | None = None,
        telefono: str | None = None,
        ciudad: str | None = None,
        direccion: str | None = None,
    ) -> tuple[str, SesionFinca]:
        """Con finca_nombre crea la finca; con codigo_finca entra a una que ya existe."""
        finca_limpia = (finca_nombre or "").strip()
        finca_norm = normalizar_finca(finca_limpia)
        nombre_limpio = nombre.strip()
        correo_norm = normalizar_correo(correo)
        telefono_norm = normalizar_telefono(telefono)

        if bool(finca_norm) == bool(codigo_finca):
            raise AuthError("Indica el nombre de tu finca nueva o el codigo de una que ya existe.")
        if not nombre_limpio:
            raise AuthError("El nombre es obligatorio.")
        if not correo_norm and not telefono_norm:
            raise AuthError("Debes ingresar correo o telefono.")
        if correo_norm and not re.fullmatch(r"[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+", correo_norm):
            raise AuthError("El correo no es valido.")

        if correo_norm and self.repo.get_usuario_by_correo(correo_norm):
            raise AuthError("Ya existe una cuenta con ese correo.")
        if telefono_norm and self.repo.get_usuario_by_telefono(telefono_norm):
            raise AuthError("Ya existe una cuenta con ese telefono.")

        finca_creada = False
        if codigo_finca:
            finca = self.repo.get_finca_by_id(codigo_finca)
            if finca is None:
                raise AuthError("No existe una finca con ese codigo.")
        elif self.repo.get_finca_by_nombre_normalizado(finca_norm):
            # El nombre no basta para entrar: cualquiera podria ver los datos de otra finca.
            raise AuthError("Ya existe una finca con ese nombre. Pide el codigo a alguien de la finca.")
        else:
            finca = self.repo.create_finca(
                nombre=finca_limpia,
                nombre_normalizado=finca_norm,
                ciudad=ciudad.strip() if ciudad else None,
                direccion=direccion.strip() if direccion else None,
            )
            finca_creada = True

        usuario = self.repo.create_usuario(
            finca_id=UUID(str(finca["id"])),
            nombre=nombre_limpio,
            correo=correo_norm,
            telefono=telefono_norm,
            clave_hash=_hash_password(password),
        )

        usuario_id = UUID(str(usuario["id"]))
        finca_id = UUID(str(finca["id"]))

        if finca_creada:
            self.repo.registrar_cambio(
                usuario_id=usuario_id,
                entidad="fincas",
                entidad_id=finca_id,
                accion="CREAR",
                detalle={"nombre": finca["nombre"]},
            )
        self.repo.registrar_cambio(
            usuario_id=usuario_id,
            entidad="usuarios",
            entidad_id=usuario_id,
            accion="CREAR",
            detalle={"finca_id": str(finca_id), "nombre": nombre_limpio},
        )

        sesion = SesionFinca(
            usuario_id=usuario_id,
            finca_id=finca_id,
            nombre=usuario["nombre"],
            finca_nombre=finca["nombre"],
            correo=usuario.get("correo"),
            telefono=usuario.get("telefono"),
        )
        return self._emitir_token(sesion), sesion

    def login(self, identificador: str, password: str) -> tuple[str, SesionFinca]:
        raw = identificador.strip()
        if not raw:
            raise AuthError("Ingresa tu correo o telefono.")

        clave = self._clave_intento(raw)
        ahora = time.monotonic()
        with _candado:
            fallos, hasta = _INTENTOS.get(clave, (0, 0.0))
            if hasta > ahora:
                minutos = max(1, round((hasta - ahora) / 60))
                raise AuthBloqueado(f"Demasiados intentos. Espera {minutos} minutos y vuelve a probar.")

        usuario = self._buscar_usuario_por_identificador(raw)
        if not usuario or not _verify_password(password, usuario["clave_hash"]):
            with _candado:
                fallos, hasta = _INTENTOS.get(clave, (0, 0.0))
                if hasta <= ahora:
                    if fallos >= INTENTOS_MAXIMOS:  # cumplida la espera, empieza una ventana nueva
                        fallos = 0
                    fallos += 1
                    hasta = ahora + ESPERA_SEGUNDOS if fallos >= INTENTOS_MAXIMOS else 0.0
                    if len(_INTENTOS) >= MAXIMO_CLAVES_EN_MEMORIA:  # no crecer sin limite
                        _INTENTOS.clear()
                    _INTENTOS[clave] = (fallos, hasta)
                if hasta > ahora:
                    minutos = max(1, round((hasta - ahora) / 60))
                    raise AuthBloqueado(f"Demasiados intentos. Espera {minutos} minutos y vuelve a probar.")
            raise AuthError("Credenciales invalidas.")

        with _candado:
            _INTENTOS.pop(clave, None)  # entrar bien reinicia el contador

        sesion = SesionFinca(
            usuario_id=UUID(str(usuario["id"])),
            finca_id=UUID(str(usuario["finca_id"])),
            nombre=usuario["nombre"],
            finca_nombre=usuario.get("finca_nombre", ""),
            correo=usuario.get("correo"),
            telefono=usuario.get("telefono"),
        )
        return self._emitir_token(sesion), sesion

    def resolver_sesion(self, token: str) -> SesionFinca:
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
            usuario_id = UUID(payload["sub"])
            finca_id_token = UUID(payload["finca_id"])
        except Exception as exc:
            raise AuthError("Token invalido o expirado.") from exc

        usuario = self.repo.get_usuario_by_id(usuario_id)
        if not usuario:
            raise AuthError("Usuario no encontrado.")

        finca_id_bd = UUID(str(usuario["finca_id"]))
        if finca_id_bd != finca_id_token:
            raise AuthError("La finca de la sesion no coincide con la cuenta.")

        return SesionFinca(
            usuario_id=usuario_id,
            finca_id=finca_id_bd,
            nombre=usuario["nombre"],
            finca_nombre=usuario.get("finca_nombre", ""),
            correo=usuario.get("correo"),
            telefono=usuario.get("telefono"),
        )

    def validar_pertenencia_finca(self, sesion: SesionFinca, entidad_finca_id: UUID) -> None:
        """Garantiza aislamiento estricto: solo se opera sobre datos de la propia finca."""
        if sesion.finca_id != entidad_finca_id:
            raise AuthError("Acceso denegado: el recurso pertenece a otra finca.")

    @staticmethod
    def _clave_intento(raw: str) -> str:
        """La misma clave para un correo con mayusculas o un telefono con espacios; nunca se guarda el correo."""
        if "@" in raw:
            normalizado = normalizar_correo(raw) or raw.lower()
        else:
            normalizado = normalizar_telefono(raw) or raw.lower()
        return hashlib.sha256(normalizado.encode("utf-8")).hexdigest()

    def _buscar_usuario_por_identificador(self, raw: str) -> dict[str, Any] | None:
        if "@" in raw:
            correo_norm = normalizar_correo(raw)
            return self.repo.get_usuario_by_correo(correo_norm) if correo_norm else None

        telefono_norm = normalizar_telefono(raw)
        if telefono_norm:
            usuario = self.repo.get_usuario_by_telefono(telefono_norm)
            if usuario:
                return usuario

        correo_fallback = normalizar_correo(raw)
        return self.repo.get_usuario_by_correo(correo_fallback) if correo_fallback else None

    def _emitir_token(self, sesion: SesionFinca) -> str:
        ahora = datetime.now(timezone.utc)
        payload = {
            "sub": str(sesion.usuario_id),
            "finca_id": str(sesion.finca_id),
            "iat": int(ahora.timestamp()),
            "exp": int((ahora + timedelta(hours=self.jwt_ttl_horas)).timestamp()),
        }
        return jwt.encode(payload, JWT_SECRET, algorithm="HS256")

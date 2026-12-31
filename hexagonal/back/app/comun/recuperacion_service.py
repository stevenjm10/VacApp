"""Recuperar la contraseña con un enlace por correo (VAC-72)."""
import logging
import os
from datetime import datetime, timedelta, timezone
from uuid import UUID

import jwt
from fastapi import APIRouter, BackgroundTasks, HTTPException
from pydantic import BaseModel

from app.comun import correo
from app.comun.nucleo.auth_service import JWT_SECRET, AuthError, _hash_password, normalizar_correo
from app.database.auth_repository import AuthRepositoryPg
from app.database.db import get_conn
from app.errores import errores

router = APIRouter(prefix="/recuperaciones", tags=["cuentas"])
registro = logging.getLogger(__name__)

MINUTOS = 30
RESPUESTA = "Si ese correo tiene una cuenta, te enviamos un enlace. Vence en 30 minutos."
ENLACE_MALO = "Este enlace ya no sirve. Pide uno nuevo."
TEXTO = """Hola, {nombre}:

Pidieron cambiar la contraseña de tu cuenta de VacApp. Ábrelo para elegir una nueva:

{enlace}

Vence en 30 minutos y sirve una sola vez. Si no fuiste tú, no hagas nada: tu contraseña sigue igual.
"""


class Pedido(BaseModel):
    correo: str


class ClaveNueva(BaseModel):
    token: str  # el que llegó en el enlace
    password: str


class Aviso(BaseModel):
    mensaje: str


def _firma(clave_hash: str) -> str:
    """Se firma con la contraseña actual: al cambiarla, todos sus enlaces dejan de servir sin guardarlos."""
    return JWT_SECRET + clave_hash


def crear_token(usuario: dict) -> str:
    vence = datetime.now(timezone.utc) + timedelta(minutes=MINUTOS)
    # kid dice de quién es, para saber con qué firma comprobarlo
    return jwt.encode({"exp": vence}, _firma(usuario["clave_hash"]), algorithm="HS256", headers={"kid": str(usuario["id"])})


def _enviar_enlace(direccion: str) -> None:
    """Después de responder: así ni el texto ni la demora revelan si el correo tiene una cuenta."""
    try:
        with get_conn() as conn, conn.cursor() as cur:
            repo = AuthRepositoryPg(cur)
            usuario = repo.get_usuario_by_correo(normalizar_correo(direccion))
            if not usuario:
                return
            cur.execute("SELECT 1 FROM usuarios WHERE id = %s FOR UPDATE", (usuario["id"],))  # uno a la vez
            cur.execute(
                """SELECT 1 FROM cambios WHERE usuario_id = %s AND entidad = 'recuperaciones'
                   AND fecha > now() - interval '2 minutes'""",
                (usuario["id"],),
            )
            if cur.fetchone():  # nadie puede llenarle el correo a otra persona
                return
            repo.registrar_cambio(
                usuario_id=usuario["id"], entidad="recuperaciones", entidad_id=usuario["id"], accion="CREAR"
            )
        # Va después de #: el navegador no lo manda al servidor y no queda en sus registros
        enlace = f"{os.environ['APP_URL'].rstrip('/')}/recuperar#{crear_token(usuario)}"
        correo.enviar(usuario["correo"], "Cambia tu contraseña de VacApp", TEXTO.format(nombre=usuario["nombre"], enlace=enlace))
    except Exception:
        registro.exception("No se pudo enviar el enlace de recuperación")


@router.post("", responses=errores(422, 503))
def pedir_enlace(pedido: Pedido, tareas: BackgroundTasks) -> Aviso:
    """Envía el enlace si el correo tiene una cuenta. La respuesta es la misma si no la tiene."""
    if not correo.configurado():
        raise HTTPException(503, "Todavía no podemos enviar correos. Inténtalo más tarde.")
    tareas.add_task(_enviar_enlace, pedido.correo)
    return Aviso(mensaje=RESPUESTA)


@router.post("/clave", responses=errores(400, 422))
def cambiar_clave(nueva: ClaveNueva) -> Aviso:
    """Cambia la contraseña con el enlace del correo, que desde ese momento deja de servir."""
    with get_conn() as conn, conn.cursor() as cur:
        repo = AuthRepositoryPg(cur)
        try:
            usuario = repo.get_usuario_by_id(UUID(jwt.get_unverified_header(nueva.token)["kid"]))
            jwt.decode(nueva.token, _firma(usuario["clave_hash"]), algorithms=["HS256"], options={"require": ["exp"]})
        except (jwt.PyJWTError, KeyError, TypeError, ValueError, AttributeError):
            raise HTTPException(400, ENLACE_MALO) from None
        try:
            clave_hash = _hash_password(nueva.password)
        except AuthError as error:
            raise HTTPException(400, str(error)) from error
        cur.execute(
            "UPDATE usuarios SET clave_hash = %s WHERE id = %s AND clave_hash = %s",
            (clave_hash, usuario["id"], usuario["clave_hash"]),
        )
        if cur.rowcount != 1:  # dos usos del mismo enlace a la vez
            raise HTTPException(400, ENLACE_MALO)
        repo.registrar_cambio(
            usuario_id=usuario["id"], entidad="usuarios", entidad_id=usuario["id"], accion="ACTUALIZAR",
            detalle={"clave": "cambiada con un enlace"},
        )
    return Aviso(mensaje="Tu contraseña cambió. Ingresa con la nueva.")

"""Suscripciones de notificaciones push (VAC-24).

La clave pública VAPID se entrega al navegador y las suscripciones se guardan en `cambios`
como `entidad='push'`, sin añadir tablas. El envío a la hora del recordatorio queda para
cuando estén configuradas las claves VAPID y el despachador de avisos.
"""
import json
import os
from uuid import UUID, uuid5

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from psycopg2.extras import Json

from app.comun.usuarios_service import Sesion
from app.database.db import get_conn
from app.errores import errores

router = APIRouter(prefix="/push", tags=["notificaciones"])


class Suscripcion(BaseModel):
    endpoint: str = Field(min_length=1, max_length=2048)
    p256dh: str = Field(min_length=1, max_length=256)
    auth: str = Field(min_length=1, max_length=256)


class BorrarSuscripcion(BaseModel):
    endpoint: str


def _id_de(endpoint: str) -> UUID:
    return uuid5(UUID("6ba7b811-9dad-11d1-80b4-00c04fd430c8"), endpoint)


@router.get("/config", responses=errores(503))
def configuracion() -> dict[str, str]:
    """La clave pública VAPID que necesita el navegador para suscribirse."""
    llave = os.environ.get("VAPID_PUBLIC_KEY")
    if not llave:
        raise HTTPException(503, "Los avisos aún no están configurados en el servidor.")
    return {"vapid_public_key": llave}


@router.post("/suscripciones", responses=errores(400, 401, 422))
def guardar(s: Suscripcion, sesion: Sesion) -> dict[str, bool]:
    """Guarda o actualiza la suscripción de este teléfono para esta cuenta."""
    if not s.endpoint.startswith("https://"):
        raise HTTPException(400, "La dirección de avisos debe usar HTTPS.")
    detalle = {"endpoint": s.endpoint, "p256dh": s.p256dh, "auth": s.auth}
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("DELETE FROM cambios WHERE entidad = 'push' AND entidad_id = %s", (_id_de(s.endpoint),))
        cur.execute(
            """INSERT INTO cambios (usuario_id, entidad, entidad_id, accion, detalle)
               VALUES (%s, 'push', %s, 'CREAR', %s)""",
            (sesion.usuario_id, _id_de(s.endpoint), Json(detalle)),
        )
    return {"guardada": True}


@router.delete("/suscripciones", responses=errores(401, 422))
def quitar(s: BorrarSuscripcion, sesion: Sesion) -> dict[str, bool]:
    """Quita la suscripción cuando la persona desactiva los avisos."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "DELETE FROM cambios WHERE entidad = 'push' AND usuario_id = %s AND detalle->>'endpoint' = %s",
            (sesion.usuario_id, s.endpoint),
        )
    return {"guardada": False}


def suscripciones_de(usuario_id: UUID) -> list[dict]:
    """Las suscripciones guardadas de una persona, para el despachador de avisos."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT detalle FROM cambios WHERE entidad = 'push' AND usuario_id = %s ORDER BY fecha DESC",
            (usuario_id,),
        )
        return [json.loads(fila["detalle"]) if isinstance(fila["detalle"], str) else fila["detalle"] for fila in cur.fetchall()]

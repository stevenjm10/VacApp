"""Suscripciones y envío de notificaciones push (VAC-24).

La clave pública VAPID se entrega al navegador y las suscripciones se guardan en `cambios`
como `entidad='push'`, sin añadir tablas. `python -m app.comun.push_service` revisa los
recordatorios vencidos y envía un aviso por teléfono, una sola vez por fecha, con el enlace
que abre ese recordatorio en la app.
"""
import json
import logging
import os
import re
from uuid import UUID, uuid5

from fastapi import APIRouter, HTTPException
from pywebpush import WebPushException, webpush
from pydantic import BaseModel, Field
from psycopg2.extras import Json
from requests import RequestException, Session

from app.comun.usuarios_service import Sesion
from app.database.db import get_conn
from app.errores import errores

router = APIRouter(prefix="/push", tags=["notificaciones"])
registro = logging.getLogger(__name__)

ESPACIO = UUID("6ba7b811-9dad-11d1-80b4-00c04fd430c8")
# Chrome, Firefox, Safari y Edge. Sin esta lista, cualquier cuenta haría que el servidor llame a donde quiera.
# Se compara el texto completo: separar la dirección no sirve, porque no todos los programas la leen igual.
SERVICIO_PUSH = re.compile(
    r"https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com"
    r"|([a-z0-9-]+\.)+(push\.apple|notify\.windows)\.com)/\S+"
)


class Suscripcion(BaseModel):
    endpoint: str = Field(min_length=1, max_length=2048)
    p256dh: str = Field(min_length=1, max_length=256)
    auth: str = Field(min_length=1, max_length=256)


class BorrarSuscripcion(BaseModel):
    endpoint: str


def _id_de(valor: str) -> UUID:
    return uuid5(ESPACIO, valor)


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
    if not SERVICIO_PUSH.fullmatch(s.endpoint):
        raise HTTPException(400, "Este navegador no permite avisos con la app cerrada.")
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
        return [json.loads(f["detalle"]) if isinstance(f["detalle"], str) else f["detalle"] for f in cur.fetchall()]


def _quitar_suscripcion(endpoint: str) -> None:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("DELETE FROM cambios WHERE entidad = 'push' AND entidad_id = %s", (_id_de(endpoint),))


def _ya_avisado(usuario_id: UUID, recordatorio_id: UUID, vence) -> bool:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT 1 FROM cambios WHERE entidad = 'avisos_push' AND usuario_id = %s
               AND entidad_id = %s""",
            (usuario_id, _id_de(f"{recordatorio_id}:{vence}")),
        )
        return cur.fetchone() is not None


def _marcar_avisado(usuario_id: UUID, recordatorio_id: UUID, vence) -> None:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """INSERT INTO cambios (usuario_id, entidad, entidad_id, accion, detalle)
               VALUES (%s, 'avisos_push', %s, 'CREAR', %s) ON CONFLICT DO NOTHING""",
            (usuario_id, _id_de(f"{recordatorio_id}:{vence}"), Json({"recordatorio_id": str(recordatorio_id)})),
        )


def enviar_avisi() -> int:
    """Envía el aviso de cada recordatorio vencido una sola vez. Devuelve cuántos se enviaron."""
    from app.modulos.voz_recordatorios import recordatorios_vencidos

    llave, privada, asunto = (os.environ.get(k) for k in ("VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"))
    if not (llave and privada and asunto):
        registro.warning("Sin claves VAPID: no se envían avisos push")
        return 0

    http = Session()
    http.max_redirects = 0  # una redirección llevaría la llamada fuera de la lista
    enviados = 0
    for r in recordatorios_vencidos():
        if _ya_avisado(r["usuario_id"], r["id"], r["vence"]):
            continue
        suscripciones = suscripciones_de(r["usuario_id"])
        if not suscripciones:
            continue
        titulo = f"Recordatorio: {r['descripcion']}"
        animal = r.get("animal")
        cuerpo = f"Toca para verlo de {animal}." if animal else "Toca para verlo."
        datos = json.dumps({
            "titulo": titulo,
            "cuerpo": cuerpo,
            "url": f"/recordatorios?ver={r['id']}",
            "tag": str(r["id"]),
        })
        ok = False
        for suscripcion in suscripciones:
            if not SERVICIO_PUSH.fullmatch(suscripcion["endpoint"]):  # guardada antes de que hubiera lista
                _quitar_suscripcion(suscripcion["endpoint"])
                continue
            try:
                webpush(
                    subscription_info={"endpoint": suscripcion["endpoint"], "keys": {"p256dh": suscripcion["p256dh"], "auth": suscripcion["auth"]}},
                    data=datos,
                    vapid_private_key=privada,
                    vapid_claims={"sub": asunto},
                    timeout=10,
                    requests_session=http,
                )
                ok = True
            except (WebPushException, RequestException) as error:
                if error.response is not None and error.response.status_code in (404, 410):
                    _quitar_suscripcion(suscripcion["endpoint"])
                else:
                    registro.warning("No se pudo enviar el aviso push: %s", error)
        if ok:
            _marcar_avisado(r["usuario_id"], r["id"], r["vence"])
            enviados += 1
    return enviados


if __name__ == "__main__":
    print(enviar_avisi())

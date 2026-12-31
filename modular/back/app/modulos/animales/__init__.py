"""Animales, bitácora y tratamientos. Interfaz pública del módulo."""
from uuid import UUID

from app.modulos.animales import animales_service, bitacoras_service, tratamientos_service
from app.modulos.animales.dependencias import registrar_tareas_cumplidas, registrar_verificadores_dictado
from app.modulos.animales.tratamientos_service import Tipo, Unidad

router = animales_service.router
router_qr = animales_service.router_qr
tratamientos_router = tratamientos_service.router
bitacoras_router = bitacoras_service.router


def exigir_animal(cur, animal_id: UUID, sesion) -> str:
    """Valida que el animal exista y pertenezca a la finca de la sesión (404 si no). Devuelve su especie."""
    cur.execute(
        "SELECT especie FROM animales WHERE id = %s AND finca_id = %s",
        (animal_id, sesion.finca_id),
    )
    animal = cur.fetchone()
    if not animal:
        from fastapi import HTTPException

        raise HTTPException(404, "Animal no encontrado")
    return animal["especie"]


def listar_animales_finca(finca_id: UUID):
    """Devuelve animales de la finca para módulos externos sin consultar la tabla directo."""
    from app.database.db import get_conn

    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT id, nombre, arete, lote FROM animales WHERE finca_id = %s ORDER BY creado_en",
            (finca_id,),
        )
        return cur.fetchall()


__all__ = [
    "Tipo",
    "Unidad",
    "bitacoras_router",
    "exigir_animal",
    "listar_animales_finca",
    "registrar_tareas_cumplidas",
    "registrar_verificadores_dictado",
    "router",
    "router_qr",
    "tratamientos_router",
]
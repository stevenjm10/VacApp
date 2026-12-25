from datetime import date, datetime
from io import BytesIO
from typing import Literal
from uuid import UUID, uuid4

import segno
from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field

from app.database.db import get_conn
from app.errores import errores
from app.services.usuarios_service import Sesion

router = APIRouter(prefix="/animales", tags=["animales"])

Especie = Literal["bovino", "porcino", "ovino", "avicola"]


class Animal(BaseModel):
    nombre: str | None = Field(None, description="Nombre del animal")
    especie: Especie
    arete: str | None = Field(None, description="Único en la finca; en un lote va vacío")
    lote: str | None = Field(None, description="Nombre del lote, si no hay arete")
    raza: str | None = None
    sexo: str | None = Field(None, description="macho o hembra")
    nacimiento: date | None = Field(None, description="Fecha de nacimiento")
    qr: str | None = Field(None, description="Código del QR; si no se envía, se genera")


class AnimalRegistrado(Animal):
    id: UUID
    finca_id: UUID
    usuario_id: UUID  # quien lo registró
    qr: str
    ultimo_peso_real_kg: float | None
    creado_en: datetime


@router.post("", responses=errores(400, 401, 409, 422))
def registrar_animal(a: Animal, sesion: Sesion) -> AnimalRegistrado:
    if not a.arete and not a.lote:
        raise HTTPException(400, "Indica el arete del animal o el lote")
    if a.arete and a.lote:
        raise HTTPException(400, "Indica solo arete O lote, no los dos juntos")

    # QR siempre obligatorio: si no viene, generar UUID
    qr_val = a.qr or str(uuid4())

    with get_conn() as conn, conn.cursor() as cur:
        # Validar que no exista otro animal con el mismo arete en la finca
        if a.arete:
            cur.execute(
                "SELECT 1 FROM animales WHERE finca_id = %s AND UPPER(BTRIM(arete)) = UPPER(BTRIM(%s)) AND arete IS NOT NULL AND BTRIM(arete) <> ''",
                (sesion.finca_id, a.arete)
            )
            if cur.fetchone():
                raise HTTPException(409, f"Ya existe un animal con arete '{a.arete}' en la finca.")
        cur.execute(
            """INSERT INTO animales (finca_id, usuario_id, qr, nombre, especie, arete, lote, raza, sexo, nacimiento)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING *""",
            (sesion.finca_id, sesion.usuario_id, qr_val, a.nombre, a.especie, a.arete, a.lote,
             a.raza, a.sexo, a.nacimiento),
        )
        return cur.fetchone()


@router.get("", responses=errores(401, 422))
def inventario(sesion: Sesion, especie: Especie | None = None) -> list[AnimalRegistrado]:
    with get_conn() as conn, conn.cursor() as cur:
        sql = "SELECT * FROM animales WHERE finca_id = %s"
        params = [sesion.finca_id]
        if especie:
            sql += " AND especie = %s"
            params.append(especie)
        cur.execute(sql + " ORDER BY creado_en", params)
        return cur.fetchall()


@router.get(
    "/{animal_id}/qr",
    response_class=Response,
    responses=errores(401, 404, 422)
    | {200: {"content": {"image/png": {"schema": {"type": "string", "format": "binary"}}}}},
)
def imagen_qr(animal_id: UUID, sesion: Sesion):
    """El QR para imprimir y pegar en el arete. Solo lleva el código al azar del animal (RN-04)."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("SELECT qr FROM animales WHERE id = %s AND finca_id = %s", (animal_id, sesion.finca_id))
        animal = cur.fetchone()
    if not animal:
        raise HTTPException(404, "Animal no encontrado")
    imagen = BytesIO()
    # Corrección «q»: se lee aunque el arete se ensucie o se raye hasta en una cuarta parte
    segno.make_qr(animal["qr"], error="q").save(imagen, kind="png", scale=20, border=4)
    return Response(imagen.getvalue(), media_type="image/png", headers={"Cache-Control": "no-store"})

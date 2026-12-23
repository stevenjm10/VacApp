from datetime import date, datetime
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.database.db import get_conn
from app.errores import errores
from app.services.usuarios_service import Sesion

router = APIRouter(prefix="/animales", tags=["animales"])

Especie = Literal["bovino", "porcino", "ovino", "avicola"]


class Animal(BaseModel):
    nombre: str | None = None
    especie: Especie
    arete: str | None = None
    lote: str | None = None
    raza: str | None = None
    sexo: str | None = None
    nacimiento: date | None = None


class AnimalRegistrado(Animal):
    id: UUID
    finca_id: UUID
    usuario_id: UUID  # quien lo registró
    qr: str
    ultimo_peso_real_kg: float | None
    creado_en: datetime


@router.post("", responses=errores(400, 401, 422))
def registrar_animal(a: Animal, sesion: Sesion) -> AnimalRegistrado:
    if not a.arete and not a.lote:
        raise HTTPException(400, "Indica el arete del animal o el lote")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """INSERT INTO animales (finca_id, usuario_id, qr, nombre, especie, arete, lote, raza, sexo, nacimiento)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING *""",
            (sesion.finca_id, sesion.usuario_id, str(uuid4()), a.nombre, a.especie, a.arete, a.lote,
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

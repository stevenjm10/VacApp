from datetime import date
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.database.db import get_conn
from app.services.usuarios_service import Sesion

router = APIRouter(prefix="/animales", tags=["animales"])


class Animal(BaseModel):
    nombre: str | None = None
    especie: str  # bovino | porcino | ovino | avicola
    arete: str | None = None
    lote: str | None = None
    raza: str | None = None
    sexo: str | None = None
    nacimiento: date | None = None


@router.post("")
def registrar_animal(a: Animal, sesion: Sesion):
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


@router.get("")
def inventario(sesion: Sesion, especie: str | None = None):
    with get_conn() as conn, conn.cursor() as cur:
        sql = "SELECT * FROM animales WHERE finca_id = %s"
        params = [sesion.finca_id]
        if especie:
            sql += " AND especie = %s"
            params.append(especie)
        cur.execute(sql + " ORDER BY creado_en", params)
        return cur.fetchall()

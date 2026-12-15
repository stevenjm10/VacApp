from datetime import date

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.database.db import get_conn

router = APIRouter(prefix="/animales", tags=["animales"])


class Animal(BaseModel):
    ganadero_id: int
    nombre: str | None = None
    especie: str  # bovino | porcino | ovino | avicola
    arete: str | None = None
    lote: str | None = None
    raza: str | None = None
    sexo: str | None = None
    nacimiento: date | None = None


@router.post("")
def registrar_animal(a: Animal):
    if not a.arete and not a.lote:
        raise HTTPException(400, "Indica el arete del animal o el lote")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """INSERT INTO animales (ganadero_id, nombre, especie, arete, lote, raza, sexo, nacimiento)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s) RETURNING *""",
            (a.ganadero_id, a.nombre, a.especie, a.arete, a.lote, a.raza, a.sexo, a.nacimiento),
        )
        return cur.fetchone()


@router.get("")
def inventario(ganadero_id: int, especie: str | None = None):
    with get_conn() as conn, conn.cursor() as cur:
        sql = "SELECT * FROM animales WHERE ganadero_id = %s"
        params = [ganadero_id]
        if especie:
            sql += " AND especie = %s"
            params.append(especie)
        cur.execute(sql + " ORDER BY id", params)
        return cur.fetchall()

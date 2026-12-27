from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException
from psycopg2.errors import UniqueViolation
from pydantic import BaseModel, Field, StringConstraints

from app.database.db import get_conn
from app.errores import errores
from app.services.usuarios_service import Sesion

router = APIRouter(prefix="/animales", tags=["animales"])

Especie = Literal["bovino", "porcino", "ovino", "avicola"]
Texto = Annotated[str, StringConstraints(strip_whitespace=True)]  # "  " queda vacío


class Animal(BaseModel):
    nombre: str | None = Field(None, description="Nombre del animal")
    especie: Especie
    arete: Texto | None = Field(None, description="Único en la finca; en un lote va vacío")
    lote: Texto | None = Field(None, description="Nombre del lote, si no hay arete")
    cantidad: int | None = Field(None, ge=1, le=1_000_000, description="Cuántos animales tiene el lote")
    raza: str | None = None
    sexo: str | None = Field(None, description="macho o hembra")
    nacimiento: date | None = Field(None, description="Fecha de nacimiento")


class AnimalRegistrado(Animal):
    id: UUID
    finca_id: UUID
    usuario_id: UUID  # quien lo registró
    qr: str  # lo crea el servidor al registrar el animal
    ultimo_peso_real_kg: float | None
    creado_en: datetime


@router.post("", responses=errores(400, 401, 409, 422))
def registrar_animal(a: Animal, sesion: Sesion) -> AnimalRegistrado:
    if not a.arete and not a.lote:
        raise HTTPException(400, "Indica el arete del animal o el lote")
    if a.arete and a.lote:
        raise HTTPException(400, "Indica solo arete O lote, no los dos juntos")
    if bool(a.lote) != bool(a.cantidad):
        raise HTTPException(400, "Un lote necesita su cantidad de animales; un animal con arete no la lleva")
    if a.nacimiento and a.nacimiento > date.today():
        raise HTTPException(400, "La fecha de nacimiento no puede ser futura")

    with get_conn() as conn, conn.cursor() as cur:
        # Validar que no exista otro animal con el mismo arete en la finca
        if a.arete:
            cur.execute(
                "SELECT 1 FROM animales WHERE finca_id = %s AND UPPER(BTRIM(arete)) = UPPER(BTRIM(%s)) AND arete IS NOT NULL AND BTRIM(arete) <> ''",
                (sesion.finca_id, a.arete)
            )
            if cur.fetchone():
                raise HTTPException(409, f"Ya existe un animal con arete '{a.arete}' en la finca.")
        try:
            cur.execute(
                """INSERT INTO animales (finca_id, usuario_id, qr, nombre, especie, arete, lote, cantidad, raza, sexo, nacimiento)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING *""",
                (sesion.finca_id, sesion.usuario_id, str(uuid4()), a.nombre, a.especie, a.arete or None, a.lote or None,
                 a.cantidad, a.raza, a.sexo, a.nacimiento),
            )
        except UniqueViolation as error:  # dos registros del mismo arete a la vez
            raise HTTPException(409, "Ya existe un animal con ese arete.") from error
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

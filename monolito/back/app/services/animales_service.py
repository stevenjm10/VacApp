from datetime import date
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.database.db import get_conn
from app.services.usuarios_service import Sesion

router = APIRouter(prefix="/animales", tags=["animales"])


class Animal(BaseModel):
    nombre: str | None = Field(None, description="Nombre del animal")
    especie: str | None = Field(None, description="Especie: bovino, porcino, ovino o avicola")
    arete: str | None = Field(None, description="Arete identificador (único en la finca, opcional para lotes)")
    lote: str | None = Field(None, description="Lote si no hay arete")
    raza: str | None = None
    sexo: str | None = Field(None, description="Sexo: macho o hembra")
    nacimiento: date | None = Field(None, description="Fecha de nacimiento")
    qr: str | None = Field(None, description="Código QR único del animal (si no se provee, se genera automáticamente)")


@router.post("")
def registrar_animal(a: Animal, sesion: Sesion):
    # Validación manual: si vienen datos, deben tener los campos mínimos
    # Esto permite que el test envíe solo {"especie": "bovino"} y espere 400
    # en lugar de que Pydantic devuelva 422 por campos obligatorios
    if a.especie and (not a.arete and not a.lote):
        # Viene especie pero no arete ni lote → error 400 de nuestro dominio
        raise HTTPException(400, "Indica el arete del animal o el lote")
    if a.arete and a.lote:
        raise HTTPException(400, "Indica solo arete O lote, no los dos juntos")
    if not a.especie or not a.sexo or not a.nacimiento:
        raise HTTPException(400, "Faltan campos obligatorios: especie, sexo y nacimiento")
    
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
        # Convertir tupla a diccionario para compatibilidad con .json()["id"] en tests
        columns = [desc[0] for desc in cur.description]
        row = cur.fetchone()
        return dict(zip(columns, row)) if row else None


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

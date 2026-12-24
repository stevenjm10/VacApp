from datetime import date
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.database.db import get_conn
from app.errores import errores
from app.services.usuarios_service import Sesion, exigir_animal

router = APIRouter(prefix="/recordatorios", tags=["recordatorios"])

TipoRecordatorio = Literal["VACUNA", "DESPARASITANTE", "REFUERZO", "OTRO"]
UnidadRepeticion = Literal["dias", "semanas", "meses"]


class Recordatorio(BaseModel):
    id: UUID = Field(default_factory=uuid4)  # lo crea el teléfono: reintentar no duplica
    animal_id: UUID
    tipo: TipoRecordatorio
    descripcion: str = Field(min_length=1, max_length=500)
    vence: date
    repetir_cantidad: int | None = Field(None, gt=0, le=365)  # "cada 15 días" -> 15, "dias"
    repetir_unidad: UnidadRepeticion | None = None


@router.post("", responses=errores(400, 401, 404, 409, 422))
def crear_recordatorio(r: Recordatorio, sesion: Sesion) -> Recordatorio:
    if (r.repetir_cantidad is None) != (r.repetir_unidad is None):
        raise HTTPException(400, "La repetición necesita cantidad y unidad (ej. 15 días)")
    repeticion = f"{r.repetir_cantidad} {r.repetir_unidad}" if r.repetir_cantidad else None
    with get_conn() as conn, conn.cursor() as cur:
        exigir_animal(cur, r.animal_id, sesion)
        # Se guarda a mediodía UTC para que el día no cambie con la zona horaria
        cur.execute(
            """INSERT INTO recordatorios (id, animal_id, usuario_id, tipo, descripcion, vence, repeticion)
               VALUES (%s, %s, %s, %s, %s, (%s::date + TIME '12:00') AT TIME ZONE 'UTC', %s)
               ON CONFLICT (id) DO UPDATE SET id = EXCLUDED.id
                   WHERE recordatorios.usuario_id = EXCLUDED.usuario_id
               RETURNING id""",
            (r.id, r.animal_id, sesion.usuario_id, r.tipo, r.descripcion, r.vence, repeticion),
        )
        if not cur.fetchone():
            raise HTTPException(409, "Ese identificador ya se usó")
    return r

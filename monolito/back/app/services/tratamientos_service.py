from datetime import date

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.database.db import get_conn

router = APIRouter(prefix="/tratamientos", tags=["tratamientos"])


class Tratamiento(BaseModel):
    animal_id: int
    dictado_id: int | None = None
    tipo: str  # vacuna | medicamento | desparasitante | vitamina
    producto: str
    dosis: str
    frecuencia_cantidad: int | None = None  # "cada 8 horas" -> 8, "horas"
    frecuencia_unidad: str | None = None
    fecha_inicio: date
    fecha_fin: date | None = None
    indicado_por: str | None = None
    notas: str | None = None


@router.post("")
def registrar_tratamiento(t: Tratamiento):
    if (t.frecuencia_cantidad is None) != (t.frecuencia_unidad is None):
        raise HTTPException(400, "La frecuencia necesita cantidad y unidad (ej. 8 horas)")
    if t.fecha_fin and t.fecha_fin < t.fecha_inicio:
        raise HTTPException(400, "La fecha de fin no puede ser anterior a la de inicio")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """INSERT INTO tratamientos (animal_id, dictado_id, tipo, producto, dosis,
                   frecuencia_cantidad, frecuencia_unidad, fecha_inicio, fecha_fin, indicado_por, notas)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING *""",
            (t.animal_id, t.dictado_id, t.tipo, t.producto, t.dosis, t.frecuencia_cantidad,
             t.frecuencia_unidad, t.fecha_inicio, t.fecha_fin, t.indicado_por, t.notas),
        )
        return cur.fetchone()


@router.get("/ficha/{animal_id}")
def ficha(animal_id: int):
    """El carné del animal: sus datos, los del ganadero y todo lo que se le ha aplicado."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT a.*, u.nombre AS propietario, u.telefono, u.direccion, u.ciudad
               FROM animales a JOIN usuarios u ON u.id = a.ganadero_id WHERE a.id = %s""",
            (animal_id,),
        )
        animal = cur.fetchone()
        if not animal:
            raise HTTPException(404, "Animal no encontrado")
        cur.execute(
            "SELECT * FROM tratamientos WHERE animal_id = %s ORDER BY fecha_inicio DESC, id DESC",
            (animal_id,),
        )
        return {"animal": animal, "tratamientos": cur.fetchall()}


@router.get("/activos")
def tratamientos_activos(ganadero_id: int):
    """Lo que hay que seguir aplicando hoy."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT t.*, a.nombre, a.especie, a.arete, a.lote FROM tratamientos t
               JOIN animales a ON a.id = t.animal_id
               WHERE a.ganadero_id = %s AND t.fecha_inicio <= CURRENT_DATE
                 AND t.fecha_fin >= CURRENT_DATE
               ORDER BY t.fecha_fin""",
            (ganadero_id,),
        )
        return cur.fetchall()

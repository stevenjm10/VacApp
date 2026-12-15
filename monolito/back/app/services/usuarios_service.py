from fastapi import APIRouter
from pydantic import BaseModel

from app.database.db import get_conn

router = APIRouter(prefix="/usuarios", tags=["usuarios"])


class Ganadero(BaseModel):
    nombre: str
    correo: str
    telefono: str | None = None
    direccion: str | None = None
    ciudad: str | None = None


@router.post("")
def crear_ganadero(g: Ganadero):
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """INSERT INTO usuarios (nombre, correo, telefono, direccion, ciudad)
               VALUES (%s, %s, %s, %s, %s) RETURNING *""",
            (g.nombre, g.correo, g.telefono, g.direccion, g.ciudad),
        )
        return cur.fetchone()


@router.get("")
def listar_ganaderos():
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("SELECT * FROM usuarios ORDER BY id")
        return cur.fetchall()

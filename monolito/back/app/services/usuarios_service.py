from fastapi import APIRouter
from pydantic import BaseModel

from app.database.db import get_conn

router = APIRouter(prefix="/usuarios", tags=["usuarios"])


class Usuario(BaseModel):
    nombre: str
    correo: str
    rol: str  # ganadero | veterinario | clinica


@router.post("")
def crear_usuario(u: Usuario):
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "INSERT INTO usuarios (nombre, correo, rol) VALUES (%s, %s, %s) RETURNING *",
            (u.nombre, u.correo, u.rol),
        )
        return cur.fetchone()


@router.get("")
def listar_usuarios(rol: str | None = None):
    with get_conn() as conn, conn.cursor() as cur:
        if rol:
            cur.execute("SELECT * FROM usuarios WHERE rol = %s ORDER BY id", (rol,))
        else:
            cur.execute("SELECT * FROM usuarios ORDER BY id")
        return cur.fetchall()

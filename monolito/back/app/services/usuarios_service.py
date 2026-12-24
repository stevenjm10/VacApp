from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from psycopg2.errors import UniqueViolation
from pydantic import BaseModel

from app.database.auth_repository import AuthRepositoryPg
from app.database.db import get_conn
from app.errores import errores
from app.services.auth_service import AuthError, AuthService, SesionFinca

router = APIRouter(tags=["cuentas"])


class CuentaNueva(BaseModel):
    finca_nombre: str | None = None  # para crear una finca
    codigo_finca: UUID | None = None  # para entrar a una que ya existe; lo da alguien de la finca
    nombre: str
    correo: str | None = None
    telefono: str | None = None
    password: str
    ciudad: str | None = None
    direccion: str | None = None


class Acceso(BaseModel):
    identificador: str  # correo o teléfono
    password: str


class SesionAbierta(BaseModel):
    token: str  # va en la cabecera Authorization: Bearer <token>
    sesion: SesionFinca


class Persona(BaseModel):
    id: UUID
    nombre: str
    correo: str | None
    telefono: str | None
    creado_en: datetime


def sesion_actual(
    credencial: Annotated[HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))],
) -> SesionFinca:
    if not credencial:
        raise HTTPException(401, "Inicia sesión para continuar.")
    with get_conn() as conn, conn.cursor() as cur:
        try:
            return AuthService(AuthRepositoryPg(cur)).resolver_sesion(credencial.credentials)
        except AuthError as error:
            raise HTTPException(401, str(error)) from error


Sesion = Annotated[SesionFinca, Depends(sesion_actual)]


def exigir_animal(cur, animal_id: UUID, sesion: SesionFinca):
    """404 también si es de otra finca: no se revela que existe."""
    cur.execute("SELECT 1 FROM animales WHERE id = %s AND finca_id = %s", (animal_id, sesion.finca_id))
    if not cur.fetchone():
        raise HTTPException(404, "Animal no encontrado")


@router.post("/usuarios", responses=errores(400, 409, 422))
def crear_cuenta(c: CuentaNueva) -> SesionAbierta:
    try:
        with get_conn() as conn, conn.cursor() as cur:
            token, sesion = AuthService(AuthRepositoryPg(cur)).registrar(**c.model_dump())
    except AuthError as error:
        raise HTTPException(400, str(error)) from error
    except UniqueViolation as error:  # dos registros iguales al mismo tiempo
        raise HTTPException(409, "Ya existe una cuenta o una finca con esos datos.") from error
    return {"token": token, "sesion": sesion}


@router.post("/sesiones", responses=errores(401, 422))
def entrar(a: Acceso) -> SesionAbierta:
    with get_conn() as conn, conn.cursor() as cur:
        try:
            token, sesion = AuthService(AuthRepositoryPg(cur)).login(a.identificador, a.password)
        except AuthError as error:
            raise HTTPException(401, str(error)) from error
    return {"token": token, "sesion": sesion}


@router.get("/usuarios", responses=errores(401))
def personas_de_la_finca(sesion: Sesion) -> list[Persona]:
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT id, nombre, correo, telefono, creado_en FROM usuarios WHERE finca_id = %s ORDER BY creado_en",
            (sesion.finca_id,),
        )
        return cur.fetchall()

from datetime import date, datetime
from io import BytesIO
from typing import Annotated, Literal
from uuid import UUID, uuid4

import segno
from fastapi import APIRouter, HTTPException, Response
from psycopg2.errors import UniqueViolation
from pydantic import BaseModel, Field, StringConstraints

from app.database.db import get_conn
from app.errores import errores
from app.comun.adaptadores.postgres import CambiosPg
from app.comun.adaptadores.rutas import Correccion
from app.comun.nucleo.cambios import corregir, exigir_vigente
from app.comun.adaptadores.sesion import Sesion

router = APIRouter(prefix="/animales", tags=["animales"])
router_qr = APIRouter(prefix="/qr", tags=["animales"])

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


class NuevoAnimal(Animal):
    peso_real_kg: float | None = Field(None, ge=0.01, le=99999, description="Peso al registrarlo, en kilogramos; un lote no lo lleva")


class CorreccionAnimal(Animal, Correccion):
    """Solo se cambia lo que se envía; vacío borra el dato."""
    especie: Especie = Field(None)  # se puede omitir, pero no dejar vacía


class AnimalRegistrado(Animal):
    id: UUID
    finca_id: UUID
    usuario_id: UUID  # quien lo registró
    qr: str  # lo crea el servidor al registrar el animal
    ultimo_peso_real_kg: float | None
    creado_en: datetime


class Movimiento(BaseModel):
    """Un registro o una corrección, para la ficha (VAC-33)."""
    accion: Literal["REGISTRO", "CORRECCION"]
    persona: str
    fecha: datetime
    registro: str = Field(description="A qué dato se refiere")
    antes: dict = Field(default_factory=dict)
    despues: dict = Field(default_factory=dict)


def _validar(a: Animal):
    if not a.arete and not a.lote:
        raise HTTPException(400, "Indica el arete del animal o el lote")
    if a.arete and a.lote:
        raise HTTPException(400, "Indica solo arete O lote, no los dos juntos")
    if bool(a.lote) != bool(a.cantidad):
        raise HTTPException(400, "Un lote necesita su cantidad de animales; un animal con arete no la lleva")
    if a.nacimiento and a.nacimiento > date.today():
        raise HTTPException(400, "La fecha de nacimiento no puede ser futura")


@router.post("", responses=errores(400, 401, 409, 422))
def registrar_animal(a: NuevoAnimal, sesion: Sesion) -> AnimalRegistrado:
    """Registra un animal o un lote. El peso queda como el primer pesaje de su bitácora (VAC-83)."""
    _validar(a)
    if a.lote and a.peso_real_kg:
        raise HTTPException(400, "Un lote no lleva peso: son varios animales")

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
                """INSERT INTO animales (finca_id, usuario_id, qr, nombre, especie, arete, lote, cantidad, raza, sexo, nacimiento,
                                         ultimo_peso_real_kg)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING *""",
                (sesion.finca_id, sesion.usuario_id, str(uuid4()), a.nombre, a.especie, a.arete or None, a.lote or None,
                 a.cantidad, a.raza, a.sexo, a.nacimiento, a.peso_real_kg),
            )
        except UniqueViolation as error:  # dos registros del mismo arete a la vez
            raise HTTPException(409, "Ya existe un animal con ese arete.") from error
        animal = cur.fetchone()
        if a.peso_real_kg:
            cur.execute(
                """INSERT INTO novedades (usuario_id, animal_id, clave_idempotencia, nota, peso_real_kg)
                   VALUES (%s, %s, %s, 'Peso al registrar', %s)""",
                (sesion.usuario_id, animal["id"], str(uuid4()), a.peso_real_kg),
            )
        return animal


@router.patch("/{animal_id}", responses=errores(400, 401, 404, 409, 412, 422))
def editar_animal(animal_id: UUID, c: CorreccionAnimal, sesion: Sesion) -> AnimalRegistrado:
    """Corrige los datos del animal y guarda qué decía antes. Su QR no cambia (VAC-69)."""
    cambios = c.cambios()
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT * FROM animales WHERE id = %s AND finca_id = %s FOR UPDATE", (animal_id, sesion.finca_id)
        )
        actual = cur.fetchone()
        if not actual:
            raise HTTPException(404, "Animal no encontrado")
        exigir_vigente(CambiosPg(cur), actual, cambios, c.visto)
        _validar(Animal.model_construct(**(actual | cambios)))
        try:
            return corregir(CambiosPg(cur), "animales", actual, cambios, sesion)
        except UniqueViolation as error:
            raise HTTPException(409, f"Ya existe un animal con arete '{c.arete}' en la finca.") from error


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


@router.get("/{animal_id}/cambios", responses=errores(401, 404, 422))
def quien_cambio(animal_id: UUID, sesion: Sesion) -> list[Movimiento]:
    """Quién registró y quién corrigió los datos del animal, del más nuevo al más antiguo (VAC-33)."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT r.id, r.registro, r.fecha, u.nombre AS persona
               FROM (
                   SELECT id, usuario_id, creado_en AS fecha, 'Datos del animal' AS registro
                     FROM animales WHERE id = %(id)s AND finca_id = %(finca)s
                   UNION ALL
                   SELECT id, usuario_id, COALESCE(creado_en, fecha), 'Novedad: ' || nota
                     FROM novedades WHERE animal_id = %(id)s
                   UNION ALL
                   SELECT id, usuario_id, fecha, 'Aplicación: ' || producto
                     FROM aplicaciones WHERE animal_id = %(id)s
               ) r JOIN usuarios u ON u.id = r.usuario_id
               WHERE EXISTS (SELECT 1 FROM animales WHERE id = %(id)s AND finca_id = %(finca)s)""",
            {"id": str(animal_id), "finca": str(sesion.finca_id)},
        )
        registros = cur.fetchall()
        if not registros:
            raise HTTPException(404, "Animal no encontrado")
        nombres = {str(r["id"]): r["registro"] for r in registros}
        movimientos = [{"accion": "REGISTRO", **r} for r in registros]
        movimientos += [
            {"accion": "CORRECCION", "registro": nombres[str(c["entidad_id"])], **c["detalle"],
             "persona": c["persona"], "fecha": c["fecha"]}
            for c in CambiosPg(cur).de(list(nombres))
        ]
    return sorted(movimientos, key=lambda m: m["fecha"], reverse=True)


@router.get(
    "/{animal_id}/qr",
    response_class=Response,
    responses=errores(401, 404, 422)
    | {200: {"content": {"image/png": {"schema": {"type": "string", "format": "binary"}}}}},
)
def imagen_qr(animal_id: UUID, sesion: Sesion):
    """El QR para imprimir y pegar en el arete. Solo lleva el código al azar del animal (RN-04)."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("SELECT qr FROM animales WHERE id = %s AND finca_id = %s", (animal_id, sesion.finca_id))
        animal = cur.fetchone()
    if not animal:
        raise HTTPException(404, "Animal no encontrado")
    imagen = BytesIO()
    # Corrección «q»: se lee aunque el arete se ensucie o se raye hasta en una cuarta parte
    segno.make_qr(animal["qr"], error="q").save(imagen, kind="png", scale=20, border=4)
    return Response(imagen.getvalue(), media_type="image/png", headers={"Cache-Control": "no-store"})


@router_qr.get("/{codigo}", responses=errores(401, 404, 422))
def animal_por_qr(codigo: UUID, sesion: Sesion) -> AnimalRegistrado:
    """El animal del QR escaneado. Un código desconocido y uno de otra finca responden igual (CA-07)."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("SELECT * FROM animales WHERE qr = %s AND finca_id = %s", (str(codigo), sesion.finca_id))
        animal = cur.fetchone()
    if not animal:
        raise HTTPException(404, "Animal no encontrado")
    return animal

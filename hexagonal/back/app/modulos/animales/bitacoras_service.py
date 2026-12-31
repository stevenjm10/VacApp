from datetime import date, datetime
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.database.db import get_conn
from app.errores import errores
from app.modulos.animales.animales_service import Texto
from app.comun.adaptadores.postgres import ArchivosPg, CambiosPg
from app.comun.adaptadores.rutas import Correccion
from app.comun.nucleo.archivos_service import exigir_archivos
from app.comun.nucleo.cambios import corregir, exigir_vigente
from app.modulos.animales.tratamientos_service import FOTOS, TratamientoConAnimal
from app.comun.adaptadores.sesion import Sesion

router = APIRouter(tags=["bitacoras y reportes"])


class Bitacora(BaseModel):
    animal_id: UUID | None = None  # vacío = nota general de la finca
    dictado_id: UUID | None = None  # si la nota nace de un dictado de voz (VAC-16)
    fecha: date | None = None     # vacío = hoy
    nota: str
    peso_real_kg: float | None = Field(None, gt=0, le=99999, description="Peso real medido en kilogramos")
    alimentacion: str | None = Field(None, description="Qué comió y cuánto")
    fotos: list[UUID] = Field([], max_length=10)  # los id que devuelve POST /archivos
    motivo_sin_foto: str | None = None  # si no hay foto: por qué falta y queda pendiente (RN-05)
    clave_idempotencia: UUID = Field(default_factory=uuid4)  # la crea el teléfono: reintentar no duplica


class CorreccionNovedad(Correccion):
    """Solo se cambia lo que se envía; vacío borra el peso o la alimentación."""
    nota: Texto = Field(None)
    fecha: date = Field(None)
    peso_real_kg: float | None = Field(None, gt=0, le=99999, description="Peso real medido en kilogramos")
    alimentacion: Texto | None = None


class Novedad(BaseModel):
    id: UUID
    animal_id: UUID | None
    usuario_id: UUID  # quien la escribió
    dictado_id: UUID | None
    origen: Literal["MANUAL", "DICTADO_VOZ"]
    nota: str
    registrada_por: str  # quién lo registró (nombre de la persona de la finca)
    alimentacion: str | None
    peso_real_kg: float | None
    motivo_sin_foto: str | None
    foto_pendiente: bool  # True si no hay fotos y se guardó el motivo
    fotos: list[UUID]
    fecha: datetime
    confirmada_en: datetime | None
    clave_idempotencia: UUID
    estado_sync: str


class NovedadConAutor(Novedad):
    registrada_por: str


class Resumen(BaseModel):
    tratamientos: int
    animales_tratados: int
    bitacoras: int
    tareas: int


class TareaCumplida(BaseModel):
    id: UUID
    animal_id: UUID
    tipo: str
    descripcion: str | None
    completado: datetime


class Reporte(BaseModel):
    desde: date
    hasta: date
    resumen: Resumen
    tratamientos: list[TratamientoConAnimal]
    bitacoras: list[NovedadConAutor]
    tareas: list[TareaCumplida]


LEER = """SELECT n.*, u.nombre AS registrada_por,
            ARRAY(SELECT archivo_id FROM novedad_archivos WHERE novedad_id = n.id) AS fotos
          FROM novedades n JOIN usuarios u ON u.id = n.usuario_id
          WHERE u.finca_id = %s"""


def _poner_ultimo_peso(cur, animal_id: UUID):
    """El animal muestra su pesaje más reciente, aunque se anote uno atrasado."""
    cur.execute(
        """UPDATE animales SET ultimo_peso_real_kg = (
               SELECT peso_real_kg FROM novedades WHERE animal_id = %s AND peso_real_kg IS NOT NULL
               ORDER BY fecha DESC LIMIT 1)
           WHERE id = %s""",
        (animal_id, animal_id),
    )


@router.post("/bitacoras", responses=errores(400, 401, 404, 409, 422))
def escribir_bitacora(b: Bitacora, sesion: Sesion) -> Novedad:
    """Constancia diaria: texto, fecha, autor y fotos; sin foto se pide el motivo y queda pendiente (VAC-16)."""
    nota = b.nota.strip()
    if not nota:
        raise HTTPException(400, "Escribe qué pasó con el animal")
    fotos = list(dict.fromkeys(b.fotos))  # quita repetidos sin perder el orden
    motivo = (b.motivo_sin_foto or "").strip() or None
    if fotos and motivo:
        raise HTTPException(400, "Adjunta fotos o escribe el motivo de su falta, no ambos")
    if not fotos and not motivo:
        raise HTTPException(400, "Adjunta al menos una foto o escribe el motivo por el que falta")
    with get_conn() as conn, conn.cursor() as cur:
        if b.animal_id:
            from app.modulos.animales import exigir_animal
            exigir_animal(cur, b.animal_id, sesion)
        if b.dictado_id:
            if not b.animal_id:
                raise HTTPException(400, "Un dictado necesita el animal al que pertenece")
            from app.modulos.animales.dependencias import existe_dictado_en_finca

            if not existe_dictado_en_finca(cur, b.dictado_id, b.animal_id, sesion.finca_id):
                raise HTTPException(404, "Dictado no encontrado")
        exigir_archivos(ArchivosPg(cur), "FOTO", fotos, sesion)
        origen = "DICTADO_VOZ" if b.dictado_id else "MANUAL"
        alimentacion = (b.alimentacion or "").strip() or None
        cur.execute(
            """INSERT INTO novedades (usuario_id, animal_id, dictado_id, origen, fecha, nota, peso_real_kg,
                                      alimentacion, clave_idempotencia, motivo_sin_foto)
               VALUES (%s, %s, %s, %s, COALESCE(%s::date, now()), %s, %s, %s, %s, %s)
               ON CONFLICT (clave_idempotencia) DO UPDATE SET clave_idempotencia = EXCLUDED.clave_idempotencia
                   WHERE novedades.usuario_id = EXCLUDED.usuario_id
               RETURNING *""",
            (sesion.usuario_id, b.animal_id, b.dictado_id, origen, b.fecha, nota, b.peso_real_kg,
             alimentacion, b.clave_idempotencia, motivo),
        )
        novedad = cur.fetchone()
        if not novedad:
            raise HTTPException(409, "Esa clave de idempotencia ya se usó")
        cur.executemany(
            "INSERT INTO novedad_archivos (novedad_id, archivo_id) VALUES (%s, %s) ON CONFLICT DO NOTHING",
            [(novedad["id"], foto) for foto in fotos],
        )
        if b.animal_id and b.peso_real_kg:
            _poner_ultimo_peso(cur, b.animal_id)
        return novedad | {"fotos": fotos, "foto_pendiente": not fotos, "registrada_por": sesion.nombre}


@router.patch("/bitacoras/{novedad_id}", responses=errores(400, 401, 404, 412, 422))
def corregir_bitacora(novedad_id: UUID, c: CorreccionNovedad, sesion: Sesion) -> Novedad:
    """Corrige una novedad ya guardada, conserva qué decía antes y pone al día el peso del animal (VAC-69)."""
    cambios = c.cambios()
    if cambios.get("nota") == "":
        raise HTTPException(400, "Escribe qué pasó con el animal")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(LEER + " AND n.id = %s FOR UPDATE OF n", (sesion.finca_id, novedad_id))
        actual = cur.fetchone()
        if not actual:
            raise HTTPException(404, "Novedad no encontrada")
        if cambios.get("fecha") == actual["fecha"].date():
            del cambios["fecha"]  # el mismo día conserva la hora
        exigir_vigente(CambiosPg(cur), actual, cambios, c.visto)
        fila = corregir(CambiosPg(cur), "novedades", actual, cambios, sesion)
        if actual["animal_id"] and cambios.keys() & {"peso_real_kg", "fecha"}:
            _poner_ultimo_peso(cur, actual["animal_id"])
        return fila | {"foto_pendiente": bool(fila["motivo_sin_foto"]) and not fila["fotos"]}


@router.get("/bitacoras", responses=errores(401, 422))
def leer_bitacoras(
    sesion: Sesion, desde: date, hasta: date, animal_id: UUID | None = None
) -> list[NovedadConAutor]:
    with get_conn() as conn, conn.cursor() as cur:
        sql = LEER + " AND n.fecha::date BETWEEN %s AND %s"
        params = [sesion.finca_id, desde, hasta]
        if animal_id:
            sql += " AND n.animal_id = %s"
            params.append(animal_id)
        cur.execute(sql + " ORDER BY n.fecha", params)
        return [
            fila | {"foto_pendiente": bool(fila["motivo_sin_foto"]) and not fila["fotos"]}
            for fila in cur.fetchall()
        ]


@router.get("/reportes", responses=errores(400, 401, 422))
def reporte(sesion: Sesion, desde: date, hasta: date) -> Reporte:
    """Auditoría de un periodo: tratamientos aplicados, bitácoras escritas y tareas cumplidas (VAC-19)."""
    from app.modulos.animales.dependencias import tareas_cumplidas

    if hasta < desde:
        raise HTTPException(400, "'hasta' no puede ser anterior a 'desde'")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            f"""SELECT t.*, {FOTOS}, a.nombre, a.especie, a.arete, a.lote FROM aplicaciones t
               JOIN animales a ON a.id = t.animal_id
               WHERE a.finca_id = %s
                 AND t.fecha_inicio <= %s AND COALESCE(t.fecha_fin, t.fecha_inicio) >= %s
               ORDER BY t.fecha_inicio""",
            (sesion.finca_id, hasta, desde),
        )
        tratamientos = [
            fila | {"foto_pendiente": bool(fila["motivo_sin_foto"]) and not fila["fotos"]}
            for fila in cur.fetchall()
        ]
        bitacoras = leer_bitacoras(sesion, desde, hasta)
        tareas = tareas_cumplidas(cur, sesion.finca_id, desde, hasta)
    return {
        "desde": desde,
        "hasta": hasta,
        "resumen": {
            "tratamientos": len(tratamientos),
            "animales_tratados": len({t["animal_id"] for t in tratamientos}),
            "bitacoras": len(bitacoras),
            "tareas": len(tareas),
        },
        "tratamientos": tratamientos,
        "bitacoras": bitacoras,
        "tareas": tareas,
    }

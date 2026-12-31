from datetime import date, datetime
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.database.db import get_conn
from app.errores import errores
from app.modulos.animales.animales_service import AnimalRegistrado, Especie, Texto
from app.comun.adaptadores.postgres import ArchivosPg, CambiosPg
from app.comun.adaptadores.rutas import Correccion
from app.comun.nucleo.archivos_service import exigir_archivos
from app.comun.nucleo.cambios import corregir, exigir_vigente
from app.comun.adaptadores.sesion import Sesion

router = APIRouter(prefix="/tratamientos", tags=["tratamientos"])

Tipo = Literal["vacuna", "medicamento", "desparasitante", "vitamina"]
FOTOS = "ARRAY(SELECT archivo_id FROM aplicacion_archivos WHERE aplicacion_id = t.id) AS fotos"
Unidad = Literal["horas", "dias", "semanas", "meses"]


class Tratamiento(BaseModel):
    animal_id: UUID
    dictado_id: UUID | None = None
    tipo: Tipo
    producto: str
    dosis: str
    frecuencia_cantidad: int | None = Field(None, gt=0)  # "cada 8 horas" -> 8, "horas"
    frecuencia_unidad: Unidad | None = None
    fecha_inicio: date
    fecha_fin: date | None = None
    indicado_por: str | None = None
    notas: str | None = None
    fotos: list[UUID] = Field([], max_length=10)  # los id que devuelve POST /archivos
    motivo_sin_foto: str | None = None  # si no hay foto del envase: por qué falta y queda pendiente (RN-05)
    clave_idempotencia: UUID = Field(default_factory=uuid4)  # la crea el teléfono: reintentar no duplica


class CorreccionTratamiento(Correccion):
    """Solo se cambia lo que se envía; vacío borra el dato, salvo tipo, producto, dosis y fecha de inicio."""
    tipo: Tipo = Field(None)
    producto: Texto = Field(None)
    dosis: Texto = Field(None)
    frecuencia_cantidad: int | None = Field(None, gt=0)
    frecuencia_unidad: Unidad | None = None
    fecha_inicio: date = Field(None)
    fecha_fin: date | None = None
    indicado_por: Texto | None = None
    notas: Texto | None = None


class TratamientoRegistrado(Tratamiento):
    id: UUID
    usuario_id: UUID  # quien lo registró
    estado_sync: str
    foto_pendiente: bool  # True si no hay fotos y se guardó el motivo
    fecha: datetime  # cuándo se registró


class TratamientoConAnimal(TratamientoRegistrado):
    nombre: str | None
    especie: Especie
    arete: str | None
    lote: str | None


class AnimalDeFicha(AnimalRegistrado):
    finca: str
    direccion: str | None
    ciudad: str | None
    registrado_por: str


class Ficha(BaseModel):
    animal: AnimalDeFicha
    tratamientos: list[TratamientoRegistrado]


def _validar(t: Tratamiento):
    if not t.producto.strip() or not t.dosis.strip():
        raise HTTPException(400, "Escribe el producto y la dosis")
    if (t.frecuencia_cantidad is None) != (t.frecuencia_unidad is None):
        raise HTTPException(400, "La frecuencia necesita cantidad y unidad (ej. 8 horas)")
    if t.fecha_fin and t.fecha_fin < t.fecha_inicio:
        raise HTTPException(400, "La fecha de fin no puede ser anterior a la de inicio")


@router.post("", responses=errores(400, 401, 404, 409, 422))
def registrar_tratamiento(t: Tratamiento, sesion: Sesion) -> TratamientoRegistrado:
    """Aplicación manual o por dictado, con foto del envase o motivo y foto pendiente (VAC-17)."""
    _validar(t)
    fotos = list(dict.fromkeys(t.fotos))
    motivo = (t.motivo_sin_foto or "").strip() or None
    if fotos and motivo:
        raise HTTPException(400, "Adjunta fotos o escribe el motivo de su falta, no ambos")
    if not fotos and not motivo:
        raise HTTPException(400, "Adjunta al menos una foto o escribe el motivo por el que falta")
    with get_conn() as conn, conn.cursor() as cur:
        from app.modulos.animales import exigir_animal
        exigir_animal(cur, t.animal_id, sesion)
        exigir_archivos(ArchivosPg(cur), "FOTO", fotos, sesion)
        if t.dictado_id:
            from app.modulos.animales.dependencias import existe_dictado_de_animal

            if not existe_dictado_de_animal(cur, t.dictado_id, t.animal_id):
                raise HTTPException(404, "Dictado no encontrado")
        cur.execute(
            """INSERT INTO aplicaciones (animal_id, usuario_id, clave_idempotencia, dictado_id, tipo, producto, dosis,
                   frecuencia_cantidad, frecuencia_unidad, fecha_inicio, fecha_fin, indicado_por, notas, motivo_sin_foto)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
               ON CONFLICT (clave_idempotencia) DO UPDATE SET clave_idempotencia = EXCLUDED.clave_idempotencia
                   WHERE aplicaciones.usuario_id = EXCLUDED.usuario_id
               RETURNING *""",
            (t.animal_id, sesion.usuario_id, t.clave_idempotencia, t.dictado_id, t.tipo, t.producto, t.dosis, t.frecuencia_cantidad,
             t.frecuencia_unidad, t.fecha_inicio, t.fecha_fin, t.indicado_por, t.notas, motivo),
        )
        aplicacion = cur.fetchone()
        if not aplicacion:
            raise HTTPException(409, "Esa clave de idempotencia ya se usó")
        cur.executemany(
            "INSERT INTO aplicacion_archivos (aplicacion_id, archivo_id) VALUES (%s, %s) ON CONFLICT DO NOTHING",
            [(aplicacion["id"], foto) for foto in fotos],
        )
        return aplicacion | {"fotos": fotos, "foto_pendiente": not fotos}


@router.patch("/{tratamiento_id}", responses=errores(400, 401, 404, 412, 422))
def corregir_tratamiento(tratamiento_id: UUID, c: CorreccionTratamiento, sesion: Sesion) -> TratamientoRegistrado:
    """Corrige una aplicación ya guardada y conserva qué decía antes (VAC-69)."""
    cambios = c.cambios()
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            f"""SELECT t.*, {FOTOS} FROM aplicaciones t JOIN animales a ON a.id = t.animal_id
                WHERE t.id = %s AND a.finca_id = %s FOR UPDATE OF t""",
            (tratamiento_id, sesion.finca_id),
        )
        actual = cur.fetchone()
        if not actual:
            raise HTTPException(404, "Aplicación no encontrada")
        exigir_vigente(CambiosPg(cur), actual, cambios, c.visto)
        _validar(Tratamiento.model_construct(**(actual | cambios)))
        fila = corregir(CambiosPg(cur), "aplicaciones", actual, cambios, sesion)
        return fila | {"foto_pendiente": bool(fila["motivo_sin_foto"]) and not fila["fotos"]}


@router.get("/ficha/{animal_id}", responses=errores(401, 404, 422))
def ficha(animal_id: UUID, sesion: Sesion) -> Ficha:
    """El carné del animal: sus datos, los de la finca y todo lo que se le ha aplicado."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT a.*, f.nombre AS finca, f.direccion, f.ciudad, u.nombre AS registrado_por
               FROM animales a JOIN fincas f ON f.id = a.finca_id JOIN usuarios u ON u.id = a.usuario_id
               WHERE a.id = %s AND a.finca_id = %s""",
            (animal_id, sesion.finca_id),
        )
        animal = cur.fetchone()
        if not animal:
            raise HTTPException(404, "Animal no encontrado")
        cur.execute(
            f"SELECT t.*, {FOTOS} FROM aplicaciones t WHERE animal_id = %s ORDER BY fecha_inicio DESC, fecha DESC",
            (animal_id,),
        )
        tratamientos = [
            fila | {"foto_pendiente": bool(fila["motivo_sin_foto"]) and not fila["fotos"]}
            for fila in cur.fetchall()
        ]
        return {"animal": animal, "tratamientos": tratamientos}


@router.get("/activos", responses=errores(401))
def tratamientos_activos(sesion: Sesion) -> list[TratamientoConAnimal]:
    """Lo que hay que seguir aplicando hoy."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            f"""SELECT t.*, {FOTOS}, a.nombre, a.especie, a.arete, a.lote FROM aplicaciones t
               JOIN animales a ON a.id = t.animal_id
               WHERE a.finca_id = %s AND t.fecha_inicio <= CURRENT_DATE
                 AND (t.fecha_fin >= CURRENT_DATE OR (t.fecha_fin IS NULL AND t.frecuencia_cantidad IS NOT NULL))
               ORDER BY t.fecha_fin""",
            (sesion.finca_id,),
        )
        return [
            fila | {"foto_pendiente": bool(fila["motivo_sin_foto"]) and not fila["fotos"]}
            for fila in cur.fetchall()
        ]

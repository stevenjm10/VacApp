import hashlib
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Form, HTTPException, Response, UploadFile
from pydantic import BaseModel

from app.database import almacen
from app.database.db import get_conn
from app.errores import errores
from app.services.usuarios_service import Sesion

router = APIRouter(prefix="/archivos", tags=["fotos y audios"])

MAXIMO_MB = 8  # API Gateway no deja pasar más de 10
FORMATOS = {
    "jpg": ("FOTO", "image/jpeg"),
    "png": ("FOTO", "image/png"),
    "webp": ("FOTO", "image/webp"),
    "webm": ("AUDIO", "audio/webm"),
    "ogg": ("AUDIO", "audio/ogg"),
    "m4a": ("AUDIO", "audio/mp4"),
    "mp3": ("AUDIO", "audio/mpeg"),
    "wav": ("AUDIO", "audio/wav"),
}


class Archivo(BaseModel):
    id: UUID  # va en «fotos» de la bitácora o del tratamiento, o en «referencia_audio» del dictado
    tipo: Literal["FOTO", "AUDIO"]
    creado_en: datetime


def reconocer(datos: bytes) -> str | None:
    """El formato según el contenido: el nombre y el tipo que manda el teléfono se pueden falsear."""
    if datos.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if datos.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if datos.startswith(b"RIFF"):
        return {b"WEBP": "webp", b"WAVE": "wav"}.get(datos[8:12])
    if datos.startswith(b"\x1a\x45\xdf\xa3"):
        return "webm"
    if datos.startswith(b"OggS"):
        return "ogg"
    if datos[4:8] == b"ftyp" and datos[8:11] in (b"M4A", b"mp4", b"iso", b"das"):  # HEIC también es ftyp
        return "m4a"
    if datos.startswith((b"ID3", b"\xff\xfb", b"\xff\xf3", b"\xff\xf2")):
        return "mp3"
    return None


def exigir_archivos(cur, tipo: str, ids: list[UUID], sesion: Sesion):
    cur.execute(
        """SELECT count(*) AS total FROM archivos a JOIN usuarios u ON u.id = a.usuario_id
           WHERE a.id = ANY(%s::uuid[]) AND a.tipo = %s AND u.finca_id = %s""",
        (ids, tipo, sesion.finca_id),
    )
    if cur.fetchone()["total"] != len(set(ids)):
        raise HTTPException(404, "Foto no encontrada" if tipo == "FOTO" else "Audio no encontrado")


@router.post("", responses=errores(401, 409, 413, 415, 422))
def subir_archivo(archivo: UploadFile, clave_idempotencia: Annotated[UUID, Form()], sesion: Sesion) -> Archivo:
    """Primero se sube la foto o el audio; luego se envía su id con el registro al que pertenece."""
    datos = archivo.file.read(MAXIMO_MB * 1024 * 1024 + 1)
    if len(datos) > MAXIMO_MB * 1024 * 1024:
        raise HTTPException(413, f"El archivo pasa de {MAXIMO_MB} MB")
    formato = reconocer(datos)
    if not formato:
        raise HTTPException(415, "Solo se aceptan fotos (JPG, PNG, WebP) y audios (WebM, OGG, M4A, MP3, WAV)")
    ruta = f"{sesion.finca_id}/{uuid4()}.{formato}"
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """INSERT INTO archivos (usuario_id, tipo, url_almacenamiento, hash_integridad, clave_idempotencia)
               VALUES (%s, %s, %s, %s, %s) ON CONFLICT (clave_idempotencia) DO NOTHING RETURNING *""",
            (sesion.usuario_id, FORMATOS[formato][0], ruta, hashlib.sha256(datos).hexdigest(), clave_idempotencia),
        )
        guardado = cur.fetchone()
        if guardado:
            almacen.guardar(ruta, datos)  # si falla, la fila tampoco queda
            return guardado
        cur.execute(
            "SELECT * FROM archivos WHERE clave_idempotencia = %s AND usuario_id = %s",
            (clave_idempotencia, sesion.usuario_id),
        )
        guardado = cur.fetchone()
        if not guardado:
            raise HTTPException(409, "Esa clave de idempotencia ya se usó")
        return guardado


@router.get(
    "/{archivo_id}",
    response_class=Response,
    responses=errores(401, 404, 422)
    | {200: {"content": {"application/octet-stream": {"schema": {"type": "string", "format": "binary"}}}}},
)
def ver_archivo(archivo_id: UUID, sesion: Sesion):
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT a.url_almacenamiento FROM archivos a JOIN usuarios u ON u.id = a.usuario_id
               WHERE a.id = %s AND u.finca_id = %s""",
            (archivo_id, sesion.finca_id),
        )
        archivo = cur.fetchone()
    if not archivo:
        raise HTTPException(404, "Archivo no encontrado")
    ruta = archivo["url_almacenamiento"]
    return Response(
        almacen.leer(ruta),
        media_type=FORMATOS[ruta.rsplit(".", 1)[1]][1],
        headers={"Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff"},
    )

"""Fotos y audios que acompañan a los registros."""
import hashlib
from typing import Protocol
from uuid import UUID, uuid4

from app.comun.nucleo.auth_service import SesionFinca
from app.comun.nucleo.errores import ArchivoMuyGrande, Conflicto, FormatoNoAceptado, NoEncontrado, exigir
from app.comun.nucleo.puertos import Almacen, Archivos, Transaccion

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


def exigir_archivos(archivos: Archivos, tipo: str, ids: list[UUID], sesion: SesionFinca) -> None:
    """Todos deben existir, ser de ese tipo y de la finca de la sesión."""
    if archivos.cuantos(tipo, ids, sesion.finca_id) != len(set(ids)):
        raise NoEncontrado("Foto no encontrada" if tipo == "FOTO" else "Audio no encontrado")


class Repos(Protocol):
    archivos: Archivos


class ArchivosService:
    def __init__(self, transaccion: Transaccion[Repos], almacen: Almacen):
        self.transaccion = transaccion
        self.almacen = almacen

    def subir(self, datos: bytes, clave: UUID, sesion: SesionFinca) -> dict:
        if len(datos) > MAXIMO_MB * 1024 * 1024:
            raise ArchivoMuyGrande(f"El archivo pasa de {MAXIMO_MB} MB")
        formato = reconocer(datos)
        if not formato:
            raise FormatoNoAceptado("Solo se aceptan fotos (JPG, PNG, WebP) y audios (WebM, OGG, M4A, MP3, WAV)")
        ruta = f"{sesion.finca_id}/{uuid4()}.{formato}"
        with self.transaccion() as t:
            nuevo = t.archivos.guardar(
                sesion.usuario_id, FORMATOS[formato][0], ruta, hashlib.sha256(datos).hexdigest(), clave
            )
            if nuevo:
                self.almacen.guardar(ruta, datos)  # dentro de la transacción: si falla, la fila tampoco queda
                return nuevo
            anterior = t.archivos.guardado(clave, sesion.usuario_id)
            if not anterior:
                raise Conflicto("Esa clave de idempotencia ya se usó")
            return anterior

    def leer(self, archivo_id: UUID, sesion: SesionFinca) -> tuple[bytes, str]:
        """El contenido y su tipo."""
        with self.transaccion() as t:
            ruta = exigir(t.archivos.ruta(archivo_id, sesion.finca_id), "Archivo no encontrado")
        return self.almacen.leer(ruta), FORMATOS[ruta.rsplit(".", 1)[1]][1]

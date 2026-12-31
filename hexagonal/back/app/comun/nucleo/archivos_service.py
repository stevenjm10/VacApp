"""Fotos y audios que acompañan a los registros."""
from uuid import UUID

from app.comun.nucleo.auth_service import SesionFinca
from app.comun.nucleo.errores import NoEncontrado
from app.comun.nucleo.puertos import Archivos


def exigir_archivos(archivos: Archivos, tipo: str, ids: list[UUID], sesion: SesionFinca) -> None:
    """Todos deben existir, ser de ese tipo y de la finca de la sesión."""
    if archivos.cuantos(tipo, ids, sesion.finca_id) != len(set(ids)):
        raise NoEncontrado("Foto no encontrada" if tipo == "FOTO" else "Audio no encontrado")

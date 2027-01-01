"""La foto o el motivo por el que falta (RN-05), igual para la bitácora y los tratamientos."""
from uuid import UUID

from app.comun.nucleo.errores import DatosInvalidos


def foto_o_motivo(fotos: list[UUID], motivo: str | None) -> tuple[list[UUID], str | None]:
    fotos = list(dict.fromkeys(fotos))  # quita repetidos sin perder el orden
    motivo = (motivo or "").strip() or None
    if fotos and motivo:
        raise DatosInvalidos("Adjunta fotos o escribe el motivo de su falta, no ambos")
    if not fotos and not motivo:
        raise DatosInvalidos("Adjunta al menos una foto o escribe el motivo por el que falta")
    return fotos, motivo


def con_pendiente(fila: dict) -> dict:
    return fila | {"foto_pendiente": bool(fila["motivo_sin_foto"]) and not fila["fotos"]}

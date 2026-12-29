"""Dictado por voz y recordatorios. Interfaz pública del módulo."""
from uuid import UUID

from app.modulos.voz_recordatorios import dictados_service, recordatorios_service

dictados_router = dictados_service.router
recordatorios_router = recordatorios_service.router


def existe_dictado_en_finca(cur, dictado_id: UUID, animal_id: UUID, finca_id: UUID) -> bool:
    """Verifica si el dictado pertenece al animal y a la finca indicados."""
    cur.execute(
        """SELECT 1 FROM dictados d
           JOIN usuarios u ON u.id = d.usuario_id
           WHERE d.id = %s AND d.animal_id = %s AND u.finca_id = %s""",
        (dictado_id, animal_id, finca_id),
    )
    return cur.fetchone() is not None


def existe_dictado_de_animal(cur, dictado_id: UUID, animal_id: UUID) -> bool:
    """Verifica si existe un dictado asociado a ese animal."""
    cur.execute(
        "SELECT 1 FROM dictados WHERE id = %s AND animal_id = %s",
        (dictado_id, animal_id),
    )
    return cur.fetchone() is not None


__all__ = [
    "dictados_router",
    "existe_dictado_de_animal",
    "existe_dictado_en_finca",
    "recordatorios_router",
    "recordatorios_vencidos",
]

recordatorios_vencidos = recordatorios_service.recordatorios_vencidos
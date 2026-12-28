"""Dictado por voz y recordatorios. Interfaz pública del módulo."""
from app.modulos.voz_recordatorios import dictados_service, recordatorios_service

dictados_router = dictados_service.router
recordatorios_router = recordatorios_service.router
__all__ = ["dictados_router", "recordatorios_router"]

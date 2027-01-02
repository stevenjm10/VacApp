"""Análisis de fotos (RF-11 y RF-13): busca señales visibles, sin diagnosticar. Interfaz pública del módulo."""
from app.modulos.vision import analisis_service

router = analisis_service.router

__all__ = ["router"]

"""Animales, bitácora y tratamientos. Interfaz pública del módulo."""
from app.modulos.animales import animales_service, bitacoras_service, tratamientos_service
from app.modulos.animales.tratamientos_service import Tipo, Unidad

router = animales_service.router
router_qr = animales_service.router_qr
tratamientos_router = tratamientos_service.router
bitacoras_router = bitacoras_service.router
__all__ = ["Tipo", "Unidad", "bitacoras_router", "router", "router_qr", "tratamientos_router"]

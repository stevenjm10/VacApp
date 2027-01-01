"""Animales, bitácora y tratamientos. Interfaz pública del módulo."""
from app.comun.adaptadores.postgres import ArchivosPg, CambiosPg
from app.database.transaccion import transaccion
from app.modulos.animales.adaptadores import rutas
from app.modulos.animales.adaptadores.postgres import AnimalesPg, AplicacionesPg, NovedadesPg
from app.modulos.animales.nucleo.animales_service import AnimalesService
from app.modulos.animales.nucleo.bitacoras_service import BitacorasService
from app.modulos.animales.nucleo.tratamientos_service import Tipo, TratamientosService, Unidad


def crear_rutas(dictados, tareas):
    """Las de animales, tratamientos, bitácora y QR. `dictados` y `tareas` son adaptadores de otro módulo: los elige app/main.py."""
    repos = transaccion(
        animales=AnimalesPg, novedades=NovedadesPg, aplicaciones=AplicacionesPg, archivos=ArchivosPg,
        cambios=CambiosPg, dictados=dictados, tareas=tareas,
    )
    animales = AnimalesService(repos)
    return (
        rutas.crear_animales(animales), rutas.crear_tratamientos(TratamientosService(repos)),
        rutas.crear_bitacoras(BitacorasService(repos)), rutas.crear_qr(animales),
    )


__all__ = ["AnimalesPg", "Tipo", "Unidad", "crear_rutas"]

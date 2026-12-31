"""Análisis de fotos (RF-11 y RF-13): busca señales visibles, sin diagnosticar. Interfaz pública del módulo."""
from app.comun.adaptadores.postgres import ArchivosPg
from app.database import almacen
from app.database.transaccion import transaccion
from app.modulos.vision.adaptadores import modelos, rutas
from app.modulos.vision.adaptadores.postgres import AnalisisPg
from app.modulos.vision.nucleo.analisis_service import AnalisisService


def crear_rutas(animales):
    """`animales` es el adaptador que dice si un animal es de la finca; lo elige app/main.py."""
    repos = transaccion(analisis=AnalisisPg, animales=animales, archivos=ArchivosPg)
    return rutas.crear(AnalisisService(repos, modelos, almacen))


__all__ = ["crear_rutas"]

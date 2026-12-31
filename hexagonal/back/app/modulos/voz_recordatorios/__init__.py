"""Dictado por voz y recordatorios. Interfaz pública del módulo."""
from app.comun.adaptadores.postgres import ArchivosPg
from app.database.transaccion import transaccion
from app.modulos.voz_recordatorios.adaptadores import groq_interprete, groq_voz, rutas
from app.modulos.voz_recordatorios.adaptadores.postgres import AvisosPg, DictadosPg, RecordatoriosPg
from app.modulos.voz_recordatorios.nucleo.avisos_service import AvisosService
from app.modulos.voz_recordatorios.nucleo.dictados_service import DictadosService
from app.modulos.voz_recordatorios.nucleo.recordatorios_service import RecordatoriosService
from app.modulos.voz_recordatorios.nucleo.voz_service import VozService

crear_rutas_avisos = rutas.crear_avisos


def crear_rutas_dictados(animales):
    """`animales` es el adaptador que da los animales de la finca; lo elige app/main.py."""
    repos = transaccion(dictados=DictadosPg, animales=animales, archivos=ArchivosPg)
    return rutas.crear_dictados(DictadosService(repos, groq_interprete), VozService(groq_voz))


def crear_rutas_recordatorios(animales):
    return rutas.crear_recordatorios(RecordatoriosService(transaccion(recordatorios=RecordatoriosPg, animales=animales)))


def crear_avisos(animales, mensajero) -> AvisosService:
    """`mensajero` es quien entrega el aviso al teléfono."""
    return AvisosService(transaccion(recordatorios=RecordatoriosPg, avisos=AvisosPg, animales=animales), mensajero)


__all__ = ["DictadosPg", "RecordatoriosPg", "crear_avisos", "crear_rutas_avisos", "crear_rutas_dictados", "crear_rutas_recordatorios"]

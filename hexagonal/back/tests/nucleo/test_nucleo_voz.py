"""El dictado y los recordatorios sin PostgreSQL y sin Groq."""
from datetime import date
from types import SimpleNamespace
from uuid import uuid4

import pytest
from en_memoria import AnimalesEnMemoria, ArchivosEnMemoria, TransaccionEnMemoria, sesion

from app.comun.nucleo.errores import (
    ArchivoMuyGrande, Conflicto, DatosInvalidos, FormatoNoAceptado, NoEncontrado, ServicioExterno,
)
from app.modulos.voz_recordatorios.nucleo import voz_service
from app.modulos.voz_recordatorios.nucleo.dictados_service import DictadosService, NuevoDictado
from app.modulos.voz_recordatorios.nucleo.recordatorios_service import NuevoRecordatorio, RecordatoriosService

HOY = date(2026, 12, 24)  # jueves


class DictadosEnMemoria:
    def __init__(self):
        self.filas = {}

    def guardar(self, dictado, usuario_id):
        fila = self.filas.setdefault(dictado.clave_idempotencia, {"id": uuid4(), "usuario_id": usuario_id})
        return fila if fila["usuario_id"] == usuario_id else None


class RecordatoriosEnMemoria:
    def __init__(self):
        self.filas = {}

    def guardar(self, r, usuario_id):
        fila = self.filas.setdefault(r.id, vars(r) | {"usuario_id": usuario_id, "completado": False})
        return fila["usuario_id"] == usuario_id

    guardar_siguiente = guardar

    def de_animales(self, animal_ids):
        return [dict(f) for f in self.filas.values() if f["animal_id"] in animal_ids]

    def para_cambiar(self, recordatorio_id):
        fila = self.filas.get(recordatorio_id)
        return fila and dict(fila)

    def marcar(self, recordatorio_id, completado):
        self.filas[recordatorio_id]["completado"] = completado

    def esta_completado(self, recordatorio_id):
        return recordatorio_id in self.filas and self.filas[recordatorio_id]["completado"]

    def borrar(self, recordatorio_id):
        self.filas.pop(recordatorio_id, None)


@pytest.fixture
def finca():
    f = SimpleNamespace(ana=sesion(), animales=AnimalesEnMemoria(), archivos=ArchivosEnMemoria(),
                        dictados=DictadosEnMemoria(), recordatorios=RecordatoriosEnMemoria())
    f.lola = f.animales.agregar(f.ana.finca_id, nombre="Lola", arete="EC-1")
    f.transaccion = TransaccionEnMemoria(animales=f.animales, archivos=f.archivos, dictados=f.dictados,
                                         recordatorios=f.recordatorios)
    f.servicio = RecordatoriosService(f.transaccion)

    def dictar(novedades=(), pendientes=(), **datos):
        def extraer(texto, hoy):
            assert not f.transaccion.abierta, "La conexión debe soltarse mientras responde la IA"
            return list(novedades), list(pendientes)
        servicio = DictadosService(f.transaccion, SimpleNamespace(extraer=extraer))
        return servicio.interpretar("un dictado", HOY, datos.get("animal_id"), datos.get("sesion", f.ana))
    f.dictar = dictar

    def recordar(**cambio):
        nuevo = NuevoRecordatorio(**{"id": uuid4(), "animal_id": f.lola, "tipo": "VACUNA", "descripcion": "Vacunar",
                                     "vence": HOY} | cambio)
        f.servicio.crear(nuevo, f.ana)
        return nuevo.id
    f.recordar = recordar
    return f


def test_el_dictado_se_convierte_en_propuestas_con_animal_y_fecha(finca):
    vacuna = {"animal": "lola", "tipo": "vacuna", "producto": "Aftosa", "dosis": "2 ml", "nota": "x", "cuando": "hoy"}
    revisar = {"animal": "ec 1", "tipo": "OTRO", "descripcion": "Revisar", "dia_semana": "lunes",
               "cada_cantidad": 15, "cada_unidad": "dias"}
    hecho = finca.dictar([vacuna], [revisar])
    [novedad], [recordatorio] = hecho["novedades"], hecho["recordatorios"]
    assert (novedad["animal_id"], novedad["fecha"], novedad["producto"]) == (finca.lola, HOY, "Aftosa")
    assert (recordatorio["animal_id"], recordatorio["vence"], recordatorio["repetir_cantidad"]) == (
        finca.lola, date(2026, 12, 28), 15)
    assert finca.recordatorios.filas == {}  # solo se propone: la persona confirma


def test_desde_la_ficha_de_otra_finca_no_se_llama_a_la_ia(finca):
    with pytest.raises(NoEncontrado):
        finca.dictar(animal_id=finca.lola, sesion=sesion())


def test_guardar_un_dictado_no_duplica_y_exige_su_audio(finca):
    servicio = DictadosService(finca.transaccion, None)
    nuevo = NuevoDictado(finca.lola, finca.archivos.agregar(finca.ana.finca_id, "AUDIO"), "Está sana")
    primero, segundo = servicio.guardar(nuevo, finca.ana), servicio.guardar(nuevo, finca.ana)
    assert primero == segundo and primero["borrador"]["notas"] == "Está sana"
    with pytest.raises(NoEncontrado, match="Audio"):  # una foto no sirve de audio
        servicio.guardar(NuevoDictado(finca.lola, finca.archivos.agregar(finca.ana.finca_id), "x"), finca.ana)
    with pytest.raises(Conflicto):
        servicio.guardar(nuevo, sesion(finca_id=finca.ana.finca_id))


@pytest.mark.parametrize("audio, tipo, error", [
    (b"x", "text/plain", FormatoNoAceptado), (b"", "audio/webm", DatosInvalidos), (b"xxxx", "audio/webm", ArchivoMuyGrande),
])
def test_el_audio_se_revisa_antes_de_enviarlo(monkeypatch, audio, tipo, error):
    monkeypatch.setattr(voz_service, "MAXIMO", 3)
    with pytest.raises(error):
        voz_service.VozService(None).transcribir(audio, tipo)  # sin transcriptor: no debe llegar a usarse


def test_el_transcriptor_recibe_el_tipo_limpio_y_su_error_llega_a_la_persona():
    def transcribir(audio, tipo):
        if audio == b"falla":
            raise ServicioExterno("No se pudo convertir el audio.")
        return f" {tipo} "
    voz = voz_service.VozService(SimpleNamespace(transcribir=transcribir))
    assert voz.transcribir(b"x", "audio/webm;codecs=opus") == "audio/webm"
    with pytest.raises(ServicioExterno):
        voz.transcribir(b"falla", "audio/webm")


def test_completar_uno_repetitivo_crea_el_siguiente_y_deshacer_lo_quita(finca):
    ident = finca.recordar(repetir_cantidad=15, repetir_unidad="dias")
    for _ in range(2):  # repetir la petición no duplica
        assert finca.servicio.cambiar(ident, True, HOY, finca.ana)["animal"] == "Lola · EC-1"
    hecho, siguiente = finca.servicio.listar(finca.ana)
    assert (hecho["completado"], siguiente["completado"], siguiente["vence"]) == (True, False, date(2027, 1, 8))
    finca.servicio.cambiar(ident, False, HOY, finca.ana)
    assert [(r["id"], r["completado"]) for r in finca.servicio.listar(finca.ana)] == [(ident, False)]


def test_no_se_deshace_si_el_siguiente_ya_se_completo(finca):
    ident = finca.recordar(repetir_cantidad=1, repetir_unidad="meses")
    finca.servicio.cambiar(ident, True, HOY, finca.ana)
    finca.servicio.cambiar(finca.servicio.listar(finca.ana)[1]["id"], True, HOY, finca.ana)
    with pytest.raises(Conflicto):
        finca.servicio.cambiar(ident, False, HOY, finca.ana)
    assert finca.recordatorios.filas[ident]["completado"]  # se deshizo todo, también la marca


def test_un_recordatorio_mal_armado_o_de_otra_finca_no_se_guarda_ni_se_cambia(finca):
    with pytest.raises(DatosInvalidos):
        finca.recordar(repetir_cantidad=2)
    with pytest.raises(NoEncontrado):
        finca.recordar(animal_id=uuid4())
    ident = finca.recordar()
    with pytest.raises(NoEncontrado):
        finca.servicio.cambiar(ident, True, HOY, sesion())
    assert finca.servicio.listar(sesion()) == []

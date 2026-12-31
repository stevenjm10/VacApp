"""Animales, bitácora, tratamientos y reportes sin PostgreSQL."""
from datetime import UTC, date, datetime, timedelta
from types import SimpleNamespace
from uuid import uuid4

import pytest
from en_memoria import AHORA, AnimalesEnMemoria, ArchivosEnMemoria, CambiosEnMemoria, TransaccionEnMemoria, sesion

from app.comun.nucleo.errores import Conflicto, DatoCambiado, DatosInvalidos, NoEncontrado
from app.modulos.animales.nucleo.animales_service import AnimalesService, DatosDeAnimal
from app.modulos.animales.nucleo.bitacoras_service import BitacorasService, NuevaNovedad
from app.modulos.animales.nucleo.tratamientos_service import NuevaAplicacion, TratamientosService

HOY = AHORA.date()


class Animales(AnimalesEnMemoria):
    def existe_arete(self, arete, finca_id):
        return any((a["arete"] or "").upper() == arete.upper() for a in self.de_la_finca(finca_id))

    def guardar(self, animal, qr, usuario_id, finca_id):
        datos = vars(animal) | {"qr": qr, "ultimo_peso_real_kg": animal.peso_real_kg}
        return self.filas[self.agregar(finca_id, **datos)]

    def para_cambiar(self, animal_id, finca_id):
        return dict(self.filas[animal_id]) if self.especie(animal_id, finca_id) else None

    def qr(self, animal_id, finca_id):
        return self.filas[animal_id]["qr"] if self.especie(animal_id, finca_id) else None

    def registros(self, animal_id, finca_id):
        if not self.especie(animal_id, finca_id):
            return []
        return [{"id": animal_id, "registro": "Datos del animal", "persona": "Ana", "fecha": AHORA - timedelta(days=1)}]

    def poner_ultimo_peso(self, animal_id):
        pesajes = [n for n in self.novedades.filas.values() if n["animal_id"] == animal_id and n["peso_real_kg"]]
        ultimo = max(pesajes, key=lambda n: n["fecha"], default={"peso_real_kg": None})
        self.filas[animal_id]["ultimo_peso_real_kg"] = ultimo["peso_real_kg"]


class Registros:
    """Novedades o aplicaciones: se guardan por su clave para no repetirse."""

    def __init__(self):
        self.filas = {}

    def _guardar(self, nuevo, usuario_id, **datos):
        clave = nuevo.clave_idempotencia
        fila = self.filas.setdefault(clave, vars(nuevo) | {"id": clave, "usuario_id": usuario_id} | datos)
        return dict(fila) if fila["usuario_id"] == usuario_id else None

    def para_cambiar(self, registro_id, finca_id):
        fila = self.filas.get(registro_id)
        return dict(fila) if fila and self.animales.especie(fila["animal_id"], finca_id) else None


class Novedades(Registros):
    def guardar(self, novedad, origen, usuario_id):
        dia = novedad.fecha or HOY
        return self._guardar(novedad, usuario_id, origen=origen, fecha=datetime(dia.year, dia.month, dia.day, 7, tzinfo=UTC))

    def entre(self, finca_id, desde, hasta, animal_id):
        return [n for n in self.filas.values() if desde <= n["fecha"].date() <= hasta]


class Aplicaciones(Registros):
    def guardar(self, aplicacion, usuario_id):
        return self._guardar(aplicacion, usuario_id)

    def entre(self, finca_id, desde, hasta):
        return [a for a in self.filas.values() if desde <= a["fecha_inicio"] <= hasta]


@pytest.fixture
def finca():
    """Ana y Luis son de la misma finca; todo lo de afuera está en memoria."""
    f = SimpleNamespace(ana=sesion(), animales=Animales(), novedades=Novedades(), aplicaciones=Aplicaciones(),
                        archivos=ArchivosEnMemoria(), dictado=uuid4())
    f.luis = sesion("Luis", f.ana.finca_id)
    f.animales.novedades = f.novedades
    f.novedades.animales = f.aplicaciones.animales = f.animales
    f.cambios = CambiosEnMemoria(animales=f.animales, novedades=f.novedades, aplicaciones=f.aplicaciones)
    f.cambios.personas = {f.ana.usuario_id: "Ana", f.luis.usuario_id: "Luis"}
    dictados = SimpleNamespace(es_de_la_finca=lambda dictado, *_: dictado == f.dictado,
                               es_del_animal=lambda dictado, *_: dictado == f.dictado)
    tareas = SimpleNamespace(cumplidos=lambda finca_id, desde, hasta: [{"id": 1}])
    repos = TransaccionEnMemoria(animales=f.animales, novedades=f.novedades, aplicaciones=f.aplicaciones,
                                 archivos=f.archivos, cambios=f.cambios, dictados=dictados, tareas=tareas)
    f.de_animales, f.de_bitacoras, f.de_tratamientos = AnimalesService(repos), BitacorasService(repos), TratamientosService(repos)
    f.mora = f.de_animales.registrar(DatosDeAnimal("bovino", "Mora", arete="027"), f.ana)["id"]
    f.anotar = lambda **datos: f.de_bitacoras.escribir(
        NuevaNovedad(**{"nota": "Pesaje", "animal_id": f.mora, "motivo_sin_foto": "x"} | datos), f.ana)
    f.aplicar = lambda **datos: f.de_tratamientos.registrar(
        NuevaAplicacion(**{"animal_id": f.mora, "tipo": "vacuna", "producto": "Aftosa", "dosis": "2 ml",
                           "fecha_inicio": HOY, "motivo_sin_foto": "x"} | datos), f.ana)
    return f


@pytest.mark.parametrize("datos, aviso", [
    ({}, "arete del animal o el lote"),
    ({"arete": "1", "lote": "Sur"}, "no los dos juntos"),
    ({"lote": "Sur"}, "necesita su cantidad"),
    ({"arete": "1", "cantidad": 3}, "necesita su cantidad"),
    ({"arete": "1", "nacimiento": date(2100, 1, 1)}, "no puede ser futura"),
    ({"lote": "Sur", "cantidad": 3, "peso_real_kg": 400}, "no lleva peso"),
])
def test_un_animal_se_identifica_por_arete_o_por_lote(finca, datos, aviso):
    with pytest.raises(DatosInvalidos, match=aviso):
        finca.de_animales.registrar(DatosDeAnimal("bovino", **datos), finca.ana)


def test_el_arete_no_se_repite_en_la_finca_y_el_peso_inicial_va_a_la_bitacora(finca):
    with pytest.raises(Conflicto, match="027"):
        finca.de_animales.registrar(DatosDeAnimal("bovino", arete="027"), finca.luis)
    finca.de_animales.registrar(DatosDeAnimal("bovino", arete="027"), sesion())  # en otra finca sí se puede
    nueva = finca.de_animales.registrar(DatosDeAnimal("bovino", arete="028", peso_real_kg=300), finca.ana)
    [pesaje] = finca.novedades.filas.values()
    assert (pesaje["animal_id"], pesaje["nota"], pesaje["peso_real_kg"]) == (nueva["id"], "Peso al registrar", 300)


def test_editar_avisa_del_choque_antes_que_de_un_dato_que_no_cuadra(finca):
    finca.de_animales.editar(finca.mora, {"nombre": "Morita"}, {}, finca.luis)
    with pytest.raises(DatoCambiado, match="Luis cambió esto"):
        finca.de_animales.editar(finca.mora, {"nombre": "Lola", "arete": None}, {"nombre": "Mora"}, finca.ana)
    with pytest.raises(DatosInvalidos):
        finca.de_animales.editar(finca.mora, {"arete": None}, {}, finca.ana)
    with pytest.raises(NoEncontrado):
        finca.de_animales.editar(finca.mora, {"nombre": "X"}, {}, sesion())
    correccion, registro = finca.de_animales.movimientos(finca.mora, finca.ana)  # primero lo más nuevo
    assert (correccion["persona"], correccion["antes"], correccion["despues"]) == (
        "Luis", {"nombre": "Mora"}, {"nombre": "Morita"})
    assert (registro["accion"], registro["registro"]) == ("REGISTRO", "Datos del animal")


def test_el_qr_es_una_imagen_y_otra_finca_no_la_ve(finca):
    assert finca.de_animales.imagen_qr(finca.mora, finca.ana).startswith(b"\x89PNG")
    with pytest.raises(NoEncontrado):
        finca.de_animales.imagen_qr(finca.mora, sesion())


@pytest.mark.parametrize("registrar", ["anotar", "aplicar"])
def test_se_pide_la_foto_o_el_motivo_pero_no_ambos(finca, registrar):
    guardar, foto = getattr(finca, registrar), finca.archivos.agregar(finca.ana.finca_id)
    con_foto = guardar(fotos=[foto, foto], motivo_sin_foto=" ")
    assert (con_foto["fotos"], con_foto["foto_pendiente"]) == ([foto], False)
    assert guardar()["foto_pendiente"]
    for datos in ({"fotos": [foto]}, {"motivo_sin_foto": None}):
        with pytest.raises(DatosInvalidos):
            guardar(**datos)
    for datos in ({"fotos": [uuid4()], "motivo_sin_foto": None}, {"animal_id": uuid4()}, {"dictado_id": uuid4()}):
        with pytest.raises(NoEncontrado):
            guardar(**datos)


def test_una_novedad_dictada_dice_su_origen_y_reintentar_no_la_duplica(finca):
    clave = uuid4()
    primera, segunda = (finca.anotar(dictado_id=finca.dictado, clave_idempotencia=clave) for _ in range(2))
    assert primera == segunda and (primera["origen"], primera["registrada_por"]) == ("DICTADO_VOZ", "Ana")
    with pytest.raises(DatosInvalidos, match="necesita el animal"):
        finca.anotar(dictado_id=finca.dictado, animal_id=None)
    with pytest.raises(Conflicto):
        finca.de_bitacoras.escribir(NuevaNovedad("x", motivo_sin_foto="x", clave_idempotencia=clave), finca.luis)


def test_el_animal_muestra_su_pesaje_mas_reciente(finca):
    peso = lambda: finca.animales.filas[finca.mora]["ultimo_peso_real_kg"]  # noqa: E731
    nuevo = finca.anotar(peso_real_kg=450)
    viejo = finca.anotar(peso_real_kg=400, fecha=HOY - timedelta(days=30))
    assert peso() == 450  # anotar uno atrasado no lo cambia
    finca.de_bitacoras.corregir(nuevo["id"], {"peso_real_kg": 460, "fecha": HOY}, {}, finca.ana)
    assert peso() == 460
    assert finca.novedades.filas[nuevo["id"]]["fecha"].hour == 7  # el mismo día conserva la hora
    finca.de_bitacoras.corregir(nuevo["id"], {"peso_real_kg": None}, {}, finca.ana)
    assert peso() == viejo["peso_real_kg"]
    with pytest.raises(DatosInvalidos):
        finca.de_bitacoras.corregir(nuevo["id"], {"nota": ""}, {}, finca.ana)


@pytest.mark.parametrize("cambio", [
    {"producto": " "}, {"frecuencia_cantidad": 8}, {"fecha_fin": HOY - timedelta(days=1)},
])
def test_una_aplicacion_debe_cuadrar_al_crearla_y_al_corregirla(finca, cambio):
    with pytest.raises(DatosInvalidos):
        finca.aplicar(**cambio)
    vacuna = finca.aplicar()
    with pytest.raises(DatosInvalidos):
        finca.de_tratamientos.corregir(vacuna["id"], cambio, {}, finca.ana)
    corregida = finca.de_tratamientos.corregir(vacuna["id"], {"dosis": "5 ml"}, {"dosis": "2 ml"}, finca.luis)
    assert (corregida["dosis"], corregida["foto_pendiente"]) == ("5 ml", True)


def test_el_reporte_cuenta_lo_del_periodo(finca):
    for _ in range(2):
        finca.aplicar()
    finca.anotar()
    finca.anotar(fecha=HOY - timedelta(days=30))
    resumen = finca.de_bitacoras.reporte(HOY, HOY, finca.ana)["resumen"]
    assert resumen == {"tratamientos": 2, "animales_tratados": 1, "bitacoras": 1, "tareas": 1}
    with pytest.raises(DatosInvalidos):
        finca.de_bitacoras.reporte(HOY, HOY - timedelta(days=1), finca.ana)

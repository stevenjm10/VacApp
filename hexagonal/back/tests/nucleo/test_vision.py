"""El análisis de fotos sin PostgreSQL y sin los modelos de IA."""
from uuid import uuid4

import pytest
from en_memoria import AHORA, AlmacenEnMemoria, ArchivosEnMemoria, TransaccionEnMemoria, sesion

from app.comun.nucleo.errores import Conflicto, DatosInvalidos, FormatoNoAceptado, NoEncontrado, NoSirve, ServicioExterno
from app.modulos.vision.nucleo.analisis_service import AnalisisService, Pedido
from app.modulos.vision.nucleo.puertos import FotoIlegible

ENTERO = (0.1, 0.1, 0.9, 0.9)


class AnalisisEnMemoria:
    def __init__(self):
        self.filas = []

    def guardado(self, finca_id, clave):
        return next((f for f in self.filas if (f["finca_id"], f["clave"]) == (finca_id, clave)), None)

    def guardar(self, pedido, usuario_id, nivel, valor, modelo):
        if any(f["clave"] == pedido.clave_idempotencia for f in self.filas):
            return
        self.filas.append({
            "id": uuid4(), "finca_id": self.finca_de[usuario_id], "clave": pedido.clave_idempotencia, "nivel": nivel,
            "animal_id": pedido.animal_id, "nombre": pedido.nombre, "fotos": pedido.fotos, "senales": pedido.senales,
            "valor": valor, "modelo": modelo, "creado_en": AHORA,
        })

    def del_animal(self, finca_id, animal_id):
        return [f for f in self.filas if (f["finca_id"], f["animal_id"]) == (finca_id, animal_id)]

    def pasar_a_la_finca(self, finca_id, nombre, animal_id):
        for f in self.filas:
            if (f["finca_id"], f["animal_id"], f["nombre"]) == (finca_id, None, nombre):
                f["animal_id"] = animal_id


class AnimalesEnMemoria:
    def __init__(self, filas):
        self.filas = filas

    def especie(self, animal_id, finca_id):
        return self.filas.get((animal_id, finca_id))


class ModelosFijos:
    MODELO = "de prueba"
    transaccion = None

    def __init__(self):
        self.vistos, self.cajas = (0.1, 0.1), [ENTERO]

    def abrir(self, datos):
        if datos == b"rota":
            raise FotoIlegible
        return datos

    def animales(self, foto):
        return self.cajas

    def problemas(self, foto):
        assert not self.transaccion.abierta, "La conexión debe soltarse mientras se analiza"
        if isinstance(self.vistos, Exception):
            raise self.vistos
        return self.vistos


@pytest.fixture
def finca():
    """La finca de Ana con una vaca y una oveja, y todo lo de afuera en memoria."""
    class Finca:
        ana, vaca, oveja = sesion(), uuid4(), uuid4()
        analisis, archivos, almacen, modelos = AnalisisEnMemoria(), ArchivosEnMemoria(), AlmacenEnMemoria(), ModelosFijos()
    f = Finca()
    f.analisis.finca_de = {f.ana.usuario_id: f.ana.finca_id}
    animales = AnimalesEnMemoria({(f.vaca, f.ana.finca_id): "bovino", (f.oveja, f.ana.finca_id): "ovino"})
    f.modelos.transaccion = TransaccionEnMemoria(analisis=f.analisis, animales=animales, archivos=f.archivos)
    f.servicio = AnalisisService(f.modelos.transaccion, f.modelos, f.almacen)

    def foto(datos=b"foto"):
        foto_id = f.archivos.agregar(f.ana.finca_id)
        f.almacen.guardar(f.archivos.filas[foto_id]["ruta"], datos)
        return foto_id
    f.foto = foto
    return f


@pytest.mark.parametrize("vistos, senales, nivel", [
    ((0.1, 0.2), [], "SIN_SENALES"),
    ((0.9, 0.2), [], "REVISAR"),
    ((0.9, 0.8), [], "VETERINARIO"),
    ((0.1, 0.1), ["COJEA"], "REVISAR"),
    ((0.1, 0.1), ["NO_COME"], "VETERINARIO"),
    ((0.9, 0.8), ["COJEA"], "VETERINARIO"),  # lo que se nota nunca baja lo que dicen las fotos
])
def test_el_nivel_junta_las_fotos_con_lo_que_se_nota(finca, vistos, senales, nivel):
    finca.modelos.vistos = vistos
    hecho = finca.servicio.analizar(Pedido(finca.vaca, fotos=[finca.foto()], senales=senales), finca.ana)
    assert (hecho["nivel"], hecho["modelo"]) == (nivel, "de prueba")


def test_sin_fotos_no_se_usan_los_modelos(finca):
    finca.modelos.vistos = AssertionError("no debía analizarse")
    hecho = finca.servicio.analizar(Pedido(finca.vaca, senales=["COJEA"]), finca.ana)
    assert (hecho["nivel"], hecho["modelo"]) == ("REVISAR", None)


def test_si_la_ia_falla_se_guarda_lo_que_se_noto_y_si_no_se_noto_nada_se_avisa(finca):
    finca.modelos.vistos = RuntimeError("sin memoria")
    with pytest.raises(ServicioExterno):
        finca.servicio.analizar(Pedido(finca.vaca, fotos=[finca.foto()]), finca.ana)
    assert finca.analisis.filas == []
    hecho = finca.servicio.analizar(Pedido(finca.vaca, fotos=[finca.foto()], senales=["COJEA"]), finca.ana)
    assert "Las fotos no se pudieron analizar" in hecho["motivo"]


@pytest.mark.parametrize("cajas, aviso", [
    ([], "ningún bovino"), ([ENTERO, (0, 0.1, 0.7, 0.9)], "varios animales"), ([(0.0, 0.1, 0.9, 0.9)], "sale cortado"),
])
def test_una_foto_que_no_sirve_dice_como_repetirla(finca, cajas, aviso):
    finca.modelos.cajas = cajas
    with pytest.raises(NoSirve, match=aviso):
        finca.servicio.analizar(Pedido(finca.vaca, fotos=[finca.foto()]), finca.ana)


def test_rechaza_lo_que_no_se_puede_analizar(finca):
    casos = [
        (Pedido(finca.oveja, fotos=[finca.foto()]), NoSirve),  # los modelos solo conocen vacas
        (Pedido(finca.vaca, fotos=[finca.foto(b"rota")]), FormatoNoAceptado),
        (Pedido(finca.vaca, fotos=[uuid4()]), NoEncontrado),
        (Pedido(uuid4(), senales=["COJEA"]), NoEncontrado),
    ]
    for pedido, error in casos:
        with pytest.raises(error):
            finca.servicio.analizar(pedido, finca.ana)
    with pytest.raises(DatosInvalidos):
        finca.servicio.para_la_bitacora(finca.ana, AHORA.date(), AHORA.date().replace(day=1))


def test_reintentar_no_duplica_y_la_clave_de_otra_persona_choca(finca):
    pedido = Pedido(finca.vaca, senales=["COJEA"])
    assert finca.servicio.analizar(pedido, finca.ana) == finca.servicio.analizar(pedido, finca.ana)
    otra = sesion()
    finca.analisis.finca_de[otra.usuario_id] = otra.finca_id
    with pytest.raises(Conflicto):
        finca.servicio.analizar(Pedido(nombre="Toro", senales=["COJEA"], clave_idempotencia=pedido.clave_idempotencia), otra)


def test_al_comprar_un_animal_sus_analisis_pasan_a_su_ficha(finca):
    finca.servicio.analizar(Pedido(nombre="Toro de Pérez", senales=["COJEA"]), finca.ana)
    [pasado] = finca.servicio.pasar_a_la_finca(finca.ana, "Toro de Pérez", finca.vaca)
    assert pasado["animal_id"] == finca.vaca
    assert finca.servicio.historial(finca.ana, None) == []

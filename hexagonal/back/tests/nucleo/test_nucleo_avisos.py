"""Los avisos en el teléfono sin PostgreSQL y sin Web Push (VAC-24)."""
from datetime import date
from types import SimpleNamespace
from uuid import uuid4

import pytest
from en_memoria import AnimalesEnMemoria, TransaccionEnMemoria, sesion

from app.comun.nucleo.errores import DatosInvalidos, NoEncontrado, ServicioExterno, SinConfigurar
from app.modulos.voz_recordatorios.nucleo.avisos_service import AvisosService, Suscripcion

AYER = date(2026, 12, 29)
TELEFONO, TABLETA = "https://fcm.googleapis.com/fcm/send/telefono", "https://web.push.apple.com/tableta"


class AvisosEnMemoria:
    def __init__(self):
        self.telefonos, self.enviados = {}, set()

    def suscribir(self, usuario_id, suscripcion):
        self.telefonos[suscripcion["endpoint"]] = (usuario_id, suscripcion)

    def quitar(self, usuario_id, endpoint):
        if self.telefonos.get(endpoint, (None,))[0] == usuario_id:
            self.olvidar(endpoint)

    def olvidar(self, endpoint):
        self.telefonos.pop(endpoint, None)

    def suscripciones(self, usuario_id):
        return [s for de, s in self.telefonos.values() if de == usuario_id]

    def ya_avisado(self, *aviso):
        return aviso in self.enviados

    def anotar(self, *aviso):
        self.enviados.add(aviso)


class MensajeroEnMemoria:
    def __init__(self, transaccion):
        self.transaccion, self.llegaron, self.fallan, self.clave = transaccion, [], {}, "clave-vapid"

    def configurado(self):
        return self.clave is not None

    def clave_publica(self):
        return self.clave

    def enviar(self, suscripcion, mensaje):
        assert not self.transaccion.abierta, "La conexión debe soltarse mientras se envía"
        if suscripcion["endpoint"] in self.fallan:
            raise self.fallan[suscripcion["endpoint"]]
        self.llegaron.append((suscripcion["endpoint"], mensaje))


@pytest.fixture
def finca():
    f = SimpleNamespace(ana=sesion(), animales=AnimalesEnMemoria(), avisos=AvisosEnMemoria(), vencidos=[])
    f.transaccion = TransaccionEnMemoria(animales=f.animales, avisos=f.avisos,
                                         recordatorios=SimpleNamespace(vencidos=lambda: list(f.vencidos)))
    f.mensajero = MensajeroEnMemoria(f.transaccion)
    f.servicio = AvisosService(f.transaccion, f.mensajero)

    def vencer(de=None, **animal):
        de = de or f.ana
        f.vencidos.append({"id": uuid4(), "usuario_id": de.usuario_id, "finca_id": de.finca_id, "tipo": "VACUNA",
                           "descripcion": "Vacunar", "animal_id": f.animales.agregar(de.finca_id, **animal), "vence": AYER})
        return f.vencidos[-1]
    f.vencer = vencer
    f.suscribir = lambda endpoint=TELEFONO, de=None: f.servicio.suscribir(Suscripcion(endpoint, "p", "a"), de or f.ana)
    return f


def test_avisa_una_sola_vez_y_el_aviso_abre_el_recordatorio(finca):
    recordatorio = finca.vencer(nombre="Mora", arete="EC-1")
    finca.suscribir()
    assert (finca.servicio.enviar(), finca.servicio.enviar()) == (1, 0)
    assert finca.mensajero.llegaron == [(TELEFONO, {
        "titulo": "Recordatorio: Vacunar", "cuerpo": "Toca para verlo de Mora · EC-1.",
        "url": f"/recordatorios?ver={recordatorio['id']}", "tag": str(recordatorio["id"]),
    })]


def test_a_cada_persona_le_llega_solo_lo_suyo(finca):
    luis = sesion("Luis")
    finca.vencer(nombre="Mora")
    finca.vencer(de=luis)  # sin nombre, arete ni lote
    finca.suscribir()
    finca.suscribir(TABLETA, de=luis)
    assert finca.servicio.enviar() == 2
    assert [(a, m["cuerpo"]) for a, m in finca.mensajero.llegaron] == [
        (TELEFONO, "Toca para verlo de Mora."), (TABLETA, "Toca para verlo."),
    ]


def test_el_telefono_que_ya_no_recibe_se_olvida_y_el_otro_si_recibe(finca):
    finca.vencer()
    finca.suscribir()
    finca.suscribir(TABLETA)
    finca.mensajero.fallan[TELEFONO] = NoEncontrado("Ya no recibe avisos")
    assert finca.servicio.enviar() == 1
    assert [s["endpoint"] for s in finca.servicio.suscripciones_de(finca.ana.usuario_id)] == [TABLETA]


def test_si_falla_el_envio_se_intenta_de_nuevo_en_la_siguiente_vuelta(finca):
    finca.vencer()
    finca.suscribir()
    finca.mensajero.fallan[TELEFONO] = ServicioExterno("sin red")
    assert finca.servicio.enviar() == 0
    finca.mensajero.fallan.clear()
    assert finca.servicio.enviar() == 1


def test_sin_telefono_suscrito_no_se_da_por_avisado(finca):
    finca.vencer()
    assert finca.servicio.enviar() == 0
    finca.suscribir()
    assert finca.servicio.enviar() == 1


def test_sin_claves_no_se_envia_ni_se_ofrece_suscribirse(finca):
    finca.vencer()
    finca.suscribir()
    assert finca.servicio.clave_publica() == "clave-vapid"
    finca.mensajero.clave = None
    assert finca.servicio.enviar() == 0
    with pytest.raises(SinConfigurar):
        finca.servicio.clave_publica()


@pytest.mark.parametrize("ajena", ["http://fcm.googleapis.com/x", "https://localhost/x", r"https://atacante.com\.push.apple.com/x"])
def test_una_direccion_ajena_no_se_acepta_ni_se_llama_si_ya_estaba(finca, ajena):
    with pytest.raises(DatosInvalidos):
        finca.suscribir(ajena)
    finca.avisos.suscribir(finca.ana.usuario_id, {"endpoint": ajena, "p256dh": "p", "auth": "a"})
    finca.vencer()
    assert finca.servicio.enviar() == 0
    assert finca.mensajero.llegaron == [] and finca.avisos.telefonos == {}


def test_solo_su_persona_quita_la_suscripcion(finca):
    finca.suscribir()
    finca.servicio.quitar(TELEFONO, sesion("Luis"))
    assert len(finca.servicio.suscripciones_de(finca.ana.usuario_id)) == 1
    finca.servicio.quitar(TELEFONO, finca.ana)
    assert finca.servicio.suscripciones_de(finca.ana.usuario_id) == []

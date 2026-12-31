"""Cuentas, recuperación de la contraseña, archivos y correcciones sin PostgreSQL, sin correo y sin S3."""
import re
from types import SimpleNamespace
from uuid import uuid4

import pytest
from en_memoria import (
    AlmacenEnMemoria, AnimalesEnMemoria, ArchivosEnMemoria, CambiosEnMemoria, TransaccionEnMemoria, sesion,
)

from app.comun.nucleo import auth_service, recuperacion_service
from app.comun.nucleo.archivos_service import MAXIMO_MB, ArchivosService
from app.comun.nucleo.cambios import corregir, exigir_vigente
from app.comun.nucleo.cuentas_service import CuentasService
from app.comun.nucleo.errores import (
    ArchivoMuyGrande, Conflicto, DatoCambiado, DatosInvalidos, FormatoNoAceptado, LimiteAlcanzado, NoAutorizado,
    NoEncontrado, SinConfigurar,
)
from app.comun.nucleo.recuperacion_service import RecuperacionService

FOTO = b"\xff\xd8\xff\xe0 una foto"


class CuentasEnMemoria:
    def __init__(self):
        self.fincas, self.usuarios, self.cambios = {}, {}, []

    def _usuario(self, **datos):
        for u in self.usuarios.values():
            if all(u[k] == v for k, v in datos.items()):
                return u | {"finca_nombre": self.fincas[u["finca_id"]]["nombre"]}

    def get_finca_by_id(self, finca_id):
        return self.fincas.get(finca_id)

    def get_finca_by_nombre_normalizado(self, nombre):
        return next((f for f in self.fincas.values() if f["nombre_normalizado"] == nombre), None)

    def create_finca(self, **datos):
        finca_id = uuid4()
        self.fincas[finca_id] = datos | {"id": finca_id}
        return self.fincas[finca_id]

    def get_usuario_by_correo(self, correo):
        return self._usuario(correo=correo)

    def get_usuario_by_telefono(self, telefono):
        return self._usuario(telefono=telefono)

    def get_usuario_by_id(self, usuario_id):
        return self._usuario(id=usuario_id)

    def create_usuario(self, **datos):
        usuario_id = uuid4()
        self.usuarios[usuario_id] = datos | {"id": usuario_id}
        return self.usuarios[usuario_id]

    def registrar_cambio(self, **cambio):
        self.cambios.append(cambio)

    def apartar(self, usuario_id):
        pass

    def pidio_enlace_hace_poco(self, usuario_id):
        return any((c["entidad"], c["usuario_id"]) == ("recuperaciones", usuario_id) for c in self.cambios)

    def cambiar_clave(self, usuario_id, nueva, anterior):
        if self.usuarios[usuario_id]["clave_hash"] != anterior:
            return False
        self.usuarios[usuario_id]["clave_hash"] = nueva
        return True


@pytest.fixture
def cuentas(monkeypatch):
    monkeypatch.setattr(auth_service, "_INTENTOS", {})
    servicio = CuentasService(TransaccionEnMemoria(cuentas=CuentasEnMemoria()))
    servicio.crear(nombre="Ana", correo="ana@ejemplo.com", password="solo-prueba", finca_nombre="La Esperanza")
    return servicio


def test_se_entra_con_la_cuenta_y_el_token_abre_la_sesion(cuentas):
    token, sesion_de_ana = cuentas.entrar(" ANA@ejemplo.com ", "solo-prueba")
    assert cuentas.sesion(token) == sesion_de_ana
    assert (sesion_de_ana.nombre, sesion_de_ana.finca_nombre) == ("Ana", "La Esperanza")
    with pytest.raises(NoAutorizado):
        cuentas.sesion(token + "x")


def test_el_nombre_de_la_finca_no_basta_para_entrar_en_ella(cuentas):
    luis = {"nombre": "Luis", "correo": "luis@ejemplo.com", "password": "solo-prueba"}
    with pytest.raises(DatosInvalidos, match="Pide el codigo"):
        cuentas.crear(**luis, finca_nombre=" la  ESPERANZA ")
    [finca_id] = cuentas.transaccion.repos.cuentas.fincas
    assert cuentas.crear(**luis, codigo_finca=finca_id)[1].finca_id == finca_id
    with pytest.raises(DatosInvalidos, match="8 caracteres"):
        cuentas.crear(nombre="Eva", correo="eva@ejemplo.com", password="corta", finca_nombre="Otra")
    assert len(cuentas.transaccion.repos.cuentas.fincas) == 1  # tampoco quedó la finca de Eva


def test_tras_varias_claves_malas_hay_que_esperar(cuentas):
    for _ in range(auth_service.INTENTOS_MAXIMOS - 1):
        with pytest.raises(NoAutorizado):
            cuentas.entrar("ana@ejemplo.com", "equivocada")
    for clave in ("equivocada", "solo-prueba"):  # ni la buena sirve mientras dura la espera
        with pytest.raises(LimiteAlcanzado) as error:
            cuentas.entrar("ana@ejemplo.com", clave)
        assert error.value.segundos == auth_service.ESPERA_SEGUNDOS


@pytest.fixture
def recuperacion(cuentas):
    enviados = []

    def enviar(para, asunto, texto):
        assert not cuentas.transaccion.abierta, "El correo se envía con la conexión ya suelta"
        enviados.append(re.search(r"https://vacapp\.test/recuperar#(\S+)", texto)[1])
    correo = SimpleNamespace(configurado=lambda: True, direccion_web=lambda: "https://vacapp.test", enviar=enviar)
    servicio = RecuperacionService(cuentas.transaccion, correo)
    servicio.enviados = enviados
    return servicio


def test_el_enlace_cambia_la_clave_una_sola_vez(cuentas, recuperacion):
    for direccion in ("Ana@ejemplo.com", "ana@ejemplo.com", "nadie@ejemplo.com"):
        recuperacion.enviar_enlace(direccion)
    [token] = recuperacion.enviados  # uno solo: ni repetidos ni para quien no tiene cuenta
    with pytest.raises(DatosInvalidos, match="8 caracteres"):
        recuperacion.cambiar_clave(token, "corta")
    recuperacion.cambiar_clave(token, "otra-clave")
    assert cuentas.entrar("ana@ejemplo.com", "otra-clave")
    for malo in (token, "inventado", ""):
        with pytest.raises(DatosInvalidos, match=re.escape(recuperacion_service.ENLACE_MALO)):
            recuperacion.cambiar_clave(malo, "tercera-clave")


def test_un_fallo_del_correo_no_se_nota_pero_sin_configurar_si(recuperacion):
    def romper(*_):
        raise OSError("sin red")
    recuperacion.correo.enviar = romper
    recuperacion.enviar_enlace("ana@ejemplo.com")
    recuperacion.correo.configurado = lambda: False
    with pytest.raises(SinConfigurar):
        recuperacion.exigir_correo()


def test_subir_una_foto_no_duplica_y_otra_finca_no_la_ve():
    ana, clave = sesion(), uuid4()
    servicio = ArchivosService(TransaccionEnMemoria(archivos=ArchivosEnMemoria()), AlmacenEnMemoria())
    foto = servicio.subir(FOTO, clave, ana)
    assert servicio.subir(FOTO, clave, ana) == foto and len(servicio.almacen.datos) == 1
    assert servicio.leer(foto["id"], ana) == (FOTO, "image/jpeg")
    with pytest.raises(NoEncontrado):
        servicio.leer(foto["id"], sesion())
    with pytest.raises(Conflicto):
        servicio.subir(FOTO, clave, sesion())
    with pytest.raises(FormatoNoAceptado):
        servicio.subir(b"<svg onload=alert(1)>", uuid4(), ana)
    with pytest.raises(ArchivoMuyGrande):
        servicio.subir(FOTO + bytes(MAXIMO_MB * 1024 * 1024), uuid4(), ana)


def test_si_el_almacen_falla_tampoco_queda_la_fila():
    def lleno(ruta, datos):
        raise OSError("disco lleno")
    archivos = ArchivosEnMemoria()
    servicio = ArchivosService(TransaccionEnMemoria(archivos=archivos), SimpleNamespace(guardar=lleno))
    with pytest.raises(OSError):
        servicio.subir(FOTO, uuid4(), sesion())
    assert archivos.filas == {}


def test_una_correccion_guarda_lo_anterior_y_avisa_si_otra_persona_se_adelanto():
    ana, animales = sesion(), AnimalesEnMemoria()
    mora = animales.agregar(ana.finca_id, nombre="Mora", raza="Criolla")
    cambios = CambiosEnMemoria(animales=animales)
    cambios.personas[ana.usuario_id] = "Ana"
    visto = dict(animales.filas[mora])

    corregido = corregir(cambios, "animales", visto, {"nombre": "Morita", "raza": ""}, ana)
    assert (corregido["nombre"], corregido["raza"]) == ("Morita", None)  # vacío borra el dato
    assert cambios.filas[0]["detalle"] == {
        "antes": {"nombre": "Mora", "raza": "Criolla"}, "despues": {"nombre": "Morita", "raza": None},
    }
    corregir(cambios, "animales", corregido, {"nombre": "Morita"}, ana)
    assert len(cambios.filas) == 1  # reenviar lo mismo no cuenta como cambio

    with pytest.raises(DatoCambiado, match="Ana cambió esto"):
        exigir_vigente(cambios, corregido, {"nombre": "Lola"}, {"nombre": "Mora"})
    exigir_vigente(cambios, corregido, {"nombre": "Morita"}, {"nombre": "Mora"})  # quería lo mismo
    exigir_vigente(cambios, corregido, {"nombre": "Lola"}, {})  # una app vieja no manda lo que vio

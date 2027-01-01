"""VAC-72: recuperar la contraseña con un enlace por correo."""
import re
import uuid

import jwt
import pytest

from app.comun.adaptadores import correo
from app.comun.nucleo import recuperacion_service


@pytest.fixture
def buzon(monkeypatch):
    for clave, valor in {"SMTP_HOST": "x", "SMTP_USER": "x", "SMTP_PASSWORD": "x", "APP_URL": "https://vacapp.test/"}.items():
        monkeypatch.setenv(clave, valor)
    enviados = []
    monkeypatch.setattr(correo, "enviar", lambda para, asunto, texto: enviados.append((para, texto)))
    return enviados


def pedir(api, direccion):
    return api.post("/recuperaciones", json={"correo": direccion})


def cambiar(api, token, password="otra-clave"):
    return api.post("/recuperaciones/clave", json={"token": token, "password": password})


def entrar(api, direccion, password):
    return api.post("/sesiones", json={"identificador": direccion, "password": password}).status_code


def token_de(buzon):
    return re.search(r"https://vacapp\.test/recuperar#(\S+)", buzon[-1][1])[1]


def test_el_enlace_cambia_la_clave_y_sirve_una_sola_vez(api, cuenta, buzon):
    direccion = cuenta()[1]["correo"]
    assert pedir(api, f" {direccion.upper()} ").status_code == 200
    assert buzon[0][0] == direccion
    token = token_de(buzon)
    assert cambiar(api, token).status_code == 200
    assert (entrar(api, direccion, "solo-prueba"), entrar(api, direccion, "otra-clave")) == (401, 200)
    r = cambiar(api, token, "tercera-clave")
    assert (r.status_code, r.json()["mensaje"]) == (400, recuperacion_service.ENLACE_MALO)


def test_la_respuesta_es_la_misma_si_el_correo_no_existe(api, cuenta, buzon):
    si = pedir(api, cuenta()[1]["correo"])
    no = pedir(api, f"{uuid.uuid4().hex}@ejemplo.com")
    assert (si.status_code, si.json()) == (no.status_code, no.json())
    assert len(buzon) == 1


def test_no_se_puede_llenar_el_correo_de_alguien(api, cuenta, buzon):
    direccion = cuenta()[1]["correo"]
    respuestas = [pedir(api, direccion).json() for _ in range(3)]
    assert len(buzon) == 1 and respuestas[0] == respuestas[2]


def test_un_enlace_vencido_ajeno_o_inventado_no_sirve(api, cuenta, buzon, monkeypatch):
    cabeceras, sesion = cuenta()
    monkeypatch.setattr(recuperacion_service, "MINUTOS", -1)
    pedir(api, sesion["correo"])
    de_sesion = cabeceras["Authorization"].split()[1]
    sin_firma = jwt.encode({"exp": 9999999999}, None, algorithm="none", headers={"kid": sesion["usuario_id"]})
    otra_firma = jwt.encode({"exp": 9999999999}, "x" * 32, headers={"kid": sesion["usuario_id"]})
    nadie = jwt.encode({"exp": 9999999999}, "x" * 32, headers={"kid": str(uuid.uuid4())})
    for token in (token_de(buzon), de_sesion, sin_firma, otra_firma, nadie, "nada", ""):
        assert cambiar(api, token).status_code == 400
    assert entrar(api, sesion["correo"], "solo-prueba") == 200


def test_una_clave_corta_no_gasta_el_enlace(api, cuenta, buzon):
    direccion = cuenta()[1]["correo"]
    pedir(api, direccion)
    token = token_de(buzon)
    assert cambiar(api, token, "corta").status_code == 400
    assert cambiar(api, token).status_code == 200


def test_sin_configurar_lo_dice_y_un_fallo_al_enviar_no_se_nota(api, cuenta, buzon, monkeypatch):
    direccion = cuenta()[1]["correo"]

    def romper(*_):
        raise OSError("sin red")
    monkeypatch.setattr(correo, "enviar", romper)
    assert pedir(api, direccion).status_code == 200
    monkeypatch.delenv("SMTP_HOST")
    assert pedir(api, direccion).status_code == 503


def test_el_token_del_enlace_no_abre_una_sesion(api, cuenta, buzon):
    pedir(api, cuenta()[1]["correo"])
    assert api.get("/animales", headers={"Authorization": f"Bearer {token_de(buzon)}"}).status_code == 401

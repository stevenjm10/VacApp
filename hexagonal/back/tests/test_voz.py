import io
from urllib.error import URLError

import pytest

from app.modulos.voz_recordatorios.adaptadores import groq_cliente
from app.modulos.voz_recordatorios.nucleo import voz_service

AUDIO = {"Content-Type": "audio/webm;codecs=opus"}


@pytest.fixture
def clave(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "clave-de-prueba")


def enviar(api, cabeceras, audio=b"audio", tipo=AUDIO):
    return api.post("/dictados/transcribir", content=audio, headers=cabeceras | tipo)


def test_devuelve_el_texto_en_espanol(api, cuenta, clave, monkeypatch):
    peticiones = []

    def groq(peticion, timeout):
        peticiones.append(peticion)
        return io.BytesIO('{"text": " vacuné a la Lola "}'.encode())

    monkeypatch.setattr(groq_cliente, "urlopen", groq)
    assert enviar(api, cuenta()[0]).json() == {"texto": "vacuné a la Lola"}
    assert b'name="language"\r\n\r\nes' in peticiones[0].data


def test_sin_sesion_no_transcribe(api):
    assert enviar(api, {}).status_code == 401


def test_rechaza_lo_que_no_es_un_audio_valido(api, cuenta, clave, monkeypatch):
    cabeceras = cuenta()[0]
    assert enviar(api, cabeceras, tipo={"Content-Type": "text/plain"}).status_code == 415
    assert enviar(api, cabeceras, audio=b"").status_code == 400
    monkeypatch.setattr(voz_service, "MAXIMO", 3)
    assert enviar(api, cabeceras).status_code == 413


def test_sin_clave_lo_dice(api, cuenta, monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    assert enviar(api, cuenta()[0]).status_code == 503


def test_si_groq_falla_avisa(api, cuenta, clave, monkeypatch):
    def caido(peticion, timeout):
        raise URLError("sin red")

    monkeypatch.setattr(groq_cliente, "urlopen", caido)
    assert enviar(api, cuenta()[0]).status_code == 502

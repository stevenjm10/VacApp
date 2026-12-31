from email.message import Message
from urllib.error import HTTPError

import pytest

from app.modulos.voz_recordatorios.adaptadores import groq_cliente


def _groq_responde(monkeypatch, estado, espera=None):
    cabeceras = Message()
    if espera:
        cabeceras["Retry-After"] = espera

    def falla(*_, **__):
        raise HTTPError("url", estado, "x", cabeceras, None)

    monkeypatch.setenv("GROQ_API_KEY", "prueba")
    monkeypatch.setattr(groq_cliente, "urlopen", falla)


@pytest.mark.parametrize("espera, segundos, texto", [("7.2", "8", "8 segundos"), (None, "30", "30 segundos"), ("600", "600", "10 minutos")])
def test_al_llegar_al_limite_dice_cuanto_falta(api, cuenta, monkeypatch, espera, segundos, texto):
    ana, _ = cuenta()
    _groq_responde(monkeypatch, 429, espera)

    r = api.post("/dictados/interpretar", headers=ana, json={"texto": "Mora comio pasto"})

    assert r.status_code == 429, r.text
    assert r.headers["Retry-After"] == segundos
    assert r.json()["codigo"] == "DEMASIADOS_PEDIDOS"
    assert texto in r.json()["mensaje"]


def test_otro_fallo_de_groq_sigue_siendo_502(api, cuenta, monkeypatch):
    ana, _ = cuenta()
    _groq_responde(monkeypatch, 500)

    assert api.post("/dictados/interpretar", headers=ana, json={"texto": "Mora"}).status_code == 502

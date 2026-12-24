import io
import json
from datetime import date
from uuid import uuid4

import pytest

from app.services import fechas, groq_cliente

JUEVES = date(2026, 12, 24)


@pytest.mark.parametrize("dicho, esperado", [
    ({"dia_semana": "lunes"}, date(2026, 12, 28)),
    ({"dia_semana": "jueves"}, date(2026, 12, 31)),
    ({"en_cantidad": 1, "en_unidad": "dias"}, date(2026, 12, 25)),
    ({"cada_cantidad": 15, "cada_unidad": "dias"}, date(2027, 1, 8)),
    ({"en_cantidad": 2, "en_unidad": "meses"}, date(2027, 2, 24)),
    ({"fecha": "2027-03-01", "dia_semana": "lunes"}, date(2027, 3, 1)),
    ({"fecha": "no es una fecha"}, None),
    ({}, None),
])
def test_calculo_de_fechas(dicho, esperado):
    assert fechas.vencimiento(dicho, JUEVES) == esperado


def test_fin_de_mes():
    assert fechas.sumar(date(2027, 1, 31), 1, "meses") == date(2027, 2, 28)


def crear(api, cabeceras, animal_id, **cambio):
    datos = {"id": str(uuid4()), "animal_id": animal_id, "tipo": "VACUNA", "descripcion": "Vacunar", "vence": "2026-12-28"}
    return api.post("/recordatorios", headers=cabeceras, json=datos | cambio)


def vaca(api, cabeceras):
    return api.post("/animales", headers=cabeceras, json={"especie": "bovino", "arete": "EC-1", "nombre": "Lola"}).json()["id"]


def test_guardar_no_duplica_al_reintentar(api, cuenta):
    cabeceras = cuenta()[0]
    animal = vaca(api, cabeceras)
    repetir = {"id": str(uuid4()), "repetir_cantidad": 15, "repetir_unidad": "dias"}
    for _ in range(2):
        assert crear(api, cabeceras, animal, **repetir).json()["vence"] == "2026-12-28"
    assert crear(api, cabeceras, animal, repetir_cantidad=2).status_code == 400
    assert crear(api, cuenta()[0], animal).status_code == 404


def test_el_dictado_propone_el_recordatorio_sin_guardarlo(api, cuenta, monkeypatch):
    cabeceras = cuenta()[0]
    animal = vaca(api, cabeceras)
    contenido = {"novedades": [], "recordatorios": [{
        "animal": "Lola", "tipo": "VACUNA", "descripcion": "Vacunar", "fecha": None, "dia_semana": "lunes",
        "en_cantidad": None, "en_unidad": None, "cada_cantidad": 15, "cada_unidad": "dias",
    }]}
    cuerpo = json.dumps({"choices": [{"message": {"content": json.dumps(contenido)}}]}).encode()
    monkeypatch.setenv("GROQ_API_KEY", "clave-de-prueba")
    monkeypatch.setattr(groq_cliente, "urlopen", lambda peticion, timeout: io.BytesIO(cuerpo))

    r = api.post("/dictados/interpretar", headers=cabeceras, json={"texto": "x", "hoy": "2026-12-24"}).json()

    propuesto = r["recordatorios"][0]
    assert (propuesto["animal_id"], propuesto["vence"], propuesto["repetir_cantidad"]) == (animal, "2026-12-28", 15)

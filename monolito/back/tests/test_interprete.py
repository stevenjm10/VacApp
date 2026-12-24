import io
import json

import pytest

from app.services import groq_cliente, interprete_service


def responde(monkeypatch, contenido):
    cuerpo = json.dumps({"choices": [{"message": {"content": contenido}}]}).encode()
    monkeypatch.setenv("GROQ_API_KEY", "clave-de-prueba")
    monkeypatch.setattr(groq_cliente, "urlopen", lambda peticion, timeout: io.BytesIO(cuerpo))


def novedad(animal, tipo="vacuna"):
    return {"animal": animal, "tipo": tipo, "producto": "Aftosa", "dosis": "2 ml", "nota": "algo"}


def animal(api, cabeceras, **datos):
    return api.post("/animales", headers=cabeceras, json={"especie": "bovino"} | datos).json()["id"]


def interpretar(api, cabeceras):
    return api.post("/dictados/interpretar", headers=cabeceras, json={"texto": "un dictado"})


def test_una_propuesta_por_animal_y_pregunta_si_se_repite(api, cuenta, monkeypatch):
    cabeceras = cuenta()[0]
    lolas = [animal(api, cabeceras, arete=a, nombre="Lola") for a in ("EC-1", "EC-2")]
    luna = animal(api, cabeceras, arete="EC-3", nombre="Luna")
    responde(monkeypatch, json.dumps({"novedades": [novedad("lola"), novedad("ec 3", "novedad"), novedad("Nube")]}))

    repetida, unica, desconocida = interpretar(api, cabeceras).json()["novedades"]

    assert repetida["animal_id"] is None
    assert [c["id"] for c in repetida["candidatos"]] == lolas
    assert (unica["animal_id"], unica["tipo"]) == (luna, None)
    assert desconocida["animal_id"] is None and len(desconocida["candidatos"]) == 3


def test_no_guarda_nada_ni_ofrece_animales_de_otra_finca(api, cuenta, monkeypatch):
    animal(api, cuenta()[0], arete="EC-9", nombre="Lola")
    cabeceras = cuenta()[0]
    responde(monkeypatch, json.dumps({"novedades": [novedad("Lola")]}))
    assert interpretar(api, cabeceras).json()["novedades"][0]["candidatos"] == []
    hoy = {"desde": "2000-01-01", "hasta": "2100-01-01"}
    assert api.get("/reportes", headers=cabeceras, params=hoy).json()["resumen"]["tratamientos"] == 0


@pytest.mark.parametrize("contenido", ["no es json", "{}"])
def test_respuesta_rara_de_la_ia(api, cuenta, monkeypatch, contenido):
    responde(monkeypatch, contenido)
    assert interpretar(api, cuenta()[0]).status_code == 502


def test_sin_sesion_no_interpreta(api):
    assert interpretar(api, {}).status_code == 401


def test_nombres_sin_tildes_ni_signos():
    animales = [{"id": 1, "nombre": "Ángela", "arete": None, "lote": None}]
    assert interprete_service.candidatos("angela", animales)[0] == 1

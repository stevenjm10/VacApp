import io
import json
from datetime import date

import pytest

from app.modulos.voz_recordatorios.adaptadores import groq_cliente
from app.modulos.voz_recordatorios.nucleo import fechas, interprete_service


def responde(monkeypatch, contenido):
    cuerpo = json.dumps({"choices": [{"message": {"content": contenido}}]}).encode()
    monkeypatch.setenv("GROQ_API_KEY", "clave-de-prueba")
    monkeypatch.setattr(groq_cliente, "urlopen", lambda peticion, timeout: io.BytesIO(cuerpo))


def novedad(animal, tipo="vacuna"):
    return {"animal": animal, "tipo": tipo, "producto": "Aftosa", "dosis": "2 ml", "nota": "algo"}


def animal(api, cabeceras, **datos):
    return api.post("/animales", headers=cabeceras, json={"especie": "bovino"} | datos).json()["id"]


def interpretar(api, cabeceras, **datos):
    return api.post("/dictados/interpretar", headers=cabeceras, json={"texto": "un dictado", "hoy": "2026-12-27"} | datos)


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


def test_desde_la_ficha_lo_que_no_nombra_animal_es_de_ese(api, cuenta, monkeypatch):
    cabeceras = cuenta()[0]
    mora, otra, luna = [animal(api, cabeceras, arete=a, nombre=n) for a, n in (("1", "Mora D'Oro"), ("2", "Mora"), ("3", "Luna"))]
    responde(monkeypatch, json.dumps({"novedades": [novedad(""), novedad("Mora"), novedad("Luna")]}))
    assert [n["animal_id"] for n in interpretar(api, cabeceras, animal_id=otra).json()["novedades"]] == [otra, otra, luna]
    assert [n["animal_id"] for n in interpretar(api, cabeceras).json()["novedades"]] == [None, otra, luna]
    assert interpretar(api, cuenta()[0], animal_id=mora).status_code == 404  # otra finca


def test_parte_del_nombre_basta_si_es_unica():
    animales = [{"id": i, "nombre": n, "arete": None, "lote": None} for i, n in ((1, "Mora D'Oro"), (2, "Luna Nueva"), (3, "Luna Vieja"))]
    assert interprete_service.candidatos("mora", animales)[0] == 1
    assert interprete_service.candidatos("luna", animales) == (None, animales[1:])
    assert interprete_service.candidatos("", animales)[0] is None


def test_separa_el_peso_de_la_vacuna_y_calcula_fechas(api, cuenta, monkeypatch):
    cabeceras = cuenta()[0]
    mora = animal(api, cabeceras, arete="1", nombre="Mora")
    dicha = novedad("") | {
        "cuando": "antes", "hace_cantidad": 1, "hace_unidad": "semanas", "frecuencia_cantidad": 8, "frecuencia_unidad": "horas",
        "dura_cantidad": 5, "dura_unidad": "dias", "peso_cantidad": 1000, "peso_unidad": "libras", "alimentacion": "pasto y sal",
    }
    responde(monkeypatch, json.dumps({"novedades": [dicha]}))
    vacuna, pesaje = interpretar(api, cabeceras, animal_id=mora).json()["novedades"]
    assert (vacuna["tipo"], vacuna["fecha"], vacuna["fecha_fin"], vacuna["frecuencia_cantidad"]) == ("vacuna", "2026-12-20", "2026-12-24", 8)
    assert (vacuna["peso_real_kg"], vacuna["alimentacion"]) == (None, None)
    assert (pesaje["tipo"], pesaje["fecha"], pesaje["peso_real_kg"], pesaje["alimentacion"]) == (None, "2026-12-20", 453.6, "pasto y sal")
    assert pesaje["animal_id"] == mora


@pytest.mark.parametrize("dicho, dia", [
    ({}, "2026-12-27"),
    ({"cuando": "antes"}, None),
    ({"cuando": "antes", "dia_semana": "domingo"}, "2026-12-20"),  # el 27 es domingo: nunca hoy
    ({"cuando": "antes", "dia_semana": "viernes"}, "2026-12-25"),
    ({"cuando": "antes", "hace_cantidad": 1, "hace_unidad": "dias"}, "2026-12-26"),
    ({"cuando": "antes", "fecha": "2026-11-03"}, "2026-11-03"),
    ({"cuando": "antes", "fecha": "2027-11-03"}, None),  # futura: que la elija la persona
    ({"cuando": "antes", "fecha": "ayer"}, None),
])
def test_dia_en_que_paso(dicho, dia):
    assert fechas.ocurrio(dicho, date(2026, 12, 27)) == (dia and date.fromisoformat(dia))


def test_un_peso_imposible_no_se_propone():
    dicha = {"animal": "", "tipo": "novedad", "nota": "", "peso_cantidad": -3}
    assert interprete_service.aplicaciones_y_novedades([dicha], date(2026, 12, 27))[0]["peso_real_kg"] is None

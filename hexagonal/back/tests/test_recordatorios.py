import io
import json
from datetime import date
from uuid import uuid4

import pytest

from app.modulos.voz_recordatorios.adaptadores import groq_cliente
from app.modulos.voz_recordatorios.nucleo import fechas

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


def lista(api, cabeceras):
    return api.get("/recordatorios", headers=cabeceras).json()


def completar(api, cabeceras, ident, completado=True):
    datos = {"id": ident, "completado": completado, "hoy": "2026-12-24"}
    return api.patch("/recordatorios", headers=cabeceras, json=datos)


def test_completar_crea_el_siguiente_y_deshacer_lo_quita(api, cuenta):
    cabeceras = cuenta()[0]
    animal = vaca(api, cabeceras)
    ident = crear(api, cabeceras, animal, repetir_cantidad=15, repetir_unidad="dias").json()["id"]
    for _ in range(2):  # repetir la petición no duplica
        assert completar(api, cabeceras, ident).json()["animal"] == "Lola · EC-1"

    pendiente, hecho = lista(api, cabeceras)
    assert (pendiente["completado"], pendiente["vence"], hecho["id"]) == (False, "2027-01-08", ident)

    assert completar(api, cabeceras, ident, False).status_code == 200
    assert [(r["id"], r["completado"]) for r in lista(api, cabeceras)] == [(ident, False)]


def test_no_se_deshace_si_el_siguiente_ya_se_completo(api, cuenta):
    cabeceras = cuenta()[0]
    ident = crear(api, cabeceras, vaca(api, cabeceras), repetir_cantidad=1, repetir_unidad="meses").json()["id"]
    completar(api, cabeceras, ident)
    completar(api, cabeceras, lista(api, cabeceras)[0]["id"])
    assert completar(api, cabeceras, ident, False).status_code == 409


def test_otra_finca_no_ve_ni_cambia(api, cuenta):
    cabeceras = cuenta()[0]
    ident = crear(api, cabeceras, vaca(api, cabeceras)).json()["id"]
    otra = cuenta()[0]
    assert lista(api, otra) == []
    assert completar(api, otra, ident).status_code == 404

def test_cambiar_recordatorio_de_otra_finca_responde_igual_que_inexistente(api, cuenta):
    cabeceras = cuenta()[0]
    ident = crear(api, cabeceras, vaca(api, cabeceras)).json()["id"]
    otra = cuenta()[0]

    r_inexistente = completar(api, otra, str(uuid4()))
    r_otra_finca = completar(api, otra, ident)

    assert r_inexistente.status_code == 404
    assert r_otra_finca.status_code == 404
    assert r_otra_finca.json() == r_inexistente.json()


def test_el_reporte_incluye_las_tareas_cumplidas_de_la_finca(api, cuenta):
    cabeceras = cuenta()[0]
    animal = vaca(api, cabeceras)
    hecha = crear(api, cabeceras, animal).json()["id"]
    crear(api, cabeceras, animal)  # esta queda pendiente
    completar(api, cabeceras, hecha)
    periodo = {"desde": "2020-01-01", "hasta": "2100-01-01"}

    reporte = api.get("/reportes", headers=cabeceras, params=periodo).json()
    assert [t["id"] for t in reporte["tareas"]] == [hecha]
    assert reporte["resumen"]["tareas"] == 1
    assert api.get("/reportes", headers=cuenta()[0], params=periodo).json()["tareas"] == []
    antes = {"desde": "2020-01-01", "hasta": "2020-12-31"}
    assert api.get("/reportes", headers=cabeceras, params=antes).json()["tareas"] == []

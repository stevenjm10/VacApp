from datetime import date
from uuid import uuid4

import pytest

HOY = date.today().isoformat()
PERIODO = {"desde": "2020-01-01", "hasta": "2100-01-01"}


@pytest.fixture
def ana(cuenta):
    return cuenta()[0]


@pytest.fixture
def vaca(api, ana):
    return api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-001"}).json()["id"]


def test_health(api):
    assert api.get("/health").json() == {"estado": "ok"}


def test_registrar_un_animal_y_verlo_en_el_inventario(api, ana, vaca):
    inventario = api.get("/animales", headers=ana, params={"especie": "bovino"}).json()
    assert [(a["id"], a["arete"]) for a in inventario] == [(vaca, "EC-001")]


def test_un_animal_necesita_arete_o_lote(api, ana):
    assert api.post("/animales", headers=ana, json={"especie": "bovino"}).status_code == 400
    los_dos = {"especie": "bovino", "arete": "EC-002", "lote": "L1"}
    assert api.post("/animales", headers=ana, json=los_dos).status_code == 400


def test_el_arete_no_se_repite_en_la_finca(api, cuenta, ana, vaca):
    repetido = {"especie": "bovino", "arete": " ec-001 "}
    assert api.post("/animales", headers=ana, json=repetido).status_code == 409
    otra, _ = cuenta()
    assert api.post("/animales", headers=otra, json=repetido).status_code == 200


def test_del_dictado_a_la_ficha_y_al_reporte(api, subir, ana, vaca):
    audio = subir(ana).json()["id"]
    r = api.post("/dictados", headers=ana, json={"animal_id": vaca, "referencia_audio": audio, "texto": "5 ml"})
    borrador = r.json()["borrador"]
    assert borrador["notas"] == "5 ml"
    aplicacion = {"animal_id": vaca, "dictado_id": borrador["dictado_id"], "tipo": "vacuna", "producto": "Aftosa",
                  "dosis": "5 ml", "fecha_inicio": HOY, "fecha_fin": "2100-01-01", "motivo_sin_foto": "Sin cámara"}
    assert api.post("/tratamientos", headers=ana, json=aplicacion).status_code == 200
    assert api.post("/bitacoras", headers=ana, json={"animal_id": vaca, "nota": "Come bien",
                                                    "motivo_sin_foto": "Sin cámara"}).status_code == 200
    assert api.post("/bitacoras", headers=ana, json={"nota": "Llovió", "fecha": "2026-01-02",
                                                    "motivo_sin_foto": "Sin cámara"}).status_code == 200

    ficha = api.get(f"/tratamientos/ficha/{vaca}", headers=ana).json()
    assert ficha["animal"]["registrado_por"] == "Ana"
    assert [t["producto"] for t in ficha["tratamientos"]] == ["Aftosa"]
    assert len(api.get("/tratamientos/activos", headers=ana).json()) == 1
    resumen = api.get("/reportes", headers=ana, params=PERIODO).json()["resumen"]
    assert resumen == {"tratamientos": 1, "animales_tratados": 1, "bitacoras": 2, "tareas": 0}
    del_animal = api.get("/bitacoras", headers=ana, params=PERIODO | {"animal_id": vaca}).json()
    assert [n["nota"] for n in del_animal] == ["Come bien"]


@pytest.mark.parametrize("cambio", [{"frecuencia_cantidad": 8}, {"fecha_fin": "2000-01-01"}])
def test_tratamiento_con_datos_que_no_cuadran(api, ana, vaca, cambio):
    datos = {"animal_id": vaca, "tipo": "vacuna", "producto": "X", "dosis": "1", "fecha_inicio": HOY} | cambio
    assert api.post("/tratamientos", headers=ana, json=datos).status_code == 400


def test_reintentar_no_duplica_ni_muestra_lo_de_otra_persona(api, subir, cuenta, ana, vaca):
    otra, _ = cuenta()
    suya = api.post("/animales", headers=otra, json={"especie": "bovino", "lote": "L1", "cantidad": 5}).json()["id"]
    clave = {"clave_idempotencia": str(uuid4())}
    casos = {
        "/bitacoras": {"nota": "Una vez", "motivo_sin_foto": "Sin cámara"},
        "/dictados": {"referencia_audio": subir(ana).json()["id"], "texto": "x"},
        "/tratamientos": {"tipo": "vacuna", "producto": "X", "dosis": "1", "fecha_inicio": HOY,
                          "motivo_sin_foto": "Sin cámara"},
    }
    audio_de_otra = {"referencia_audio": subir(otra).json()["id"]}
    for ruta, datos in casos.items():
        primera, segunda = (api.post(ruta, headers=ana, json=datos | clave | {"animal_id": vaca}) for _ in range(2))
        assert primera.status_code == 200
        assert primera.json() == segunda.json()
        assert api.post(ruta, headers=otra, json=datos | audio_de_otra | clave | {"animal_id": suya}).status_code == 409


def test_otra_finca_no_ve_ni_escribe_en_mis_animales(api, cuenta, vaca):
    otra, _ = cuenta()
    assert api.get("/animales", headers=otra).json() == []
    assert api.get(f"/tratamientos/ficha/{vaca}", headers=otra).status_code == 404
    assert api.get("/bitacoras", headers=otra, params=PERIODO).json() == []
    assert api.get("/tratamientos/activos", headers=otra).json() == []
    for ruta, datos in {
        "/bitacoras": {"nota": "x", "motivo_sin_foto": "Sin cámara"},
        "/dictados": {"referencia_audio": str(uuid4()), "texto": "x"},
        "/tratamientos": {"tipo": "vacuna", "producto": "X", "dosis": "1", "fecha_inicio": HOY,
                          "motivo_sin_foto": "Sin cámara"},
    }.items():
        assert api.post(ruta, headers=otra, json=datos | {"animal_id": vaca}).status_code == 404


def test_no_se_puede_usar_un_dictado_de_otro_animal(api, ana, vaca):
    datos = {"animal_id": vaca, "dictado_id": str(uuid4()), "tipo": "vacuna", "producto": "X", "dosis": "1",
             "fecha_inicio": HOY, "motivo_sin_foto": "Sin cámara"}
    assert api.post("/tratamientos", headers=ana, json=datos).status_code == 404

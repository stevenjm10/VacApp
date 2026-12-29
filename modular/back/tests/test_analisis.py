"""VAC-74: analizar fotos con los dos modelos y guardar el resultado."""
import uuid
from io import BytesIO

import pytest
from PIL import Image

from app.modulos.vision import modelos


def foto(formato="JPEG", tamano=(640, 480)):
    salida = BytesIO()
    Image.new("RGB", tamano, (120, 90, 60)).save(salida, formato)
    return salida.getvalue()


@pytest.fixture
def finca(api, cuenta, subir):
    cabeceras = cuenta()[0]
    animal = api.post("/animales", headers=cabeceras, json={"especie": "bovino", "nombre": "Mora", "arete": "1"}).json()["id"]

    def analizar(fotos=1, **datos):
        ids = [subir(cabeceras, foto()).json()["id"] for _ in range(fotos)]
        return api.post("/analisis", headers=cabeceras, json={"animal_id": animal, "fotos": ids} | datos)
    return cabeceras, animal, analizar


def test_los_modelos_de_verdad_responden_y_se_guarda(api, finca):
    cabeceras, animal, analizar = finca
    r = analizar(2)
    assert r.status_code == 200, r.text
    hecho = r.json()
    assert hecho["nivel"] in ("SIN_SENALES", "REVISAR", "VETERINARIO") and hecho["motivo"]
    assert hecho["modelo"] == modelos.MODELO and len(hecho["fotos"]) == 2 and hecho["analizado_por"] == "Ana"
    assert api.get("/analisis", headers=cabeceras, params={"animal_id": animal}).json() == [hecho]


@pytest.mark.parametrize("vistos, nivel", [
    ([(0.1, 0.2)], "SIN_SENALES"),
    ([(0.9, 0.2)], "REVISAR"),
    ([(0.9, 0.8)], "VETERINARIO"),
    ([(0.9, 0.1), (0.1, 0.9)], "REVISAR"),  # cada modelo en una foto distinta no es un acuerdo
    ([(0.1, 0.1), (0.6, 0.7)], "VETERINARIO"),  # manda la peor foto
])
def test_el_nivel_sale_de_cuantos_modelos_ven_algo(finca, monkeypatch, vistos, nivel):
    pendientes = iter(vistos)
    monkeypatch.setattr(modelos, "problemas", lambda _: next(pendientes))
    assert finca[2](len(vistos)).json()["nivel"] == nivel


def test_sin_senales_aclara_que_no_es_estar_sano(finca, monkeypatch):
    monkeypatch.setattr(modelos, "problemas", lambda _: (0, 0))
    assert "no significa que el animal esté sano" in finca[2]().json()["motivo"]


def test_si_falla_lo_dice_no_guarda_y_deja_reintentar(api, finca, monkeypatch):
    cabeceras, animal, analizar = finca
    clave = str(uuid.uuid4())

    def romper(_):
        raise RuntimeError("sin memoria")
    monkeypatch.setattr(modelos, "problemas", romper)
    r = analizar(clave_idempotencia=clave)
    assert (r.status_code, r.json()["mensaje"]) == (502, "No se pudieron analizar las fotos. Inténtalo otra vez.")
    assert api.get("/analisis", headers=cabeceras, params={"animal_id": animal}).json() == []

    monkeypatch.setattr(modelos, "problemas", lambda _: (0, 0))
    primero = analizar(clave_idempotencia=clave).json()
    assert analizar(clave_idempotencia=clave).json()["id"] == primero["id"]  # reintentar no duplica


def test_una_foto_danada_pide_tomarla_otra_vez(api, finca, subir):
    cabeceras, animal, _ = finca
    mala = subir(cabeceras, b"\xff\xd8\xff esto no es una foto").json()["id"]
    r = api.post("/analisis", headers=cabeceras, json={"animal_id": animal, "fotos": [mala]})
    assert r.status_code == 415 and "foto 1" in r.json()["mensaje"]


def test_una_foto_enorme_no_llena_la_memoria():
    with pytest.raises(ValueError):
        modelos.abrir(foto("PNG", (8000, 7000)))


def test_solo_de_1_a_3_fotos_y_de_la_propia_finca(api, finca, cuenta):
    cabeceras, animal, analizar = finca
    assert analizar(0).status_code == 422
    assert analizar(4).status_code == 422
    ajena = cuenta()[0]
    fotos = analizar().json()["fotos"]
    assert api.post("/analisis", headers=ajena, json={"animal_id": animal, "fotos": fotos}).status_code == 404
    assert api.get("/analisis", headers=ajena, params={"animal_id": animal}).status_code == 404
    suyo = api.post("/animales", headers=ajena, json={"especie": "bovino", "nombre": "Luna", "arete": "2"}).json()["id"]
    assert api.post("/analisis", headers=ajena, json={"animal_id": suyo, "fotos": fotos}).status_code == 404


def test_un_animal_de_fuera_conserva_sus_analisis_al_comprarlo(api, finca, cuenta, monkeypatch):
    monkeypatch.setattr(modelos, "problemas", lambda _: (0, 0))
    cabeceras, animal, analizar = finca
    de_fuera = analizar(animal_id=None, nombre="  Toro de Pérez ").json()
    assert (de_fuera["animal_id"], de_fuera["nombre"]) == (None, "Toro de Pérez")
    assert len(api.get("/animales", headers=cabeceras).json()) == 1  # no entra al inventario
    assert api.get("/analisis", headers=cabeceras).json() == [de_fuera]
    ajena = cuenta()[0]
    assert api.get("/analisis", headers=ajena).json() == []

    otro = api.post("/animales", headers=ajena, json={"especie": "bovino", "arete": "9"}).json()["id"]
    assert api.post("/analisis/compras", headers=ajena, json={"nombre": "Toro de Pérez", "animal_id": otro}).json() == []
    compra = {"nombre": "Toro de Pérez", "animal_id": animal}
    for _ in range(2):  # repetirlo no cambia nada
        assert [a["id"] for a in api.post("/analisis/compras", headers=cabeceras, json=compra).json()] == [de_fuera["id"]]
    assert api.get("/analisis", headers=cabeceras).json() == []
    assert api.get("/analisis", headers=cabeceras, params={"animal_id": animal}).json()[0]["id"] == de_fuera["id"]


def test_pide_el_animal_o_un_nombre_pero_no_ambos(finca):
    analizar = finca[2]
    assert analizar(nombre="Toro").status_code == 422
    assert analizar(animal_id=None).status_code == 422
    assert analizar(animal_id=None, nombre="  ").status_code == 422

from uuid import uuid4

import pytest
import segno

from app.modulos.animales.nucleo import animales_service


@pytest.fixture
def codigos(monkeypatch):
    """Lo que se escribe dentro de cada QR que genera la API."""
    escritos = []
    original = segno.make_qr
    monkeypatch.setattr(animales_service.segno, "make_qr", lambda texto, **o: escritos.append(texto) or original(texto, **o))
    return escritos


def registrar(api, persona, **datos):
    return api.post("/animales", headers=persona, json={"especie": "bovino"} | datos).json()


def test_cada_animal_tiene_su_qr_y_solo_lleva_el_codigo(api, cuenta, codigos):
    ana, _ = cuenta()
    animales = [registrar(api, ana, arete=arete, nombre="Luna") for arete in ("031", "058")]
    imagenes = []
    for animal in animales:
        r = api.get(f"/animales/{animal['id']}/qr", headers=ana)
        assert (r.status_code, r.headers["content-type"]) == (200, "image/png")
        assert r.content.startswith(b"\x89PNG\r\n\x1a\n")
        imagenes.append(r.content)
        assert r.headers["cache-control"] == "no-store"  # otra cuenta en el mismo teléfono no lo hereda
    assert imagenes[0] != imagenes[1]
    assert codigos == [animal["qr"] for animal in animales]  # ni nombre, ni arete, ni finca


def test_el_qr_no_cambia_al_volver_a_pedirlo(api, cuenta):
    ana, _ = cuenta()
    ruta = f"/animales/{registrar(api, ana, arete='1')['id']}/qr"
    primera, segunda = (api.get(ruta, headers=ana) for _ in range(2))
    assert primera.status_code == segunda.status_code == 200  # dos errores iguales no cuentan
    assert segunda.content == primera.content


def test_sin_sesion_o_desde_otra_finca_no_se_ve(api, cuenta):
    ana, _ = cuenta()
    otra, _ = cuenta()
    ruta = f"/animales/{registrar(api, ana, arete='1')['id']}/qr"
    assert api.get(ruta).status_code == 401
    ajeno, inexistente = api.get(ruta, headers=otra), api.get(f"/animales/{uuid4()}/qr", headers=otra)
    assert ajeno.status_code == inexistente.status_code == 404
    assert ajeno.json() == inexistente.json()  # la respuesta no revela que existe
    assert api.get("/animales/no-es-un-id/qr", headers=ana).status_code == 422


def test_escanear_encuentra_al_animal_correcto_aunque_se_llamen_igual(api, cuenta):
    ana, _ = cuenta()
    for animal in [registrar(api, ana, arete=arete, nombre="Luna") for arete in ("031", "058")]:
        r = api.get(f"/qr/{animal['qr']}", headers=ana)
        assert (r.status_code, r.json()) == (200, animal)


def test_un_codigo_desconocido_y_uno_de_otra_finca_responden_igual(api, cuenta):
    ana, _ = cuenta()
    otra, _ = cuenta()
    animal = registrar(api, ana, arete="1", nombre="Mora")
    ajeno, desconocido = api.get(f"/qr/{animal['qr']}", headers=otra), api.get(f"/qr/{uuid4()}", headers=otra)
    assert ajeno.status_code == desconocido.status_code == 404
    assert ajeno.json() == desconocido.json()
    assert api.get(f"/qr/{animal['id']}", headers=ana).status_code == 404  # el id no sirve como código
    assert api.get("/qr/otra-cosa", headers=ana).status_code == 422


def test_sin_sesion_el_codigo_no_muestra_nada(api, cuenta):
    ana, _ = cuenta()
    r = api.get(f"/qr/{registrar(api, ana, arete='1', nombre='Mora')['qr']}")
    assert r.status_code == 401
    assert "Mora" not in r.text

from datetime import date
from uuid import uuid4

import pytest

from app.database import almacen
from app.comun.nucleo.archivos_service import MAXIMO_MB, reconocer

FOTO = b"\xff\xd8\xff\xe0 una foto"


def test_la_foto_queda_unida_a_su_registro(api, subir, cuenta):
    ana, _ = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "1"}).json()["id"]
    foto = subir(ana, FOTO).json()
    assert foto["tipo"] == "FOTO"
    fotos = {"animal_id": vaca, "fotos": [foto["id"]]}
    assert api.post("/bitacoras", headers=ana, json=fotos | {"nota": "Herida"}).json()["fotos"] == [foto["id"]]
    vacuna = fotos | {"tipo": "vacuna", "producto": "X", "dosis": "1", "fecha_inicio": date.today().isoformat()}
    assert api.post("/tratamientos", headers=ana, json=vacuna).status_code == 200

    reporte = api.get("/reportes", headers=ana, params={"desde": "2020-01-01", "hasta": "2100-01-01"}).json()
    ficha = api.get(f"/tratamientos/ficha/{vaca}", headers=ana).json()
    for registros in (reporte["bitacoras"], reporte["tratamientos"], ficha["tratamientos"]):
        assert [r["fotos"] for r in registros] == [[foto["id"]]]
    vista = api.get(f"/archivos/{foto['id']}", headers=ana)
    assert (vista.content, vista.headers["content-type"]) == (FOTO, "image/jpeg")


def test_otra_finca_no_ve_ni_usa_mi_foto(api, subir, cuenta):
    foto = subir(cuenta()[0], FOTO).json()["id"]
    otra, _ = cuenta()
    assert api.get(f"/archivos/{foto}", headers=otra).status_code == 404
    assert api.post("/bitacoras", headers=otra, json={"nota": "x", "fotos": [foto]}).status_code == 404


def test_un_audio_no_sirve_como_foto(api, subir, cuenta):
    ana, _ = cuenta()
    audio = subir(ana).json()["id"]
    assert api.post("/bitacoras", headers=ana, json={"nota": "x", "fotos": [audio]}).status_code == 404


def test_tipo_y_tamano(subir, cuenta):
    ana, _ = cuenta()
    assert subir(ana, b"<svg onload=alert(1)>").status_code == 415
    assert subir(ana, FOTO + bytes(MAXIMO_MB * 1024 * 1024)).status_code == 413


def test_reintentar_la_subida_no_duplica(subir, cuenta):
    ana, _ = cuenta()
    clave = str(uuid4())
    primera, segunda = (subir(ana, FOTO, clave).json() for _ in range(2))
    assert primera == segunda
    assert subir(cuenta()[0], FOTO, clave).status_code == 409


def test_si_no_se_guarda_se_puede_reintentar(subir, cuenta, monkeypatch):
    ana, _ = cuenta()
    clave = str(uuid4())
    with monkeypatch.context() as m:
        m.setattr(almacen, "guardar", lambda *_: (_ for _ in ()).throw(OSError("sin espacio")))
        with pytest.raises(OSError):
            subir(ana, FOTO, clave)
    assert subir(ana, FOTO, clave).status_code == 200


@pytest.mark.parametrize(("datos", "formato"), [
    (b"\x89PNG\r\n\x1a\n", "png"), (b"RIFF1234WEBP", "webp"), (b"RIFF1234WAVE", "wav"),
    (b"\x1a\x45\xdf\xa3", "webm"), (b"\0\0\0\x18ftypM4A ", "m4a"), (b"ID3", "mp3"),
    (b"\0\0\0\x18ftypheic", None), (b"", None),
])
def test_reconocer_por_el_contenido(datos, formato):
    assert reconocer(datos) == formato

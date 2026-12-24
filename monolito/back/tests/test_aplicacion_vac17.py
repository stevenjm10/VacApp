"""VAC-17: aplicación manual o por dictado, con foto del envase o motivo y foto pendiente."""
from datetime import date
from uuid import uuid4

FOTO = b"\xff\xd8\xff\xe0 una foto"
HOY = date.today().isoformat()
PERIODO = {"desde": "2020-01-01", "hasta": "2100-01-01"}


def base(vaca):
    return {"animal_id": vaca, "tipo": "vacuna", "producto": "Aftosa", "dosis": "5 ml", "fecha_inicio": HOY}


def test_aplicacion_guarda_foto_y_autor(api, subir, cuenta):
    ana, sesion = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-17"}).json()["id"]
    envase = subir(ana, FOTO).json()["id"]
    r = api.post("/tratamientos", headers=ana, json=base(vaca) | {"fotos": [envase, envase]})
    assert r.status_code == 200, r.text
    aplicacion = r.json()
    assert aplicacion["usuario_id"] == sesion["usuario_id"]
    assert aplicacion["fotos"] == [envase]
    assert aplicacion["motivo_sin_foto"] is None
    assert aplicacion["foto_pendiente"] is False

    ficha = api.get(f"/tratamientos/ficha/{vaca}", headers=ana).json()
    assert ficha["tratamientos"][0]["foto_pendiente"] is False
    assert ficha["tratamientos"][0]["fotos"] == [envase]


def test_aplicacion_sin_foto_pide_motivo_y_queda_pendiente(api, subir, cuenta):
    ana, _ = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-17"}).json()["id"]
    envase = subir(ana, FOTO).json()["id"]

    assert api.post("/tratamientos", headers=ana, json=base(vaca)).status_code == 400
    assert api.post("/tratamientos", headers=ana,
                    json=base(vaca) | {"motivo_sin_foto": "  "}).status_code == 400
    assert api.post("/tratamientos", headers=ana,
                    json=base(vaca) | {"fotos": [envase], "motivo_sin_foto": "Sin cámara"}).status_code == 400

    r = api.post("/tratamientos", headers=ana,
                 json=base(vaca) | {"fecha_fin": "2100-01-01", "motivo_sin_foto": "  Envío sin caja  "})
    assert r.status_code == 200, r.text
    aplicacion = r.json()
    assert aplicacion["fotos"] == []
    assert aplicacion["motivo_sin_foto"] == "Envío sin caja"
    assert aplicacion["foto_pendiente"] is True

    activos = api.get("/tratamientos/activos", headers=ana).json()
    assert activos[0]["foto_pendiente"] is True
    assert activos[0]["motivo_sin_foto"] == "Envío sin caja"


def test_aplicacion_puede_nacer_de_un_dictado_de_voz(api, subir, cuenta):
    ana, _ = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-17"}).json()["id"]
    otra_vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-18"}).json()["id"]
    audio = subir(ana).json()["id"]
    dictado = api.post("/dictados", headers=ana, json={
        "animal_id": vaca, "referencia_audio": audio, "texto": "Aftosa 5 ml",
    }).json()["dictado"]["id"]

    assert api.post("/tratamientos", headers=ana,
                    json=base(otra_vaca) | {"dictado_id": dictado, "motivo_sin_foto": "Sin cámara"}).status_code == 404
    assert api.post("/tratamientos", headers=ana,
                    json=base(vaca) | {"dictado_id": str(uuid4()), "motivo_sin_foto": "Sin cámara"}).status_code == 404

    r = api.post("/tratamientos", headers=ana,
                 json=base(vaca) | {"dictado_id": dictado, "motivo_sin_foto": "Sin cámara"})
    assert r.status_code == 200, r.text
    assert r.json()["dictado_id"] == dictado
    assert r.json()["foto_pendiente"] is True


def test_aplicacion_rechaza_foto_ajena_o_audio(api, subir, cuenta):
    ana, _ = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-17"}).json()["id"]
    audio = subir(ana).json()["id"]
    foto_ajena = subir(cuenta()[0], FOTO).json()["id"]
    for archivo in (audio, foto_ajena, str(uuid4())):
        assert api.post("/tratamientos", headers=ana, json=base(vaca) | {"fotos": [archivo]}).status_code == 404

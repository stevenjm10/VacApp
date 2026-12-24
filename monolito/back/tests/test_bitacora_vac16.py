"""VAC-16: constancia diaria del animal con foto, o motivo y foto pendiente."""
from uuid import uuid4

FOTO = b"\xff\xd8\xff\xe0 una foto"
PERIODO = {"desde": "2020-01-01", "hasta": "2100-01-01"}


def test_guarda_texto_fecha_autor_y_fotos(api, subir, cuenta):
    ana, sesion = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-16"}).json()["id"]
    foto = subir(ana, FOTO).json()["id"]
    r = api.post("/bitacoras", headers=ana, json={
        "animal_id": vaca, "fecha": "2026-12-20", "nota": "  Come bien  ", "fotos": [foto, foto],
    })
    assert r.status_code == 200, r.text
    novedad = r.json()
    assert novedad["nota"] == "Come bien"
    assert novedad["fecha"].startswith("2026-12-20")
    assert novedad["usuario_id"] == sesion["usuario_id"]
    assert novedad["fotos"] == [foto]
    assert novedad["motivo_sin_foto"] is None
    assert novedad["foto_pendiente"] is False

    listado = api.get("/bitacoras", headers=ana, params=PERIODO).json()
    assert len(listado) == 1
    assert listado[0]["registrada_por"] == "Ana"
    assert listado[0]["fotos"] == [foto]
    assert listado[0]["foto_pendiente"] is False


def test_sin_foto_pide_motivo_y_deja_la_foto_pendiente(api, subir, cuenta):
    ana, _ = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-16"}).json()["id"]
    foto = subir(ana, FOTO).json()["id"]

    # Pide el motivo si no hay foto y el campo viene vacío, o si se envían foto y motivo a la vez.
    assert api.post("/bitacoras", headers=ana,
                    json={"animal_id": vaca, "nota": "Sin foto", "motivo_sin_foto": "  "}).status_code == 400
    assert api.post("/bitacoras", headers=ana, json={
        "animal_id": vaca, "nota": "Ambas", "fotos": [foto], "motivo_sin_foto": "No se dejó",
    }).status_code == 400
    assert api.get("/bitacoras", headers=ana, params=PERIODO).json() == []

    r = api.post("/bitacoras", headers=ana, json={
        "animal_id": vaca, "nota": "No se dejó fotografiar", "motivo_sin_foto": "  Animal agresivo  ",
    })
    assert r.status_code == 200, r.text
    novedad = r.json()
    assert novedad["fotos"] == []
    assert novedad["motivo_sin_foto"] == "Animal agresivo"
    assert novedad["foto_pendiente"] is True
    assert novedad["registrada_por"] == "Ana"

    listado = api.get("/bitacoras", headers=ana, params=PERIODO).json()
    assert listado[0]["motivo_sin_foto"] == "Animal agresivo"
    assert listado[0]["foto_pendiente"] is True


def test_exige_texto_y_no_duplica_al_reintentar(api, subir, cuenta):
    ana, _ = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-16"}).json()["id"]
    for nota in ("", "   "):
        assert api.post("/bitacoras", headers=ana, json={
            "animal_id": vaca, "nota": nota, "motivo_sin_foto": "Sin foto",
        }).status_code == 400

    clave = str(uuid4())
    datos = {"animal_id": vaca, "nota": "Una vez", "fotos": [subir(ana, FOTO).json()["id"]],
             "clave_idempotencia": clave}
    primera, segunda = (api.post("/bitacoras", headers=ana, json=datos) for _ in range(2))
    assert primera.status_code == segunda.status_code == 200
    assert primera.json() == segunda.json()
    assert len(api.get("/bitacoras", headers=ana, params=PERIODO).json()) == 1


def test_solo_se_ve_la_bitacora_de_la_propia_finca(api, cuenta):
    ana, _ = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-16"}).json()["id"]
    assert api.post("/bitacoras", headers=ana, json={
        "animal_id": vaca, "nota": "De Ana", "motivo_sin_foto": "Sin cámara",
    }).status_code == 200
    otra, _ = cuenta()
    assert api.get("/bitacoras", headers=otra, params=PERIODO).json() == []
    assert api.post("/bitacoras", headers=otra, json={
        "animal_id": vaca, "nota": "De otra finca", "motivo_sin_foto": "Sin cámara",
    }).status_code == 404

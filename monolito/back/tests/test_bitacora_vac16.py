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
    assert novedad["origen"] == "MANUAL"

    listado = api.get("/bitacoras", headers=ana, params=PERIODO).json()
    assert len(listado) == 1
    assert listado[0]["registrada_por"] == "Ana"
    assert listado[0]["fotos"] == [foto]
    assert listado[0]["foto_pendiente"] is False


def test_sin_foto_pide_motivo_y_deja_la_foto_pendiente(api, subir, cuenta):
    ana, _ = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-16"}).json()["id"]
    foto = subir(ana, FOTO).json()["id"]

    # Pide foto o motivo si faltan los dos, si el motivo viene vacío, o si se envían ambos.
    assert api.post("/bitacoras", headers=ana,
                    json={"animal_id": vaca, "nota": "Sin foto"}).status_code == 400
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


def test_bitacora_puede_nacer_de_un_dictado_de_voz(api, subir, cuenta):
    ana, _ = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-16"}).json()["id"]
    otra_vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-17"}).json()["id"]
    audio = subir(ana).json()["id"]
    dictado = api.post("/dictados", headers=ana, json={
        "animal_id": vaca, "referencia_audio": audio, "texto": "Come bien",
    }).json()["dictado"]["id"]

    assert api.post("/bitacoras", headers=ana, json={
        "nota": "Sin animal", "dictado_id": dictado, "motivo_sin_foto": "Sin cámara",
    }).status_code == 400
    assert api.post("/bitacoras", headers=ana, json={
        "animal_id": otra_vaca, "nota": "Otro animal", "dictado_id": dictado, "motivo_sin_foto": "Sin cámara",
    }).status_code == 404
    assert api.post("/bitacoras", headers=ana, json={
        "animal_id": vaca, "nota": "Inexistente", "dictado_id": str(uuid4()), "motivo_sin_foto": "Sin cámara",
    }).status_code == 404

    r = api.post("/bitacoras", headers=ana, json={
        "animal_id": vaca, "dictado_id": dictado, "nota": "Come bien",
        "motivo_sin_foto": "No se alcanzó a tomar la foto",
    })
    assert r.status_code == 200, r.text
    assert r.json()["dictado_id"] == dictado
    assert r.json()["origen"] == "DICTADO_VOZ"
    assert r.json()["foto_pendiente"] is True
    assert api.get("/bitacoras", headers=ana, params=PERIODO).json()[0]["dictado_id"] == dictado


def test_guarda_peso_y_alimentacion(api, subir, cuenta):
    ana, _ = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-16"}).json()["id"]
    foto = subir(ana, FOTO).json()["id"]
    assert api.post("/bitacoras", headers=ana, json={
        "animal_id": vaca, "nota": "Peso", "peso_real_kg": 0, "fotos": [foto],
    }).status_code == 422

    r = api.post("/bitacoras", headers=ana, json={
        "animal_id": vaca, "nota": "Peso y comida", "peso_real_kg": 430.5,
        "alimentacion": "  2 kg de heno y 1 kg de concentrado  ", "fotos": [foto],
    })
    assert r.status_code == 200, r.text
    assert float(r.json()["peso_real_kg"]) == 430.5
    assert r.json()["alimentacion"] == "2 kg de heno y 1 kg de concentrado"
    guardada = api.get("/bitacoras", headers=ana, params=PERIODO).json()[0]
    assert float(guardada["peso_real_kg"]) == 430.5
    assert guardada["alimentacion"] == "2 kg de heno y 1 kg de concentrado"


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


def test_el_animal_muestra_su_pesaje_mas_reciente(api, cuenta):
    ana, _ = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-17"}).json()["id"]

    def pesar(kg, fecha):
        cuerpo = {"animal_id": vaca, "nota": "Pesaje", "peso_real_kg": kg, "fecha": fecha, "motivo_sin_foto": "Sin cámara"}
        return api.post("/bitacoras", headers=ana, json=cuerpo).status_code

    assert pesar(400, "2026-12-20") == 200
    assert pesar(350, "2026-12-01") == 200  # anotado tarde: no reemplaza al más reciente
    assert pesar(99_999_999, "2026-12-21") == 422
    animal = next(a for a in api.get("/animales", headers=ana).json() if a["id"] == vaca)
    assert animal["ultimo_peso_real_kg"] == 400

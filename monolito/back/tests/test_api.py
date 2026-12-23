def test_health(api):
    assert api.get("/health").json() == {"estado": "ok"}


def test_registrar_un_animal_y_verlo_en_el_inventario(api):
    dueno = api.post("/usuarios", json={"nombre": "Ana", "correo": "ana@ejemplo.com"}).json()
    r = api.post("/animales", json={"ganadero_id": dueno["id"], "especie": "bovino", "arete": "EC-001"})
    assert r.status_code == 200
    inventario = api.get("/animales", params={"ganadero_id": dueno["id"], "especie": "bovino"}).json()
    assert [a["arete"] for a in inventario] == ["EC-001"]


def test_un_animal_necesita_arete_o_lote(api):
    r = api.post("/animales", json={"ganadero_id": 1, "especie": "bovino"})
    assert r.status_code == 400

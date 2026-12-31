def test_dice_quien_registro_y_quien_corrigio(api, cuenta):
    ana, _ = cuenta()
    animal = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "027", "peso_real_kg": 200}).json()
    ruta = f"/animales/{animal['id']}"
    assert api.patch(ruta, headers=ana, json={"nombre": "Mora"}).status_code == 200

    r = api.get(f"{ruta}/cambios", headers=ana)

    assert r.status_code == 200, r.text
    movimientos = r.json()
    assert [m["accion"] for m in movimientos] == ["CORRECCION", "REGISTRO", "REGISTRO"]
    assert all(m["persona"] and m["fecha"] for m in movimientos)
    assert movimientos[0]["antes"] == {"nombre": None}
    assert movimientos[0]["despues"] == {"nombre": "Mora"}
    assert {m["registro"] for m in movimientos[1:]} == {"Datos del animal", "Novedad: Peso al registrar"}


def test_otra_finca_no_ve_quien_cambio(api, cuenta):
    ana, _ = cuenta()
    animal = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "027"}).json()
    otra, _ = cuenta()  # cada cuenta trae su propia finca

    assert api.get(f"/animales/{animal['id']}/cambios", headers=otra).status_code == 404

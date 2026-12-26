def registrar(api, persona, **datos):
    return api.post("/animales", headers=persona, json={"especie": "bovino"} | datos)


def test_lote_con_su_cantidad(api, cuenta):
    ana, _ = cuenta()
    assert registrar(api, ana, lote="Corral 1").status_code == 400
    assert registrar(api, ana, lote="Corral 1", cantidad=40).json()["cantidad"] == 40
    assert registrar(api, ana, arete="EC-1", cantidad=2).status_code == 400
    assert registrar(api, ana, lote="Corral 2", cantidad=9_999_999_999).status_code == 422


def test_arete_en_blanco_fecha_futura_y_qr_propio(api, cuenta):
    ana, _ = cuenta()
    assert registrar(api, ana, arete="   ").status_code == 400
    assert registrar(api, ana, arete="EC-1", nacimiento="2100-01-01").status_code == 400
    primero = registrar(api, ana, arete=" EC-1 ").json()
    assert primero["arete"] == "EC-1"
    # El QR lo crea el servidor: enviar uno no lo cambia
    segundo = registrar(api, ana, arete="EC-2", qr=primero["qr"]).json()
    assert segundo["qr"] and segundo["qr"] != primero["qr"]

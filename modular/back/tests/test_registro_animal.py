from datetime import date, timedelta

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


def test_el_peso_al_registrar_es_su_primer_pesaje(api, cuenta):
    ana, _ = cuenta()
    vaca = registrar(api, ana, arete="EC-1", peso_real_kg=450.5).json()
    assert vaca["ultimo_peso_real_kg"] == 450.5
    dias = {"desde": str(date.today() - timedelta(days=1)), "hasta": str(date.today() + timedelta(days=1))}
    [pesaje] = api.get("/bitacoras", headers=ana, params=dias | {"animal_id": vaca["id"]}).json()
    assert (pesaje["peso_real_kg"], pesaje["nota"], pesaje["foto_pendiente"]) == (450.5, "Peso al registrar", False)
    # Al anotar otro más antiguo, el del registro sigue siendo el último
    api.post("/bitacoras", headers=ana, json={
        "animal_id": vaca["id"], "nota": "Pesaje", "peso_real_kg": 400, "fecha": "2026-01-01", "motivo_sin_foto": "Sin cámara"})
    [ficha] = api.get("/animales", headers=ana).json()
    assert ficha["ultimo_peso_real_kg"] == 450.5


def test_sin_peso_se_registra_igual_y_un_lote_no_lo_lleva(api, cuenta):
    ana, _ = cuenta()
    assert registrar(api, ana, arete="EC-1").json()["ultimo_peso_real_kg"] is None
    for malo in (0, -5, 0.001, 100_000, "mucho"):
        assert registrar(api, ana, arete="EC-2", peso_real_kg=malo).status_code == 422
    assert registrar(api, ana, lote="Corral 1", cantidad=4, peso_real_kg=450).status_code == 400
    assert len(api.get("/animales", headers=ana).json()) == 1

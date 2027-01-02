TODO = {"desde": "1900-01-01", "hasta": "2999-12-31"}  # el rango que usa la ficha de la web


def test_dos_animales_con_el_mismo_nombre_no_mezclan_su_historial(api, cuenta):
    ana, _ = cuenta()
    ids = [
        api.post("/animales", headers=ana, json={"especie": "bovino", "arete": arete, "nombre": "Luna"}).json()["id"]
        for arete in ("031", "058")
    ]
    for animal_id, producto in zip(ids, ("Aftosa", "Brucelosis"), strict=True):
        aplicacion = {"animal_id": animal_id, "tipo": "vacuna", "producto": producto, "dosis": "2 ml",
                      "fecha_inicio": "2026-01-02", "motivo_sin_foto": "Sin cámara"}
        assert api.post("/tratamientos", headers=ana, json=aplicacion).status_code == 200
        nota = {"animal_id": animal_id, "nota": f"Con {producto}", "motivo_sin_foto": "Sin cámara"}
        assert api.post("/bitacoras", headers=ana, json=nota).status_code == 200
    for animal_id, producto in zip(ids, ("Aftosa", "Brucelosis"), strict=True):
        ficha = api.get(f"/tratamientos/ficha/{animal_id}", headers=ana).json()
        assert [t["producto"] for t in ficha["tratamientos"]] == [producto]
        novedades = api.get("/bitacoras", headers=ana, params=TODO | {"animal_id": animal_id}).json()
        assert [n["nota"] for n in novedades] == [f"Con {producto}"]


def test_otra_finca_no_lee_la_ficha_ni_sus_novedades(api, cuenta):
    ana, _ = cuenta()
    otra, _ = cuenta()
    animal_id = api.post("/animales", headers=ana, json={"especie": "ovino", "arete": "1"}).json()["id"]
    api.post("/bitacoras", headers=ana, json={"animal_id": animal_id, "nota": "Privado", "motivo_sin_foto": "x"})
    assert api.get(f"/tratamientos/ficha/{animal_id}", headers=otra).status_code == 404
    assert api.get("/bitacoras", headers=otra, params=TODO | {"animal_id": animal_id}).json() == []

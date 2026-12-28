import uuid

import pytest

from app.database.db import get_conn

TODO = {"desde": "1900-01-01", "hasta": "2999-12-31"}


@pytest.fixture
def mora(api, cuenta):
    """Ana y su vaca Mora, arete 027."""
    ana, sesion = cuenta()
    r = api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "027", "nombre": "Mora"})
    return ana, sesion, r.json()


def cambios_de(entidad_id):
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("SELECT * FROM cambios WHERE entidad_id = %s ORDER BY fecha", (entidad_id,))
        return cur.fetchall()


def anotar(api, persona, animal, **datos):
    cuerpo = {"animal_id": animal["id"], "nota": "Pesaje", "motivo_sin_foto": "x"} | datos
    return api.post("/bitacoras", headers=persona, json=cuerpo).json()


def aplicar(api, persona, animal, **datos):
    cuerpo = {"animal_id": animal["id"], "tipo": "vacuna", "producto": "Aftosa", "dosis": "2 ml",
              "fecha_inicio": "2026-12-01", "motivo_sin_foto": "x"} | datos
    return api.post("/tratamientos", headers=persona, json=cuerpo).json()


def peso(api, persona, animal):
    return api.get(f"/tratamientos/ficha/{animal['id']}", headers=persona).json()["animal"]["ultimo_peso_real_kg"]


def test_editar_el_animal_cambia_solo_lo_enviado_y_guarda_lo_anterior(api, mora):
    ana, sesion, animal = mora
    ruta = f"/animales/{animal['id']}"
    r = api.patch(ruta, headers=ana, json={"nombre": "Mora Linda", "nacimiento": "2024-03-01", "raza": "Holstein"})
    assert r.status_code == 200, r.text
    assert r.json() == animal | {"nombre": "Mora Linda", "nacimiento": "2024-03-01", "raza": "Holstein"}
    [cambio] = cambios_de(animal["id"])
    assert (cambio["entidad"], cambio["accion"]) == ("animales", "ACTUALIZAR")
    assert str(cambio["usuario_id"]) == str(sesion["usuario_id"])
    assert cambio["detalle"] == {
        "antes": {"nombre": "Mora", "nacimiento": None, "raza": None},
        "despues": {"nombre": "Mora Linda", "nacimiento": "2024-03-01", "raza": "Holstein"},
    }
    # Reenviar lo mismo, o nada, no deja otro cambio; vacío borra el dato
    assert api.patch(ruta, headers=ana, json={"nombre": "Mora Linda"}).status_code == 200
    assert api.patch(ruta, headers=ana, json={}).status_code == 200
    assert len(cambios_de(animal["id"])) == 1
    assert api.patch(ruta, headers=ana, json={"raza": ""}).json()["raza"] is None


def test_el_arete_sigue_sin_repetirse(api, mora):
    ana, _, animal = mora
    api.post("/animales", headers=ana, json={"especie": "bovino", "arete": "EC-31"})
    ruta = f"/animales/{animal['id']}"
    assert api.patch(ruta, headers=ana, json={"arete": " ec-31 "}).status_code == 409
    assert api.patch(ruta, headers=ana, json={"arete": " 028 "}).json()["arete"] == "028"
    for malo in ({"arete": ""}, {"lote": "Sur"}, {"cantidad": 4}, {"nacimiento": "2100-01-01"}):
        assert api.patch(ruta, headers=ana, json=malo).status_code == 400, malo
    assert api.patch(ruta, headers=ana, json={"especie": None}).status_code == 422
    assert len(cambios_de(animal["id"])) == 1  # lo rechazado no deja rastro


def test_corregir_un_peso_pone_al_dia_la_ficha(api, mora):
    ana, _, animal = mora
    viejo = anotar(api, ana, animal, fecha="2026-11-01", peso_real_kg=400)
    nuevo = anotar(api, ana, animal, fecha="2026-12-01", peso_real_kg=4500, alimentacion="pasto")
    ruta = f"/bitacoras/{nuevo['id']}"
    r = api.patch(ruta, headers=ana, json={"peso_real_kg": 450.1, "nota": " Pesa 450 ", "fecha": "2026-12-01"})
    assert r.json() == nuevo | {"peso_real_kg": 450.1, "nota": "Pesa 450"}
    assert peso(api, ana, animal) == 450.1
    [cambio] = cambios_de(nuevo["id"])
    assert cambio["detalle"]["antes"] == {"peso_real_kg": "4500.00", "nota": "Pesaje"}
    api.patch(f"/bitacoras/{viejo['id']}", headers=ana, json={"fecha": "2026-12-10"})
    assert peso(api, ana, animal) == 400  # ahora es el pesaje más reciente
    for registro in (viejo, nuevo):
        api.patch(f"/bitacoras/{registro['id']}", headers=ana, json={"peso_real_kg": None})
    assert peso(api, ana, animal) is None
    assert api.patch(ruta, headers=ana, json={"nota": "  "}).status_code == 400


def test_corregir_una_aplicacion(api, mora):
    ana, _, animal = mora
    vacuna = aplicar(api, ana, animal, frecuencia_cantidad=8, frecuencia_unidad="horas")
    ruta = f"/tratamientos/{vacuna['id']}"
    r = api.patch(ruta, headers=ana, json={"dosis": "5 ml", "fecha_inicio": "2026-11-30"})
    assert r.json() == vacuna | {"dosis": "5 ml", "fecha_inicio": "2026-11-30"}
    assert cambios_de(vacuna["id"])[0]["detalle"]["antes"] == {"dosis": "2 ml", "fecha_inicio": "2026-12-01"}
    for malo in ({"producto": " "}, {"frecuencia_unidad": None}, {"fecha_fin": "2026-01-01"}):
        assert api.patch(ruta, headers=ana, json=malo).status_code == 400, malo
    sin = {"frecuencia_cantidad": None, "frecuencia_unidad": None}
    assert api.patch(ruta, headers=ana, json=sin).json()["frecuencia_cantidad"] is None


def test_otra_finca_no_corrige_nada_y_la_misma_si(api, cuenta, mora):
    ana, sesion, animal = mora
    otra, _ = cuenta()
    luis, _ = cuenta(codigo_finca=str(sesion["finca_id"]), nombre="Luis")
    casos = {
        f"/animales/{animal['id']}": {"nombre": "X"},
        f"/bitacoras/{anotar(api, ana, animal)['id']}": {"nota": "X"},
        f"/tratamientos/{aplicar(api, ana, animal)['id']}": {"producto": "X"},
    }
    for ruta, cuerpo in casos.items():
        assert api.patch(ruta, json=cuerpo).status_code == 401
        assert api.patch(ruta, headers=otra, json=cuerpo).status_code == 404
        assert api.patch(ruta, headers=luis, json=cuerpo).status_code == 200  # no hay roles (RN-01)
        inventada = f"{ruta.rsplit('/', 1)[0]}/{uuid.uuid4()}"
        assert api.patch(inventada, headers=ana, json=cuerpo).status_code == 404
    [novedad] = api.get("/bitacoras", headers=ana, params=TODO | {"animal_id": animal["id"]}).json()
    assert novedad["registrada_por"] == "Ana"  # quien la escribió no cambia

from uuid import uuid4

import pytest


def test_entrar_con_correo_o_telefono(api, cuenta):
    _, sesion = cuenta(correo="Rosa@Ejemplo.com", telefono="099 123-4567")
    for identificador in (" rosa@ejemplo.COM", "0991234567"):
        r = api.post("/sesiones", json={"identificador": identificador, "password": "solo-prueba"})
        assert r.json()["sesion"] == sesion


@pytest.mark.parametrize("acceso", [("mala@ejemplo.com", "solo-prueba"), ("eva@ejemplo.com", "otra-clave"),
                                    ("eva@ejemplo.com", "x" * 100), ("", "solo-prueba")])
def test_clave_o_cuenta_incorrecta(api, cuenta, acceso):
    if not api.post("/sesiones", json={"identificador": "eva@ejemplo.com", "password": "solo-prueba"}).is_success:
        cuenta(correo="eva@ejemplo.com")
    r = api.post("/sesiones", json={"identificador": acceso[0], "password": acceso[1]})
    assert r.status_code == 401


def test_sin_sesion_no_se_ve_nada(api):
    for ruta in ("/usuarios", "/animales", "/tratamientos/activos", "/bitacoras", "/reportes"):
        assert api.get(ruta).status_code == 401
        assert api.get(ruta, headers={"Authorization": "Bearer inventado"}).status_code == 401


def test_a_una_finca_que_existe_se_entra_con_su_codigo(api, cuenta):
    ana, sesion = cuenta(finca_nombre="El Carmen")
    intruso = {"nombre": "X", "correo": "x@ejemplo.com", "password": "solo-prueba"}
    assert api.post("/usuarios", json=intruso | {"finca_nombre": " el  CARMEN "}).status_code == 400
    assert api.post("/usuarios", json=intruso | {"codigo_finca": str(uuid4())}).status_code == 400

    cuenta(nombre="Luis", codigo_finca=sesion["finca_id"])
    personas = api.get("/usuarios", headers=ana).json()
    assert [p["nombre"] for p in personas] == ["Ana", "Luis"]
    assert "clave_hash" not in personas[0]


@pytest.mark.parametrize("cambio", [{"password": "corta"}, {"password": "ñ" * 40}, {"nombre": " "}, {"correo": None},
                                    {"finca_nombre": None}, {"codigo_finca": str(uuid4())}])
def test_cuenta_con_datos_incompletos(api, cambio):
    datos = {"finca_nombre": "Otra", "nombre": "X", "correo": "datos@ejemplo.com", "password": "solo-prueba"}
    assert api.post("/usuarios", json=datos | cambio).status_code == 400


def test_no_se_repite_el_correo_ni_el_telefono(api, cuenta):
    cuenta(correo="uno@ejemplo.com", telefono="022222222")
    base = {"finca_nombre": "Repetida", "nombre": "X", "password": "solo-prueba"}
    assert api.post("/usuarios", json=base | {"correo": "UNO@ejemplo.com"}).status_code == 400
    assert api.post("/usuarios", json=base | {"telefono": "02-222-2222"}).status_code == 400

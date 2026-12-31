import time
from uuid import uuid4

import pytest

from app.comun.nucleo import auth_service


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


def test_tras_varios_intentos_hay_que_esperar_y_no_revela_si_el_correo_existe(api, cuenta, monkeypatch):
    monkeypatch.setattr(auth_service, "_INTENTOS", {})
    correo = f"ana-{uuid4().hex}@ejemplo.com"
    cuenta(correo=correo)

    def fallar(identificador):
        return [api.post("/sesiones", json={"identificador": identificador, "password": "mala-clave"})
                for _ in range(auth_service.INTENTOS_MAXIMOS + 1)]

    de_existente = fallar(correo.upper())
    de_inexistente = fallar(f"nadie-{uuid4().hex}@ejemplo.com")
    esperados = [401] * (auth_service.INTENTOS_MAXIMOS - 1) + [429, 429]
    assert [r.status_code for r in de_existente] == esperados
    assert [r.status_code for r in de_inexistente] == esperados
    assert de_existente[-1].json() == de_inexistente[-1].json()
    assert "correo" not in de_existente[-1].json()["mensaje"].lower()
    # Otra forma de escribir el mismo correo tampoco salta el bloqueo
    assert api.post("/sesiones", json={"identificador": f" {correo} ", "password": "solo-prueba"}).status_code == 429


def test_despues_de_la_espera_y_con_la_clave_correcta_se_puede_entrar(api, cuenta, monkeypatch):
    monkeypatch.setattr(auth_service, "_INTENTOS", {})
    correo = f"ana-{uuid4().hex}@ejemplo.com"
    cuenta(correo=correo)
    for _ in range(auth_service.INTENTOS_MAXIMOS - 1):
        assert api.post("/sesiones", json={"identificador": correo, "password": "mala"}).status_code == 401
    assert api.post("/sesiones", json={"identificador": correo, "password": "mala"}).status_code == 429
    assert api.post("/sesiones", json={"identificador": correo, "password": "solo-prueba"}).status_code == 429

    # Se vence la espera
    clave = auth_service.AuthService._clave_intento(correo)
    monkeypatch.setitem(auth_service._INTENTOS, clave, (auth_service.INTENTOS_MAXIMOS, time.monotonic() - 1))
    r = api.post("/sesiones", json={"identificador": correo, "password": "solo-prueba"})
    assert r.status_code == 200
    assert auth_service._INTENTOS.get(clave) is None  # entrar bien reinicia el contador


def test_tras_la_espera_un_solo_fallo_no_vuelve_a_bloquear(api, cuenta, monkeypatch):
    monkeypatch.setattr(auth_service, "_INTENTOS", {})
    correo = f"ana-{uuid4().hex}@ejemplo.com"
    cuenta(correo=correo)
    for _ in range(auth_service.INTENTOS_MAXIMOS - 1):
        assert api.post("/sesiones", json={"identificador": correo, "password": "mala"}).status_code == 401
    r = api.post("/sesiones", json={"identificador": correo, "password": "mala"})
    assert r.status_code == 429
    assert r.headers["Retry-After"] == str(auth_service.ESPERA_SEGUNDOS)

    clave = auth_service.AuthService._clave_intento(correo)
    monkeypatch.setitem(auth_service._INTENTOS, clave, (auth_service.INTENTOS_MAXIMOS, time.monotonic() - 1))
    # Cumplida la espera se abre una ventana nueva: un fallo no bloquea otra vez
    respuestas = [api.post("/sesiones", json={"identificador": correo, "password": "mala"})
                  for _ in range(auth_service.INTENTOS_MAXIMOS)]
    assert [r.status_code for r in respuestas] == [401] * (auth_service.INTENTOS_MAXIMOS - 1) + [429]

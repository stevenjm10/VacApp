"""VAC-24: configuración y suscripciones de avisos push."""
SUB = {"endpoint": "https://push.ejemplo.com/abc", "p256dh": "clave-publica", "auth": "secreto"}


def test_sin_vapid_la_configuracion_no_se_ve(api, monkeypatch):
    monkeypatch.delenv("VAPID_PUBLIC_KEY", raising=False)
    assert api.get("/push/config").status_code == 503


def test_la_configuracion_entrega_la_clave_publica(api, monkeypatch):
    monkeypatch.setenv("VAPID_PUBLIC_KEY", "clave-vapid")
    assert api.get("/push/config").json() == {"vapid_public_key": "clave-vapid"}


def test_guardar_y_quitar_la_suscripcion(api, cuenta):
    ana, sesion_ana = cuenta()
    assert api.post("/push/suscripciones", json=SUB).status_code == 401
    assert api.post("/push/suscripciones", headers=ana, json=SUB | {"endpoint": "http://inseguro"}).status_code == 400

    r = api.post("/push/suscripciones", headers=ana, json=SUB)
    assert r.status_code == 200 and r.json() == {"guardada": True}

    from app.comun.push_service import suscripciones_de
    assert suscripciones_de(sesion_ana["usuario_id"]) == [SUB]

    assert api.request("DELETE", "/push/suscripciones", headers=ana, json={"endpoint": SUB["endpoint"]}).status_code == 200
    assert suscripciones_de(sesion_ana["usuario_id"]) == []


def test_otra_cuenta_no_puede_quitar_la_suscripcion(api, cuenta):
    ana, sesion_ana = cuenta()
    otra, _ = cuenta()
    assert api.post("/push/suscripciones", headers=ana, json=SUB).status_code == 200
    assert api.request("DELETE", "/push/suscripciones", headers=otra, json={"endpoint": SUB["endpoint"]}).status_code == 200

    from app.comun.push_service import suscripciones_de
    guardadas = suscripciones_de(sesion_ana["usuario_id"])
    assert len(guardadas) == 1 and guardadas[0]["endpoint"] == SUB["endpoint"]

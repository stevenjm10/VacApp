"""VAC-24: configuración, suscripciones y envío de avisos push."""
import json
from datetime import date, timedelta
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread
from types import SimpleNamespace
from uuid import uuid5

import pytest
from psycopg2.extras import Json
from pywebpush import WebPushException

from app.comun import push_service
from app.database import db
from app.modulos.voz_recordatorios.adaptadores.postgres import ESPACIO

SUB = {"endpoint": "https://fcm.googleapis.com/fcm/send/abc", "p256dh": "clave-publica", "auth": "secreto"}


def _vencer_hace_poco(id_recordatorio):
    """Un aviso recién vencido, sin depender de la hora a la que corran las pruebas."""
    with db.get_conn() as conn, conn.cursor() as cur:
        cur.execute("UPDATE recordatorios SET vence = now() - interval '2 hours' WHERE id = %s", (id_recordatorio,))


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


def test_sin_vapid_no_se_envia_nada(monkeypatch):
    for clave in ("VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"):
        monkeypatch.delenv(clave, raising=False)
    assert push_service.enviar_avisi() == 0


def test_el_despachador_envia_una_vez_y_abre_el_recordatorio(api, cuenta, monkeypatch):
    ana, sesion = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "nombre": "Mora", "arete": "1"}).json()["id"]
    recordatorio = api.post("/recordatorios", headers=ana, json={
        "animal_id": vaca, "tipo": "VACUNA", "descripcion": "Vacunar a Mora",
        "vence": (date.today() - timedelta(days=1)).isoformat(),
    })
    assert recordatorio.status_code == 200
    id_recordatorio = recordatorio.json()["id"]
    _vencer_hace_poco(id_recordatorio)
    assert api.post("/push/suscripciones", headers=ana, json=SUB).status_code == 200

    enviados = []
    monkeypatch.setenv("VAPID_PUBLIC_KEY", "publica")
    monkeypatch.setenv("VAPID_PRIVATE_KEY", "privada")
    monkeypatch.setenv("VAPID_SUBJECT", "mailto:avisos@vacapp.ec")
    monkeypatch.setattr(push_service, "webpush", lambda **datos: enviados.append(datos))

    assert push_service.enviar_avisi() == 1
    assert push_service.enviar_avisi() == 0  # no repite el aviso del mismo día
    assert len(enviados) == 1
    mensaje = json.loads(enviados[0]["data"])
    assert mensaje["url"] == f"/recordatorios?ver={id_recordatorio}"
    assert "Mora" in mensaje["cuerpo"]
    assert enviados[0]["vapid_claims"] == {"sub": "mailto:avisos@vacapp.ec"}


def test_una_suscripcion_caida_se_borra(api, cuenta, monkeypatch):
    ana, sesion = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "nombre": "Mora", "arete": "1"}).json()["id"]
    rec = api.post("/recordatorios", headers=ana, json={
        "animal_id": vaca, "tipo": "VACUNA", "descripcion": "Vacunar a Mora",
        "vence": (date.today() - timedelta(days=1)).isoformat(),
    })
    assert rec.status_code == 200
    _vencer_hace_poco(rec.json()["id"])
    assert api.post("/push/suscripciones", headers=ana, json=SUB).status_code == 200
    monkeypatch.setenv("VAPID_PUBLIC_KEY", "publica")
    monkeypatch.setenv("VAPID_PRIVATE_KEY", "privada")
    monkeypatch.setenv("VAPID_SUBJECT", "mailto:avisos@vacapp.ec")

    def fallar(**_):
        raise WebPushException("ya no existe", response=SimpleNamespace(status_code=410))

    monkeypatch.setattr(push_service, "webpush", fallar)
    assert push_service.enviar_avisi() == 0
    assert push_service.suscripciones_de(sesion["usuario_id"]) == []


def test_un_recordatorio_vencido_hace_mas_de_un_dia_no_se_avisa(api, cuenta, monkeypatch):
    ana, _ = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "nombre": "Mora", "arete": "1"}).json()["id"]
    assert api.post("/recordatorios", headers=ana, json={
        "animal_id": vaca, "tipo": "VACUNA", "descripcion": "Vacunar a Mora",
        "vence": (date.today() - timedelta(days=3)).isoformat(),
    }).status_code == 200
    assert api.post("/push/suscripciones", headers=ana, json=SUB).status_code == 200

    enviados = []
    monkeypatch.setenv("VAPID_PUBLIC_KEY", "publica")
    monkeypatch.setenv("VAPID_PRIVATE_KEY", "privada")
    monkeypatch.setenv("VAPID_SUBJECT", "mailto:avisos@vacapp.ec")
    monkeypatch.setattr(push_service, "webpush", lambda **datos: enviados.append(datos))

    assert push_service.enviar_avisi() == 0
    assert enviados == []


@pytest.mark.parametrize("endpoint", [
    "https://fcm.googleapis.com/fcm/send/abc:APA91",
    "https://updates.push.services.mozilla.com/wpush/v2/gAAA",
    "https://web.push.apple.com/QKC1",
    "https://wns2-bl2p.notify.windows.com/w/?token=BQYA%2b",
])
def test_se_aceptan_los_servicios_de_los_navegadores(api, cuenta, endpoint):
    ana, _ = cuenta()
    assert api.post("/push/suscripciones", headers=ana, json=SUB | {"endpoint": endpoint}).status_code == 200


AJENAS = [
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://169.254.169.254/latest/meta-data",
    "https://localhost/x",
    "https://atacante.com/fcm.googleapis.com/",
    "https://fcm.googleapis.com.atacante.com/x",
    "https://atacantepush.apple.com/x",
    "https://fcm.googleapis.com@atacante.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://atacante.com#.push.apple.com/x",
    "https://atacante.com?.push.apple.com/x",
    "https://atacante.com\\.push.apple.com/x",  # urlsplit lee Apple; requests llama a atacante.com
    "https://atacante.com\n.push.apple.com/x",
]


@pytest.mark.parametrize("endpoint", AJENAS)
def test_no_se_guarda_una_direccion_ajena(api, cuenta, endpoint):
    ana, sesion = cuenta()
    assert api.post("/push/suscripciones", headers=ana, json=SUB | {"endpoint": endpoint}).status_code == 400
    assert push_service.suscripciones_de(sesion["usuario_id"]) == []


@pytest.fixture
def vencido(api, cuenta, monkeypatch):
    """Una cuenta con un recordatorio recién vencido y el servidor listo para avisar."""
    ana, sesion = cuenta()
    vaca = api.post("/animales", headers=ana, json={"especie": "bovino", "nombre": "Mora", "arete": "1"}).json()["id"]
    _vencer_hace_poco(api.post("/recordatorios", headers=ana, json={
        "animal_id": vaca, "tipo": "VACUNA", "descripcion": "Vacunar a Mora", "vence": date.today().isoformat(),
    }).json()["id"])
    for clave in ("VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"):
        monkeypatch.setenv(clave, "x")
    return ana, sesion


def test_una_direccion_ajena_guardada_antes_se_borra_sin_llamarla(vencido, monkeypatch):
    _, sesion = vencido
    with db.get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "INSERT INTO cambios (usuario_id, entidad, entidad_id, accion, detalle) VALUES (%s, 'push', %s, 'CREAR', %s)",
            (sesion["usuario_id"], uuid5(ESPACIO, "https://atacante.com/x"), Json(SUB | {"endpoint": "https://atacante.com/x"})),
        )
    llamadas = []
    monkeypatch.setattr(push_service, "webpush", lambda **datos: llamadas.append(datos))
    assert push_service.enviar_avisi() == 0
    assert llamadas == [] and push_service.suscripciones_de(sesion["usuario_id"]) == []


def test_no_se_sigue_una_redireccion(api, vencido, monkeypatch):
    ana, sesion = vencido
    assert api.post("/push/suscripciones", headers=ana, json=SUB).status_code == 200
    visitas = []

    class Desvia(BaseHTTPRequestHandler):
        def do_POST(self):
            visitas.append(self.path)
            self.send_response(302)
            self.send_header("Location", "/interno")
            self.end_headers()

        def do_GET(self):
            visitas.append(self.path)
            self.send_response(200)
            self.end_headers()

        def log_message(self, *_):
            pass

    with HTTPServer(("127.0.0.1", 0), Desvia) as servidor:
        Thread(target=servidor.serve_forever, daemon=True).start()
        monkeypatch.setattr(push_service, "webpush", lambda requests_session, timeout, **_: requests_session.post(
            f"http://127.0.0.1:{servidor.server_port}/push", timeout=timeout))
        assert push_service.enviar_avisi() == 0
        servidor.shutdown()
    assert visitas == ["/push"]
    assert len(push_service.suscripciones_de(sesion["usuario_id"])) == 1  # puede ser pasajero: se reintenta

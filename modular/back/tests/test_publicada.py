import psycopg2
import pytest
from fastapi.testclient import TestClient

from app.database.preparar import preparar
from app.modulos.animales import animales_service
from app.publicada import app


def test_sirve_la_web_y_la_api(tmp_path, monkeypatch):
    (tmp_path / "web").mkdir()
    (tmp_path / "web" / "index.html").write_text("VacApp")
    monkeypatch.chdir(tmp_path)
    publicada = TestClient(app)
    assert publicada.get("/").text == "VacApp"
    assert publicada.get("/animal/7").text == "VacApp"  # una pantalla abierta desde el QR
    assert publicada.get("/no-existe.js").status_code == 404
    assert publicada.get("/api/no-existe").status_code == 404
    assert publicada.get("/api/health").json() == {"estado": "ok"}


def test_cabeceras_de_seguridad(tmp_path, monkeypatch):
    (tmp_path / "web").mkdir()
    (tmp_path / "web" / "index.html").write_text("VacApp")
    monkeypatch.chdir(tmp_path)
    publicada = TestClient(app)
    web, api = publicada.get("/"), publicada.get("/api/health")
    for respuesta in (web, api):
        assert respuesta.headers["Strict-Transport-Security"]
        assert respuesta.headers["X-Content-Type-Options"] == "nosniff"
        assert respuesta.headers["X-Frame-Options"] == "DENY"
    assert "camera=(self)" in web.headers["Permissions-Policy"]  # sin esto no se escanea
    assert "default-src 'self'" in web.headers["Content-Security-Policy"]
    assert "Content-Security-Policy" not in api.headers


@pytest.mark.parametrize("ambiente,archivos,base,visible", [
    ("qa", None, None, True),
    ("produccion", None, None, False),
    # Instancias ya instaladas sin AMBIENTE: APP_URL es de API Gateway (sin vacapp-qa),
    # pero los nombres de S3 y RDS generados por CloudFormation sí llevan la pila.
    (None, "vacapp-qa-Archivos-1A2B3C", "vacapp-qa-Base-XYZ.abc.us-east-1.rds.amazonaws.com", True),
    (None, None, "vacapp-produccion-Base-XYZ.abc.us-east-1.rds.amazonaws.com", False),
    (None, None, None, False),
])
def test_la_documentacion_solo_se_ve_en_qa(tmp_path, monkeypatch, ambiente, archivos, base, visible):
    (tmp_path / "web").mkdir()
    (tmp_path / "web" / "index.html").write_text("VacApp")
    monkeypatch.chdir(tmp_path)
    for nombre, valor in (("AMBIENTE", ambiente), ("ARCHIVOS_S3", archivos)):
        if valor is None:
            monkeypatch.delenv(nombre, raising=False)
        else:
            monkeypatch.setenv(nombre, valor)
    if base:
        monkeypatch.setenv("DATABASE_URL", f"postgresql://vacapp@{base}:5432/vacapp")
    else:
        monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("APP_URL", "https://abc123.execute-api.us-east-1.amazonaws.com")  # no lleva el ambiente
    publicada = TestClient(app)
    for ruta in ("/api/docs", "/api/redoc", "/api/openapi.json"):
        assert publicada.get(ruta).status_code == (200 if visible else 404)
    # En la raíz de la web nunca se publica el esquema
    assert publicada.get("/openapi.json").status_code == 404


@pytest.mark.parametrize("error,mensaje", [
    (ValueError("dato interno"), "El servidor tuvo un problema. Inténtalo otra vez."),
    (psycopg2.OperationalError("la base no responde"), None),  # la app lo toma como sin conexión
])
def test_un_error_inesperado_se_distingue_de_no_tener_conexion(cuenta, monkeypatch, error, mensaje):
    cabeceras, _ = cuenta()

    def falla():
        raise error
    monkeypatch.setattr(animales_service, "get_conn", falla)
    respuesta = TestClient(app, raise_server_exceptions=False).get("/api/animales", headers=cabeceras)
    assert respuesta.status_code == 500
    assert "interno" not in respuesta.text
    assert (respuesta.json()["mensaje"] if respuesta.content else None) == mensaje


def test_preparar_la_base_otra_vez_conserva_los_datos(api, cuenta):
    cabeceras, sesion = cuenta(correo="luis@ejemplo.com")
    preparar()
    assert [u["id"] for u in api.get("/usuarios", headers=cabeceras).json()] == [sesion["usuario_id"]]

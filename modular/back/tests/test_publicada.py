import pytest
from fastapi.testclient import TestClient

from app.database.preparar import preparar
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


@pytest.mark.parametrize("ambiente,url,visible", [
    ("qa", None, True),
    ("produccion", None, False),
    (None, "http://vacapp-qa-1234.us-east-1.elb.amazonaws.com", True),
    (None, "http://vacapp-produccion-1234.us-east-1.elb.amazonaws.com", False),
    (None, None, False),
])
def test_la_documentacion_solo_se_ve_en_qa(tmp_path, monkeypatch, ambiente, url, visible):
    (tmp_path / "web").mkdir()
    (tmp_path / "web" / "index.html").write_text("VacApp")
    monkeypatch.chdir(tmp_path)
    for nombre, valor in (("AMBIENTE", ambiente), ("APP_URL", url)):
        if valor is None:
            monkeypatch.delenv(nombre, raising=False)
        else:
            monkeypatch.setenv(nombre, valor)
    publicada = TestClient(app)
    for ruta in ("/api/docs", "/api/redoc", "/api/openapi.json"):
        assert publicada.get(ruta).status_code == (200 if visible else 404)
    # En la raíz de la web nunca se publica el esquema
    assert publicada.get("/openapi.json").status_code == 404


def test_preparar_la_base_otra_vez_conserva_los_datos(api, cuenta):
    cabeceras, sesion = cuenta(correo="luis@ejemplo.com")
    preparar()
    assert [u["id"] for u in api.get("/usuarios", headers=cabeceras).json()] == [sesion["usuario_id"]]

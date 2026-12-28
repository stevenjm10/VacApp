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


def test_preparar_la_base_otra_vez_conserva_los_datos(api, cuenta):
    cabeceras, sesion = cuenta(correo="luis@ejemplo.com")
    preparar()
    assert [u["id"] for u in api.get("/usuarios", headers=cabeceras).json()] == [sesion["usuario_id"]]

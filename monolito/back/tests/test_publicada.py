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


def test_preparar_la_base_otra_vez_conserva_los_datos(api, cuenta):
    cabeceras, sesion = cuenta(correo="luis@ejemplo.com")
    preparar()
    assert [u["id"] for u in api.get("/usuarios", headers=cabeceras).json()] == [sesion["usuario_id"]]

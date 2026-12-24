import json

from app.contrato import archivo
from app.main import app


def test_el_contrato_esta_al_dia():
    guardado = json.loads(archivo().read_text(encoding="utf-8"))
    assert guardado == app.openapi(), "La API cambió: ejecuta «python -m app.contrato» y sube docs/api/openapi.json"


def test_cada_ruta_dice_que_devuelve():
    for ruta, metodos in app.openapi()["paths"].items():
        for metodo, operacion in metodos.items():
            assert all(c.get("schema") for c in operacion["responses"]["200"]["content"].values()), f"{metodo} {ruta}"


def test_todos_los_errores_tienen_el_mismo_formato(api, cuenta):
    ana, _ = cuenta()
    respuestas = {
        400: api.post("/animales", headers=ana, json={"especie": "bovino"}),
        401: api.get("/animales"),
        404: api.get("/no-existe"),
        422: api.post("/animales", headers=ana, json={"especie": "perro", "arete": "1"}),
    }
    for estado, r in respuestas.items():
        assert r.status_code == estado
        assert set(r.json()) == {"codigo", "mensaje", "campo"}
    assert respuestas[422].json()["campo"] == "especie"

"""Cada ejecución usa una base nueva y la borra al final: no toca tus datos locales."""
import os
import tempfile
import uuid
from pathlib import Path

import psycopg2
import pytest
from fastapi.testclient import TestClient

# La base local de docker compose; hay que definirla antes de importar la app.
os.environ.setdefault("DATABASE_URL", "postgresql://vacapp@127.0.0.1:5432/vacapp")
os.environ.setdefault("PGPASSWORD", "vacapp")
os.environ.setdefault("JWT_SECRET", "solo-para-las-pruebas-no-usar-en-aws")
os.environ["ARCHIVOS_DIR"] = tempfile.mkdtemp()

from app.database import db  # noqa: E402
from app.main import app  # noqa: E402


def _ejecutar(url, sql):
    conn = psycopg2.connect(url)
    conn.autocommit = True  # CREATE y DROP DATABASE no admiten transacción
    try:
        with conn.cursor() as cur:
            cur.execute(sql)
    finally:
        conn.close()


@pytest.fixture(scope="session")
def api():
    servidor = db.DATABASE_URL
    nombre = f"prueba_{uuid.uuid4().hex}"
    _ejecutar(servidor, f"CREATE DATABASE {nombre}")
    db.DATABASE_URL = f"{servidor.rsplit('/', 1)[0]}/{nombre}"
    try:
        _ejecutar(db.DATABASE_URL, Path(db.__file__).with_name("schema.sql").read_text(encoding="utf-8"))
        yield TestClient(app)
    finally:
        db.DATABASE_URL = servidor
        _ejecutar(servidor, f"DROP DATABASE {nombre} WITH (FORCE)")  # quedan conexiones libres


@pytest.fixture
def cuenta(api):
    """Crea una persona y devuelve sus cabeceras y su sesión. Sin codigo_finca, estrena finca."""
    def crear(**datos):
        unico = uuid.uuid4().hex
        if "codigo_finca" not in datos:
            datos.setdefault("finca_nombre", f"Finca {unico}")
        cuerpo = {"nombre": "Ana", "correo": f"{unico}@ejemplo.com", "password": "solo-prueba"} | datos
        r = api.post("/usuarios", json=cuerpo)
        assert r.status_code == 200, r.text
        return {"Authorization": f"Bearer {r.json()['token']}"}, r.json()["sesion"]
    return crear


@pytest.fixture
def subir(api):
    """Sube un archivo y devuelve la respuesta. Por defecto, un audio pequeño."""
    def enviar(persona, datos=b"OggS de prueba", clave=None):
        return api.post("/archivos", headers=persona, files={"archivo": ("a", datos)},
                        data={"clave_idempotencia": clave or str(uuid.uuid4())})
    return enviar

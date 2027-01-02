"""Guarda el contrato de la API en docs/api/openapi.json: python -m app.contrato"""
import json
from pathlib import Path

from app.main import app


def archivo() -> Path:
    docs = next(p / "docs" for p in Path(__file__).resolve().parents if (p / "docs" / "api").is_dir())
    return docs / "api" / "openapi.json"


if __name__ == "__main__":
    texto = json.dumps(app.openapi(), ensure_ascii=False, indent=2) + "\n"
    archivo().write_text(texto, encoding="utf-8", newline="\n")

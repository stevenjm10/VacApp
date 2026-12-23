"""Crea las tablas que falten. Se ejecuta en cada publicación: python -m app.database.preparar"""
from pathlib import Path

from app.database.db import get_conn


def preparar():
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(Path(__file__).with_name("schema.sql").read_text(encoding="utf-8"))


if __name__ == "__main__":
    preparar()

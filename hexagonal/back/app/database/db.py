import os
from contextlib import contextmanager
from queue import Empty, Full, LifoQueue

import psycopg2
from psycopg2.extras import RealDictCursor, register_uuid

DATABASE_URL = os.environ["DATABASE_URL"]  # sin valor por defecto: si falta, la API no arranca
register_uuid()

libres = LifoQueue(maxsize=10)  # abrir una conexión cuesta mucho más que consultar (VAC-50)


def _tomar():
    while True:
        try:
            conn = libres.get_nowait()
        except Empty:
            return psycopg2.connect(DATABASE_URL, cursor_factory=RealDictCursor, tcp_user_timeout=5000)
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")  # la base pudo reiniciarse mientras estaba libre
            return conn
        except psycopg2.Error:
            conn.close()


@contextmanager
def get_conn():
    """Presta una conexión, hace commit al terminar (o rollback si hubo error) y la guarda para la siguiente."""
    conn = _tomar()
    try:
        with conn:
            yield conn
    finally:
        try:
            libres.put_nowait(conn)
        except Full:
            conn.close()

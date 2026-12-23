import os
from contextlib import contextmanager

import psycopg2
from psycopg2.extras import RealDictCursor, register_uuid

DATABASE_URL = os.environ["DATABASE_URL"]  # sin valor por defecto: si falta, la API no arranca
register_uuid()


@contextmanager
def get_conn():
    """Abre una conexión, hace commit al terminar (o rollback si hubo error) y la cierra."""
    conn = psycopg2.connect(DATABASE_URL, cursor_factory=RealDictCursor)
    try:
        with conn:
            yield conn
    finally:
        conn.close()

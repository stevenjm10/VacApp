import os
from contextlib import contextmanager

import psycopg2
from psycopg2.extras import RealDictCursor

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://campovet:campovet@localhost:5432/campovet")


@contextmanager
def get_conn():
    """Abre una conexión, hace commit al terminar (o rollback si hubo error) y la cierra."""
    conn = psycopg2.connect(DATABASE_URL, cursor_factory=RealDictCursor)
    try:
        with conn:
            yield conn
    finally:
        conn.close()

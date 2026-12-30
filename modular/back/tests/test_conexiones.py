import pytest

from app.database.db import get_conn


def _numero(cur):
    cur.execute("SELECT pg_backend_pid() AS n")
    return cur.fetchone()["n"]


def test_reutiliza_la_conexion_sin_arrastrar_un_error(api):
    with pytest.raises(ZeroDivisionError), get_conn() as conn, conn.cursor() as cur:
        primera = _numero(cur)
        cur.execute("CREATE TABLE no_debe_quedar (id int)")
        raise ZeroDivisionError
    with get_conn() as conn, conn.cursor() as cur:
        assert _numero(cur) == primera
        cur.execute("SELECT to_regclass('no_debe_quedar') AS tabla")
        assert cur.fetchone()["tabla"] is None


def test_si_la_base_corta_una_conexion_libre_usa_otra(api):
    with get_conn() as conn, conn.cursor() as cur, get_conn() as otra, otra.cursor() as cur2:
        numeros = {_numero(cur), _numero(cur2)}
        assert len(numeros) == 2  # dos a la vez no comparten conexión
    with get_conn() as conn, conn.cursor() as cur:
        viva = _numero(cur)
        cortadas = numeros - {viva}
        cur.execute("SELECT pg_terminate_backend(n) FROM unnest(%s) AS n", (list(cortadas),))
    with get_conn() as conn, get_conn() as otra, conn.cursor() as cur, otra.cursor() as cur2:
        assert not {_numero(cur), _numero(cur2)} & cortadas

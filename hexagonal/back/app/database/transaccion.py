"""El adaptador de Transaccion: una conexión de PostgreSQL para todos los repositorios que se piden juntos."""
from contextlib import contextmanager
from types import SimpleNamespace

from app.database.db import get_conn


def transaccion(**repositorios):
    """`transaccion(animales=AnimalesPg)` abre con `with abrir() as t:` y usa `t.animales`."""
    @contextmanager
    def abrir():
        with get_conn() as conn, conn.cursor() as cur:
            yield SimpleNamespace(**{nombre: repositorio(cur) for nombre, repositorio in repositorios.items()})
    return abrir

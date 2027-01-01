"""Lo que comun guarda en PostgreSQL. Reciben el cursor para compartir la transacción."""
import json
from decimal import Decimal
from functools import partial

from psycopg2 import sql
from psycopg2.errors import UniqueViolation
from psycopg2.extras import Json
from pydantic_core import to_jsonable_python

from app.comun.nucleo.errores import Conflicto

EN_JSON = partial(json.dumps, default=str)  # fechas y decimales van como texto


class CambiosPg:
    def __init__(self, cur):
        self.cur = cur

    def quien_cambio(self, entidad_id, campos):
        self.cur.execute(
            """SELECT u.nombre FROM cambios c JOIN usuarios u ON u.id = c.usuario_id
               WHERE c.entidad_id = %s AND c.detalle->'despues' ?| %s ORDER BY c.fecha DESC LIMIT 1""",
            (str(entidad_id), campos),
        )
        ultimo = self.cur.fetchone()
        return ultimo and ultimo["nombre"]

    def actualizar(self, entidad, entidad_id, valores):
        """Cada entidad se llama igual que su tabla."""
        consulta = sql.SQL("UPDATE {} SET {} WHERE id = %s RETURNING *").format(
            sql.Identifier(entidad),
            sql.SQL(", ").join(sql.SQL("{} = %s").format(sql.Identifier(campo)) for campo in valores),
        )
        try:
            self.cur.execute(consulta, [*valores.values(), entidad_id])
        except UniqueViolation as error:
            raise Conflicto("Otro registro ya tiene ese dato.") from error
        return self.cur.fetchone()

    def registrar(self, usuario_id, entidad, entidad_id, detalle):
        self.cur.execute(
            "INSERT INTO cambios (usuario_id, entidad, entidad_id, accion, detalle) VALUES (%s, %s, %s, 'ACTUALIZAR', %s)",
            (usuario_id, entidad, entidad_id, Json(detalle, dumps=EN_JSON)),
        )

    def de(self, ids):
        self.cur.execute(
            """SELECT c.entidad, c.entidad_id, c.fecha, c.detalle, u.nombre AS persona
               FROM cambios c JOIN usuarios u ON u.id = c.usuario_id
               WHERE c.entidad_id = ANY(%s::uuid[]) AND c.accion = 'ACTUALIZAR'""",
            ([str(i) for i in ids],),
        )
        return self.cur.fetchall()

    @staticmethod
    def en_pantalla(valor):
        return (float(valor) if isinstance(valor, Decimal) else to_jsonable_python(valor)) or None


class ArchivosPg:
    def __init__(self, cur):
        self.cur = cur

    def guardar(self, usuario_id, tipo, ruta, huella, clave):
        self.cur.execute(
            """INSERT INTO archivos (usuario_id, tipo, url_almacenamiento, hash_integridad, clave_idempotencia)
               VALUES (%s, %s, %s, %s, %s) ON CONFLICT (clave_idempotencia) DO NOTHING RETURNING *""",
            (usuario_id, tipo, ruta, huella, clave),
        )
        return self.cur.fetchone()

    def guardado(self, clave, usuario_id):
        self.cur.execute(
            "SELECT * FROM archivos WHERE clave_idempotencia = %s AND usuario_id = %s", (clave, usuario_id)
        )
        return self.cur.fetchone()

    def ruta(self, archivo_id, finca_id):
        self.cur.execute(
            """SELECT a.url_almacenamiento FROM archivos a JOIN usuarios u ON u.id = a.usuario_id
               WHERE a.id = %s AND u.finca_id = %s""",
            (archivo_id, finca_id),
        )
        archivo = self.cur.fetchone()
        return archivo and archivo["url_almacenamiento"]

    def cuantos(self, tipo, ids, finca_id):
        self.cur.execute(
            """SELECT count(*) AS total FROM archivos a JOIN usuarios u ON u.id = a.usuario_id
               WHERE a.id = ANY(%s::uuid[]) AND a.tipo = %s AND u.finca_id = %s""",
            (ids, tipo, finca_id),
        )
        return self.cur.fetchone()["total"]

    def rutas(self, ids):
        self.cur.execute("SELECT id, url_almacenamiento FROM archivos WHERE id = ANY(%s::uuid[])", (ids,))
        return {fila["id"]: fila["url_almacenamiento"] for fila in self.cur.fetchall()}

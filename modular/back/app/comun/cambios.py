"""Corrige un registro y guarda quién lo cambió, cuándo y qué decía antes (RN-06)."""
import json
from functools import partial

from psycopg2 import sql
from psycopg2.extras import Json

from app.comun.usuarios_service import Sesion

EN_JSON = partial(json.dumps, default=str)  # fechas y decimales van como texto


def corregir(cur, tabla: str, actual: dict, cambios: dict, sesion: Sesion) -> dict:
    """`actual` es la fila bloqueada con FOR UPDATE. Un texto vacío borra el dato."""
    if not cambios:
        return actual
    cur.execute(
        sql.SQL("UPDATE {} SET {} WHERE id = %s RETURNING *").format(
            sql.Identifier(tabla),
            sql.SQL(", ").join(sql.SQL("{} = %s").format(sql.Identifier(campo)) for campo in cambios),
        ),
        [valor or None for valor in cambios.values()] + [actual["id"]],
    )
    nuevo = cur.fetchone()
    # Se compara lo guardado, no lo enviado: reenviar lo mismo no cuenta como cambio
    distintos = [campo for campo in cambios if nuevo[campo] != actual[campo]]
    if distintos:
        detalle = {"antes": {c: actual[c] for c in distintos}, "despues": {c: nuevo[c] for c in distintos}}
        cur.execute(
            "INSERT INTO cambios (usuario_id, entidad, entidad_id, accion, detalle) VALUES (%s, %s, %s, 'ACTUALIZAR', %s)",
            (sesion.usuario_id, tabla, actual["id"], Json(detalle, dumps=EN_JSON)),
        )
    return actual | nuevo


def correcciones(cur, ids: list) -> list[dict]:
    """Quién corrigió esos registros, cuándo y qué decían antes."""
    cur.execute(
        """SELECT c.entidad, c.entidad_id, c.fecha, c.detalle, u.nombre AS persona
           FROM cambios c JOIN usuarios u ON u.id = c.usuario_id
           WHERE c.entidad_id = ANY(%s::uuid[]) AND c.accion = 'ACTUALIZAR'""",
        ([str(i) for i in ids],),
    )
    return cur.fetchall()

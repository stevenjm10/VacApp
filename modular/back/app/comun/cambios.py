"""Corrige un registro y guarda quién lo cambió, cuándo y qué decía antes (RN-06)."""
import json
from decimal import Decimal
from functools import partial

from fastapi import HTTPException
from psycopg2 import sql
from psycopg2.extras import Json
from pydantic import BaseModel, Field
from pydantic_core import to_jsonable_python

from app.comun.usuarios_service import Sesion

EN_JSON = partial(json.dumps, default=str)  # fechas y decimales van como texto


class Correccion(BaseModel):
    """Base de las correcciones: `visto` permite avisar si otra persona cambió lo mismo (VAC-32)."""
    visto: dict[str, str | float | None] = Field(
        {}, description="Lo que decía cada campo al abrirlo, tal como lo dio la API. Si ya dice otra cosa, responde 412"
    )

    def cambios(self) -> dict:
        return self.model_dump(exclude_unset=True, exclude={"visto"})


def _en_pantalla(valor):
    """El valor como lo recibe la app, para compararlo con lo que la persona vio."""
    return (float(valor) if isinstance(valor, Decimal) else to_jsonable_python(valor)) or None


def exigir_vigente(cur, actual: dict, cambios: dict, visto: dict):
    """Rechaza la corrección si otra persona ya cambió esos mismos campos. `actual` es la fila bloqueada."""
    pisados = [
        campo for campo, valor in cambios.items()
        if campo in visto and _en_pantalla(actual[campo]) not in (_en_pantalla(visto[campo]), _en_pantalla(valor))
    ]
    if not pisados:
        return
    cur.execute(
        """SELECT u.nombre FROM cambios c JOIN usuarios u ON u.id = c.usuario_id
           WHERE c.entidad_id = %s AND c.detalle->'despues' ?| %s ORDER BY c.fecha DESC LIMIT 1""",
        (str(actual["id"]), pisados),
    )
    ultimo = cur.fetchone()
    raise HTTPException(412, f"{ultimo['nombre'] if ultimo else 'Otra persona'} cambió esto mientras lo corregías.")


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

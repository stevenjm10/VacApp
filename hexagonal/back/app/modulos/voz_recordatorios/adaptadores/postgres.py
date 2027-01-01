"""Los dictados y recordatorios guardados en PostgreSQL. Reciben el cursor para compartir la transacción."""
from uuid import UUID, uuid5

from psycopg2.extras import Json


class DictadosPg:
    def __init__(self, cur):
        self.cur = cur

    def guardar(self, dictado, usuario_id):
        self.cur.execute(
            """INSERT INTO dictados (animal_id, usuario_id, referencia_audio, transcripcion_cruda, estado, clave_idempotencia)
               VALUES (%s, %s, %s, %s, 'TRANSCRITO', %s)
               ON CONFLICT (clave_idempotencia) DO UPDATE SET clave_idempotencia = EXCLUDED.clave_idempotencia
                   WHERE dictados.usuario_id = EXCLUDED.usuario_id
               RETURNING *""",
            (dictado.animal_id, usuario_id, str(dictado.referencia_audio), dictado.texto, dictado.clave_idempotencia),
        )
        return self.cur.fetchone()

    def es_de_la_finca(self, dictado_id, animal_id, finca_id):
        """Si el dictado es de ese animal y lo grabó alguien de la finca."""
        self.cur.execute(
            """SELECT 1 FROM dictados d
               JOIN usuarios u ON u.id = d.usuario_id
               WHERE d.id = %s AND d.animal_id = %s AND u.finca_id = %s""",
            (dictado_id, animal_id, finca_id),
        )
        return self.cur.fetchone() is not None

    def es_del_animal(self, dictado_id, animal_id):
        self.cur.execute("SELECT 1 FROM dictados WHERE id = %s AND animal_id = %s", (dictado_id, animal_id))
        return self.cur.fetchone() is not None


CAMPOS = """r.id, r.animal_id, r.tipo, r.descripcion, r.completado IS NOT NULL AS completado, r.repeticion,
    (r.vence AT TIME ZONE 'UTC')::date AS vence
    FROM recordatorios r"""
# Se guarda a mediodía UTC para que el día no cambie con la zona horaria
INSERTAR = """INSERT INTO recordatorios (id, animal_id, usuario_id, tipo, descripcion, vence, repeticion)
    VALUES (%s, %s, %s, %s, %s, (%s::date + TIME '12:00') AT TIME ZONE 'UTC', %s)"""


def _leer(fila):
    """La repetición se guarda junta: «15 dias»."""
    cantidad, unidad = fila["repeticion"].split() if fila["repeticion"] else (None, None)
    return fila | {"repetir_cantidad": int(cantidad) if cantidad else None, "repetir_unidad": unidad}


def _valores(r, usuario_id):
    repeticion = f"{r.repetir_cantidad} {r.repetir_unidad}" if r.repetir_cantidad else None
    return r.id, r.animal_id, usuario_id, r.tipo, r.descripcion, r.vence, repeticion


class RecordatoriosPg:
    def __init__(self, cur):
        self.cur = cur

    def guardar(self, recordatorio, usuario_id):
        self.cur.execute(
            INSERTAR + """ ON CONFLICT (id) DO UPDATE SET id = EXCLUDED.id
                   WHERE recordatorios.usuario_id = EXCLUDED.usuario_id
               RETURNING id""",
            _valores(recordatorio, usuario_id),
        )
        return self.cur.fetchone() is not None

    def guardar_siguiente(self, recordatorio, usuario_id):
        self.cur.execute(INSERTAR + " ON CONFLICT (id) DO NOTHING", _valores(recordatorio, usuario_id))

    def de_animales(self, animal_ids):
        self.cur.execute(
            f"""(SELECT {CAMPOS} WHERE r.animal_id = ANY(%(animales)s) AND r.completado IS NULL ORDER BY r.vence)
                UNION ALL
                (SELECT {CAMPOS} WHERE r.animal_id = ANY(%(animales)s) AND r.completado IS NOT NULL ORDER BY r.completado DESC LIMIT 10)""",
            {"animales": animal_ids},
        )
        return [_leer(fila) for fila in self.cur.fetchall()]

    def para_cambiar(self, recordatorio_id):
        self.cur.execute(f"SELECT {CAMPOS} WHERE r.id = %s FOR UPDATE OF r", (recordatorio_id,))
        fila = self.cur.fetchone()
        return fila and _leer(fila)

    def marcar(self, recordatorio_id, completado):
        self.cur.execute(
            "UPDATE recordatorios SET completado = CASE WHEN %s THEN COALESCE(completado, now()) END WHERE id = %s",
            (completado, recordatorio_id),
        )

    def esta_completado(self, recordatorio_id):
        self.cur.execute("SELECT completado IS NOT NULL AS hecho FROM recordatorios WHERE id = %s", (recordatorio_id,))
        fila = self.cur.fetchone()
        return bool(fila and fila["hecho"])

    def borrar(self, recordatorio_id):
        self.cur.execute("DELETE FROM recordatorios WHERE id = %s", (recordatorio_id,))

    def cumplidos(self, finca_id, desde, hasta):
        """Los completados en el periodo, para el reporte (VAC-19)."""
        self.cur.execute(
            """SELECT r.id, r.animal_id, r.tipo, r.descripcion, r.completado
               FROM recordatorios r JOIN usuarios u ON u.id = r.usuario_id
               WHERE u.finca_id = %s AND r.completado::date BETWEEN %s AND %s
               ORDER BY r.completado""",
            (finca_id, desde, hasta),
        )
        return self.cur.fetchall()

    def vencidos(self):
        """Se compara con la hora exacta; los de hace más de un día ya no se avisan."""
        self.cur.execute(
            """SELECT r.id, r.usuario_id, r.animal_id, r.tipo, r.descripcion,
                      u.finca_id, (r.vence AT TIME ZONE 'UTC')::date AS vence
               FROM recordatorios r JOIN usuarios u ON u.id = r.usuario_id
               WHERE r.completado IS NULL AND r.vence <= now()
                 AND r.vence > now() - interval '1 day'
               ORDER BY r.vence"""
        )
        return self.cur.fetchall()


ESPACIO = UUID("6ba7b811-9dad-11d1-80b4-00c04fd430c8")


class AvisosPg:
    """Los teléfonos suscritos y los avisos enviados van en `cambios`, sin tablas nuevas (VAC-24)."""

    def __init__(self, cur):
        self.cur = cur

    def suscribir(self, usuario_id, suscripcion):
        self.olvidar(suscripcion["endpoint"])
        self.cur.execute(
            """INSERT INTO cambios (usuario_id, entidad, entidad_id, accion, detalle)
               VALUES (%s, 'push', %s, 'CREAR', %s)""",
            (usuario_id, uuid5(ESPACIO, suscripcion["endpoint"]), Json(suscripcion)),
        )

    def quitar(self, usuario_id, endpoint):
        self.cur.execute(
            "DELETE FROM cambios WHERE entidad = 'push' AND usuario_id = %s AND detalle->>'endpoint' = %s",
            (usuario_id, endpoint),
        )

    def olvidar(self, endpoint):
        self.cur.execute("DELETE FROM cambios WHERE entidad = 'push' AND entidad_id = %s", (uuid5(ESPACIO, endpoint),))

    def suscripciones(self, usuario_id):
        self.cur.execute(
            "SELECT detalle FROM cambios WHERE entidad = 'push' AND usuario_id = %s ORDER BY fecha DESC",
            (usuario_id,),
        )
        return [fila["detalle"] for fila in self.cur.fetchall()]

    def ya_avisado(self, usuario_id, recordatorio_id, vence):
        self.cur.execute(
            """SELECT 1 FROM cambios WHERE entidad = 'avisos_push' AND usuario_id = %s
               AND entidad_id = %s""",
            (usuario_id, uuid5(ESPACIO, f"{recordatorio_id}:{vence}")),
        )
        return self.cur.fetchone() is not None

    def anotar(self, usuario_id, recordatorio_id, vence):
        self.cur.execute(
            """INSERT INTO cambios (usuario_id, entidad, entidad_id, accion, detalle)
               VALUES (%s, 'avisos_push', %s, 'CREAR', %s) ON CONFLICT DO NOTHING""",
            (usuario_id, uuid5(ESPACIO, f"{recordatorio_id}:{vence}"), Json({"recordatorio_id": str(recordatorio_id)})),
        )

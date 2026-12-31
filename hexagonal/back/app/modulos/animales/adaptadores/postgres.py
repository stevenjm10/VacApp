"""Animales, novedades y aplicaciones en PostgreSQL. Reciben el cursor para compartir la transacción."""
from psycopg2.errors import UniqueViolation

from app.comun.nucleo.errores import Conflicto


class AnimalesPg:
    def __init__(self, cur):
        self.cur = cur

    def _uno(self, sql, params):
        self.cur.execute(sql, params)
        return self.cur.fetchone()

    def especie(self, animal_id, finca_id):
        animal = self._uno("SELECT especie FROM animales WHERE id = %s AND finca_id = %s", (animal_id, finca_id))
        return animal and animal["especie"]

    def de_la_finca(self, finca_id):
        self.cur.execute(
            "SELECT id, nombre, arete, lote FROM animales WHERE finca_id = %s ORDER BY creado_en", (finca_id,)
        )
        return self.cur.fetchall()

    def existe_arete(self, arete, finca_id):
        return self._uno(
            "SELECT 1 FROM animales WHERE finca_id = %s AND UPPER(BTRIM(arete)) = UPPER(BTRIM(%s)) AND arete IS NOT NULL AND BTRIM(arete) <> ''",
            (finca_id, arete),
        ) is not None

    def guardar(self, a, qr, usuario_id, finca_id):
        try:
            return self._uno(
                """INSERT INTO animales (finca_id, usuario_id, qr, nombre, especie, arete, lote, cantidad, raza, sexo, nacimiento,
                                         ultimo_peso_real_kg)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING *""",
                (finca_id, usuario_id, qr, a.nombre, a.especie, a.arete or None, a.lote or None,
                 a.cantidad, a.raza, a.sexo, a.nacimiento, a.peso_real_kg),
            )
        except UniqueViolation as error:  # dos registros del mismo arete a la vez
            raise Conflicto("Ya existe un animal con ese arete.") from error

    def para_cambiar(self, animal_id, finca_id):
        return self._uno("SELECT * FROM animales WHERE id = %s AND finca_id = %s FOR UPDATE", (animal_id, finca_id))

    def inventario(self, finca_id, especie):
        sql = "SELECT * FROM animales WHERE finca_id = %s"
        params = [finca_id]
        if especie:
            sql += " AND especie = %s"
            params.append(especie)
        self.cur.execute(sql + " ORDER BY creado_en", params)
        return self.cur.fetchall()

    def registros(self, animal_id, finca_id):
        self.cur.execute(
            """SELECT r.id, r.registro, r.fecha, u.nombre AS persona
               FROM (
                   SELECT id, usuario_id, creado_en AS fecha, 'Datos del animal' AS registro
                     FROM animales WHERE id = %(id)s AND finca_id = %(finca)s
                   UNION ALL
                   SELECT id, usuario_id, COALESCE(creado_en, fecha), 'Novedad: ' || nota
                     FROM novedades WHERE animal_id = %(id)s
                   UNION ALL
                   SELECT id, usuario_id, fecha, 'Aplicación: ' || producto
                     FROM aplicaciones WHERE animal_id = %(id)s
               ) r JOIN usuarios u ON u.id = r.usuario_id
               WHERE EXISTS (SELECT 1 FROM animales WHERE id = %(id)s AND finca_id = %(finca)s)""",
            {"id": str(animal_id), "finca": str(finca_id)},
        )
        return self.cur.fetchall()

    def qr(self, animal_id, finca_id):
        animal = self._uno("SELECT qr FROM animales WHERE id = %s AND finca_id = %s", (animal_id, finca_id))
        return animal and animal["qr"]

    def por_qr(self, codigo, finca_id):
        return self._uno("SELECT * FROM animales WHERE qr = %s AND finca_id = %s", (str(codigo), finca_id))

    def ficha(self, animal_id, finca_id):
        return self._uno(
            """SELECT a.*, f.nombre AS finca, f.direccion, f.ciudad, u.nombre AS registrado_por
               FROM animales a JOIN fincas f ON f.id = a.finca_id JOIN usuarios u ON u.id = a.usuario_id
               WHERE a.id = %s AND a.finca_id = %s""",
            (animal_id, finca_id),
        )

    def poner_ultimo_peso(self, animal_id):
        self.cur.execute(
            """UPDATE animales SET ultimo_peso_real_kg = (
                   SELECT peso_real_kg FROM novedades WHERE animal_id = %s AND peso_real_kg IS NOT NULL
                   ORDER BY fecha DESC LIMIT 1)
               WHERE id = %s""",
            (animal_id, animal_id),
        )


NOVEDAD = """SELECT n.*, u.nombre AS registrada_por,
            ARRAY(SELECT archivo_id FROM novedad_archivos WHERE novedad_id = n.id) AS fotos
          FROM novedades n JOIN usuarios u ON u.id = n.usuario_id
          WHERE u.finca_id = %s"""


class NovedadesPg:
    def __init__(self, cur):
        self.cur = cur

    def guardar(self, n, origen, usuario_id):
        self.cur.execute(
            """INSERT INTO novedades (usuario_id, animal_id, dictado_id, origen, fecha, nota, peso_real_kg,
                                      alimentacion, clave_idempotencia, motivo_sin_foto)
               VALUES (%s, %s, %s, %s, COALESCE(%s::date, now()), %s, %s, %s, %s, %s)
               ON CONFLICT (clave_idempotencia) DO UPDATE SET clave_idempotencia = EXCLUDED.clave_idempotencia
                   WHERE novedades.usuario_id = EXCLUDED.usuario_id
               RETURNING *""",
            (usuario_id, n.animal_id, n.dictado_id, origen, n.fecha, n.nota, n.peso_real_kg,
             n.alimentacion, n.clave_idempotencia, n.motivo_sin_foto),
        )
        if novedad := self.cur.fetchone():
            self.cur.executemany(
                "INSERT INTO novedad_archivos (novedad_id, archivo_id) VALUES (%s, %s) ON CONFLICT DO NOTHING",
                [(novedad["id"], foto) for foto in n.fotos],
            )
        return novedad

    def para_cambiar(self, novedad_id, finca_id):
        self.cur.execute(NOVEDAD + " AND n.id = %s FOR UPDATE OF n", (finca_id, novedad_id))
        return self.cur.fetchone()

    def entre(self, finca_id, desde, hasta, animal_id):
        sql = NOVEDAD + " AND n.fecha::date BETWEEN %s AND %s"
        params = [finca_id, desde, hasta]
        if animal_id:
            sql += " AND n.animal_id = %s"
            params.append(animal_id)
        self.cur.execute(sql + " ORDER BY n.fecha", params)
        return self.cur.fetchall()


FOTOS = "ARRAY(SELECT archivo_id FROM aplicacion_archivos WHERE aplicacion_id = t.id) AS fotos"
CON_ANIMAL = f"""SELECT t.*, {FOTOS}, a.nombre, a.especie, a.arete, a.lote FROM aplicaciones t
    JOIN animales a ON a.id = t.animal_id
    WHERE a.finca_id = %s"""


class AplicacionesPg:
    def __init__(self, cur):
        self.cur = cur

    def guardar(self, a, usuario_id):
        self.cur.execute(
            """INSERT INTO aplicaciones (animal_id, usuario_id, clave_idempotencia, dictado_id, tipo, producto, dosis,
                   frecuencia_cantidad, frecuencia_unidad, fecha_inicio, fecha_fin, indicado_por, notas, motivo_sin_foto)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
               ON CONFLICT (clave_idempotencia) DO UPDATE SET clave_idempotencia = EXCLUDED.clave_idempotencia
                   WHERE aplicaciones.usuario_id = EXCLUDED.usuario_id
               RETURNING *""",
            (a.animal_id, usuario_id, a.clave_idempotencia, a.dictado_id, a.tipo, a.producto, a.dosis,
             a.frecuencia_cantidad, a.frecuencia_unidad, a.fecha_inicio, a.fecha_fin, a.indicado_por, a.notas,
             a.motivo_sin_foto),
        )
        if aplicacion := self.cur.fetchone():
            self.cur.executemany(
                "INSERT INTO aplicacion_archivos (aplicacion_id, archivo_id) VALUES (%s, %s) ON CONFLICT DO NOTHING",
                [(aplicacion["id"], foto) for foto in a.fotos],
            )
        return aplicacion

    def para_cambiar(self, aplicacion_id, finca_id):
        self.cur.execute(
            f"""SELECT t.*, {FOTOS} FROM aplicaciones t JOIN animales a ON a.id = t.animal_id
                WHERE t.id = %s AND a.finca_id = %s FOR UPDATE OF t""",
            (aplicacion_id, finca_id),
        )
        return self.cur.fetchone()

    def de_animal(self, animal_id):
        self.cur.execute(
            f"SELECT t.*, {FOTOS} FROM aplicaciones t WHERE animal_id = %s ORDER BY fecha_inicio DESC, fecha DESC",
            (animal_id,),
        )
        return self.cur.fetchall()

    def entre(self, finca_id, desde, hasta):
        self.cur.execute(
            CON_ANIMAL + """ AND t.fecha_inicio <= %s AND COALESCE(t.fecha_fin, t.fecha_inicio) >= %s
               ORDER BY t.fecha_inicio""",
            (finca_id, hasta, desde),
        )
        return self.cur.fetchall()

    def activas(self, finca_id):
        self.cur.execute(
            CON_ANIMAL + """ AND t.fecha_inicio <= CURRENT_DATE
                 AND (t.fecha_fin >= CURRENT_DATE OR (t.fecha_fin IS NULL AND t.frecuencia_cantidad IS NOT NULL))
               ORDER BY t.fecha_fin""",
            (finca_id,),
        )
        return self.cur.fetchall()

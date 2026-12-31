"""Los análisis guardados en PostgreSQL."""
LEER = """SELECT e.*, u.nombre AS analizado_por,
            ARRAY(SELECT archivo_id FROM estimacion_archivos WHERE estimacion_id = e.id ORDER BY orden_angulo) AS fotos
          FROM estimaciones e JOIN usuarios u ON u.id = e.usuario_id
          WHERE e.tipo = 'SALUD' AND u.finca_id = %s"""


class AnalisisPg:
    def __init__(self, cur):
        self.cur = cur

    def guardado(self, finca_id, clave):
        self.cur.execute(LEER + " AND e.clave_idempotencia = %s", (finca_id, clave))
        return self.cur.fetchone()

    def guardar(self, pedido, usuario_id, nivel, valor, modelo):
        self.cur.execute(
            """INSERT INTO estimaciones
                   (animal_id, nombre, usuario_id, tipo, nivel, valor, modelo, senales, clave_idempotencia)
               VALUES (%s, %s, %s, 'SALUD', %s, %s, %s, %s, %s)
               ON CONFLICT (clave_idempotencia) DO NOTHING RETURNING id""",
            (pedido.animal_id, pedido.nombre, usuario_id, nivel, valor, modelo, pedido.senales, pedido.clave_idempotencia),
        )
        if nuevo := self.cur.fetchone():
            self.cur.executemany(
                "INSERT INTO estimacion_archivos (estimacion_id, archivo_id, orden_angulo) VALUES (%s, %s, %s)",
                [(nuevo["id"], foto, orden) for orden, foto in enumerate(pedido.fotos, 1)],
            )

    def del_animal(self, finca_id, animal_id):
        self.cur.execute(
            LEER + " AND e.animal_id IS NOT DISTINCT FROM %s ORDER BY e.creado_en DESC", (finca_id, animal_id)
        )
        return self.cur.fetchall()

    def entre(self, finca_id, desde, hasta):
        self.cur.execute(
            LEER + " AND e.animal_id IS NOT NULL AND e.creado_en::date BETWEEN %s AND %s ORDER BY e.creado_en DESC",
            (finca_id, desde, hasta),
        )
        return self.cur.fetchall()

    def pasar_a_la_finca(self, finca_id, nombre, animal_id):
        self.cur.execute(
            """UPDATE estimaciones e SET animal_id = %s FROM usuarios u
               WHERE u.id = e.usuario_id AND u.finca_id = %s AND e.animal_id IS NULL AND e.nombre = %s""",
            (animal_id, finca_id, nombre),
        )

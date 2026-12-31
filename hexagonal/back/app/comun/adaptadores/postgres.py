"""Lo que comun guarda en PostgreSQL. Reciben el cursor para compartir la transacción."""


class ArchivosPg:
    def __init__(self, cur):
        self.cur = cur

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

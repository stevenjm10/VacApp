"""Los animales guardados en PostgreSQL. Recibe el cursor para compartir la transacción."""


class AnimalesPg:
    def __init__(self, cur):
        self.cur = cur

    def especie(self, animal_id, finca_id):
        """None si no existe o es de otra finca."""
        self.cur.execute("SELECT especie FROM animales WHERE id = %s AND finca_id = %s", (animal_id, finca_id))
        animal = self.cur.fetchone()
        return animal and animal["especie"]

    def de_la_finca(self, finca_id):
        self.cur.execute(
            "SELECT id, nombre, arete, lote FROM animales WHERE finca_id = %s ORDER BY creado_en", (finca_id,)
        )
        return self.cur.fetchall()

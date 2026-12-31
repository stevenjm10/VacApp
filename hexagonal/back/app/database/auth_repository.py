from psycopg2.extras import Json

USUARIO = "SELECT u.*, f.nombre AS finca_nombre FROM usuarios u JOIN fincas f ON f.id = u.finca_id WHERE "


class AuthRepositoryPg:
    """Implementa AuthRepository. Recibe el cursor para que todo el registro sea una sola transacción."""

    def __init__(self, cur):
        self.cur = cur

    def _uno(self, sql, params):
        self.cur.execute(sql, params)
        return self.cur.fetchone()

    def get_finca_by_id(self, finca_id):
        return self._uno("SELECT * FROM fincas WHERE id = %s", (finca_id,))

    def get_finca_by_nombre_normalizado(self, nombre_normalizado):
        return self._uno("SELECT * FROM fincas WHERE nombre_normalizado = %s", (nombre_normalizado,))

    def create_finca(self, *, nombre, nombre_normalizado, ciudad=None, direccion=None):
        return self._uno(
            """INSERT INTO fincas (nombre, nombre_normalizado, ciudad, direccion)
               VALUES (%s, %s, %s, %s) RETURNING *""",
            (nombre, nombre_normalizado, ciudad, direccion),
        )

    def get_usuario_by_correo(self, correo_norm):
        return self._uno(USUARIO + "u.correo = %s", (correo_norm,))

    def get_usuario_by_telefono(self, telefono_norm):
        return self._uno(USUARIO + "u.telefono = %s", (telefono_norm,))

    def get_usuario_by_id(self, usuario_id):
        return self._uno(USUARIO + "u.id = %s", (usuario_id,))

    def create_usuario(self, *, finca_id, nombre, correo, telefono, clave_hash):
        return self._uno(
            """INSERT INTO usuarios (finca_id, nombre, correo, telefono, clave_hash)
               VALUES (%s, %s, %s, %s, %s) RETURNING *""",
            (finca_id, nombre, correo, telefono, clave_hash),
        )

    def registrar_cambio(self, *, usuario_id, entidad, entidad_id, accion, detalle=None):
        self.cur.execute(
            "INSERT INTO cambios (usuario_id, entidad, entidad_id, accion, detalle) VALUES (%s, %s, %s, %s, %s)",
            (usuario_id, entidad, entidad_id, accion, Json(detalle)),
        )

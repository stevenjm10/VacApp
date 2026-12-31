"""Recuperar la contraseña con un enlace por correo (VAC-72)."""
import logging
from datetime import datetime, timedelta, timezone
from uuid import UUID

import jwt

from app.comun.nucleo.auth_service import JWT_SECRET, _hash_password, normalizar_correo
from app.comun.nucleo.cuentas_service import Repos
from app.comun.nucleo.errores import DatosInvalidos, SinConfigurar
from app.comun.nucleo.puertos import Correo, Transaccion

registro = logging.getLogger(__name__)

MINUTOS = 30
RESPUESTA = "Si ese correo tiene una cuenta, te enviamos un enlace. Vence en 30 minutos."
ENLACE_MALO = "Este enlace ya no sirve. Pide uno nuevo."
TEXTO = """Hola, {nombre}:

Pidieron cambiar la contraseña de tu cuenta de VacApp. Ábrelo para elegir una nueva:

{enlace}

Vence en 30 minutos y sirve una sola vez. Si no fuiste tú, no hagas nada: tu contraseña sigue igual.
"""


def _firma(clave_hash: str) -> str:
    """Se firma con la contraseña actual: al cambiarla, todos sus enlaces dejan de servir sin guardarlos."""
    return JWT_SECRET + clave_hash


def crear_token(usuario: dict) -> str:
    vence = datetime.now(timezone.utc) + timedelta(minutes=MINUTOS)
    # kid dice de quién es, para saber con qué firma comprobarlo
    return jwt.encode({"exp": vence}, _firma(usuario["clave_hash"]), algorithm="HS256", headers={"kid": str(usuario["id"])})


class RecuperacionService:
    def __init__(self, transaccion: Transaccion[Repos], correo: Correo):
        self.transaccion = transaccion
        self.correo = correo

    def exigir_correo(self) -> None:
        if not self.correo.configurado():
            raise SinConfigurar("Todavía no podemos enviar correos. Inténtalo más tarde.")

    def enviar_enlace(self, direccion: str) -> None:
        """Después de responder: así ni el texto ni la demora revelan si el correo tiene una cuenta."""
        try:
            with self.transaccion() as t:
                usuario = t.cuentas.get_usuario_by_correo(normalizar_correo(direccion))
                if not usuario:
                    return
                t.cuentas.apartar(usuario["id"])  # uno a la vez
                if t.cuentas.pidio_enlace_hace_poco(usuario["id"]):  # nadie puede llenarle el correo a otra persona
                    return
                t.cuentas.registrar_cambio(
                    usuario_id=usuario["id"], entidad="recuperaciones", entidad_id=usuario["id"], accion="CREAR"
                )
            # Va después de #: el navegador no lo manda al servidor y no queda en sus registros
            enlace = f"{self.correo.direccion_web()}/recuperar#{crear_token(usuario)}"
            self.correo.enviar(usuario["correo"], "Cambia tu contraseña de VacApp", TEXTO.format(nombre=usuario["nombre"], enlace=enlace))
        except Exception:
            registro.exception("No se pudo enviar el enlace de recuperación")

    def cambiar_clave(self, token: str, password: str) -> None:
        """Cambia la contraseña con el enlace del correo, que desde ese momento deja de servir."""
        with self.transaccion() as t:
            try:
                usuario = t.cuentas.get_usuario_by_id(UUID(jwt.get_unverified_header(token)["kid"]))
                jwt.decode(token, _firma(usuario["clave_hash"]), algorithms=["HS256"], options={"require": ["exp"]})
            except (jwt.PyJWTError, KeyError, TypeError, ValueError, AttributeError):
                raise DatosInvalidos(ENLACE_MALO) from None
            if not t.cuentas.cambiar_clave(usuario["id"], _hash_password(password), usuario["clave_hash"]):
                raise DatosInvalidos(ENLACE_MALO)  # dos usos del mismo enlace a la vez
            t.cuentas.registrar_cambio(
                usuario_id=usuario["id"], entidad="usuarios", entidad_id=usuario["id"], accion="ACTUALIZAR",
                detalle={"clave": "cambiada con un enlace"},
            )

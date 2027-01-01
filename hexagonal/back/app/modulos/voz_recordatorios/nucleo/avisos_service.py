"""Avisar en el teléfono cuando llega la hora de un recordatorio (VAC-24)."""
import logging
import re
from dataclasses import asdict, dataclass
from uuid import UUID

from app.comun.nucleo.auth_service import SesionFinca
from app.comun.nucleo.errores import DatosInvalidos, NoEncontrado, ServicioExterno, SinConfigurar
from app.comun.nucleo.puertos import Transaccion
from app.modulos.voz_recordatorios.nucleo.puertos import Mensajero, Repos
from app.modulos.voz_recordatorios.nucleo.recordatorios_service import con_animal

registro = logging.getLogger(__name__)

# Chrome, Firefox, Safari y Edge. Sin esta lista, cualquier cuenta haría que el servidor llame a donde quiera.
# Se compara el texto completo: separar la dirección no sirve, porque no todos los programas la leen igual.
SERVICIO_PUSH = re.compile(
    r"https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com"
    r"|([a-z0-9-]+\.)+(push\.apple|notify\.windows)\.com)/\S+"
)


@dataclass(frozen=True)
class Suscripcion:
    """El teléfono al que se avisa; los tres datos los da su navegador."""
    endpoint: str
    p256dh: str
    auth: str


def _mensaje(recordatorio: dict) -> dict:
    animal = recordatorio["animal"]
    return {
        "titulo": f"Recordatorio: {recordatorio['descripcion']}",
        "cuerpo": f"Toca para verlo de {animal}." if animal else "Toca para verlo.",
        "url": f"/recordatorios?ver={recordatorio['id']}",
        "tag": str(recordatorio["id"]),
    }


class AvisosService:
    def __init__(self, transaccion: Transaccion[Repos], mensajero: Mensajero):
        self.transaccion = transaccion
        self.mensajero = mensajero

    def clave_publica(self) -> str:
        llave = self.mensajero.clave_publica()
        if not llave:
            raise SinConfigurar("Los avisos aún no están configurados en el servidor.")
        return llave

    def suscribir(self, suscripcion: Suscripcion, sesion: SesionFinca) -> None:
        if not SERVICIO_PUSH.fullmatch(suscripcion.endpoint):
            raise DatosInvalidos("Este navegador no permite avisos con la app cerrada.")
        with self.transaccion() as t:
            t.avisos.suscribir(sesion.usuario_id, asdict(suscripcion))

    def quitar(self, endpoint: str, sesion: SesionFinca) -> None:
        with self.transaccion() as t:
            t.avisos.quitar(sesion.usuario_id, endpoint)

    def suscripciones_de(self, usuario_id: UUID) -> list[dict]:
        with self.transaccion() as t:
            return t.avisos.suscripciones(usuario_id)

    def enviar(self) -> int:
        """Avisa una sola vez de cada recordatorio vencido. Devuelve de cuántos avisó."""
        if not self.mensajero.configurado():
            registro.warning("Sin claves VAPID: no se envían avisos push")
            return 0
        return sum(self._avisar(recordatorio) for recordatorio in self._vencidos())

    def _vencidos(self) -> list[dict]:
        with self.transaccion() as t:
            vencidos = t.recordatorios.vencidos()
            animales = {a["id"]: a for finca in {r["finca_id"] for r in vencidos} for a in t.animales.de_la_finca(finca)}
        return [con_animal(r, animales) for r in vencidos]

    def _avisar(self, recordatorio: dict) -> bool:
        aviso = recordatorio["usuario_id"], recordatorio["id"], recordatorio["vence"]
        with self.transaccion() as t:
            suscripciones = [] if t.avisos.ya_avisado(*aviso) else t.avisos.suscripciones(recordatorio["usuario_id"])
        llego, caidas = False, []
        for suscripcion in suscripciones:  # sin conexión abierta: cada envío puede tardar
            if not SERVICIO_PUSH.fullmatch(suscripcion["endpoint"]):  # guardada antes de que hubiera lista
                caidas.append(suscripcion["endpoint"])
                continue
            try:
                self.mensajero.enviar(suscripcion, _mensaje(recordatorio))
                llego = True
            except NoEncontrado:
                caidas.append(suscripcion["endpoint"])
            except ServicioExterno as error:
                registro.warning("No se pudo enviar el aviso push: %s", error)
        if llego or caidas:
            with self.transaccion() as t:
                for endpoint in caidas:
                    t.avisos.olvidar(endpoint)
                if llego:
                    t.avisos.anotar(*aviso)
        return llego

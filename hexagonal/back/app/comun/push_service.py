"""Web Push: el adaptador que entrega los avisos, y el comando que los envía (VAC-24).

AWS ejecuta `python -m app.comun.push_service` cada minuto (infra/en-instancia.sh). Por eso está en esta ruta,
que es la misma en `modular`, y no en `adaptadores/`.
"""
import json
import os

from pywebpush import WebPushException, webpush
from requests import RequestException, Session

from app.comun.nucleo.errores import NoEncontrado, ServicioExterno
from app.modulos import animales, voz_recordatorios


class WebPush:
    def __init__(self):
        self.http = Session()
        self.http.max_redirects = 0  # una redirección llevaría la llamada fuera de los servicios conocidos

    def configurado(self):
        return all(os.environ.get(k) for k in ("VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"))

    def clave_publica(self):
        return os.environ.get("VAPID_PUBLIC_KEY")

    def enviar(self, suscripcion, mensaje):
        try:
            webpush(
                subscription_info={"endpoint": suscripcion["endpoint"], "keys": {"p256dh": suscripcion["p256dh"], "auth": suscripcion["auth"]}},
                data=json.dumps(mensaje),
                vapid_private_key=os.environ["VAPID_PRIVATE_KEY"],
                vapid_claims={"sub": os.environ["VAPID_SUBJECT"]},
                timeout=10,
                requests_session=self.http,
            )
        except (WebPushException, RequestException) as error:
            if error.response is not None and error.response.status_code in (404, 410):
                raise NoEncontrado("Ese teléfono ya no recibe avisos") from error
            raise ServicioExterno(str(error)) from error


avisos = voz_recordatorios.crear_avisos(animales=animales.AnimalesPg, mensajero=WebPush())
suscripciones_de = avisos.suscripciones_de
enviar_avisi = avisos.enviar

if __name__ == "__main__":
    print(avisos.enviar())

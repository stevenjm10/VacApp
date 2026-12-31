"""Qué audios se aceptan para convertirlos en texto."""
from app.comun.nucleo.errores import ArchivoMuyGrande, DatosInvalidos, FormatoNoAceptado
from app.modulos.voz_recordatorios.nucleo.puertos import Transcriptor

EXTENSIONES = {"audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "mp4", "audio/mpeg": "mp3", "audio/wav": "wav"}
MAXIMO = 10 * 1024 * 1024  # bytes


class VozService:
    def __init__(self, transcriptor: Transcriptor):
        self.transcriptor = transcriptor

    def transcribir(self, audio: bytes, content_type: str) -> str:
        tipo = content_type.split(";")[0].strip().lower()  # el navegador envía "audio/webm;codecs=opus"
        if tipo not in EXTENSIONES:
            raise FormatoNoAceptado("Formato de audio no admitido")
        if not audio:
            raise DatosInvalidos("El audio está vacío")
        if len(audio) > MAXIMO:
            raise ArchivoMuyGrande("El audio es demasiado largo")
        return self.transcriptor.transcribir(audio, tipo).strip()

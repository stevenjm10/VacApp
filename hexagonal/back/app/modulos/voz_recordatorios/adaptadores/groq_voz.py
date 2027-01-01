"""El Transcriptor: convierte audio en texto con Groq (ADR-012)."""
from uuid import uuid4

from app.comun.nucleo.errores import ServicioExterno
from app.modulos.voz_recordatorios.adaptadores import groq_cliente
from app.modulos.voz_recordatorios.nucleo.voz_service import EXTENSIONES

MODELO = "whisper-large-v3-turbo"
FALLO = "No se pudo convertir el audio. Inténtalo otra vez."


def _formulario(audio: bytes, tipo: str) -> tuple[bytes, str]:
    limite = uuid4().hex
    partes = b"".join(
        f'--{limite}\r\nContent-Disposition: form-data; name="{campo}"\r\n\r\n{valor}\r\n'.encode()
        for campo, valor in (("model", MODELO), ("language", "es"))
    )
    archivo = (
        f'--{limite}\r\nContent-Disposition: form-data; name="file"; filename="dictado.{EXTENSIONES[tipo]}"\r\n'
        f"Content-Type: {tipo}\r\n\r\n"
    ).encode()
    return partes + archivo + audio + f"\r\n--{limite}--\r\n".encode(), f"multipart/form-data; boundary={limite}"


def transcribir(audio: bytes, tipo: str) -> str:
    cuerpo, tipo_cuerpo = _formulario(audio, tipo)
    respuesta = groq_cliente.pedir("audio/transcriptions", cuerpo, tipo_cuerpo, FALLO)
    if "text" not in respuesta:
        raise ServicioExterno(FALLO)
    return respuesta["text"]

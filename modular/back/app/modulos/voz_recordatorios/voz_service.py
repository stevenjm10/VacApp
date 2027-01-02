"""Convierte audio en texto con Groq (ADR-012). La clave solo vive en el servidor."""
from uuid import uuid4

from fastapi import HTTPException

from app.modulos.voz_recordatorios import groq_cliente

MODELO = "whisper-large-v3-turbo"
EXTENSIONES = {"audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "mp4", "audio/mpeg": "mp3", "audio/wav": "wav"}
MAXIMO = 10 * 1024 * 1024  # bytes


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


def transcribir(audio: bytes, content_type: str) -> str:
    tipo = content_type.split(";")[0].strip().lower()  # el navegador envía "audio/webm;codecs=opus"
    if tipo not in EXTENSIONES:
        raise HTTPException(415, "Formato de audio no admitido")
    if not audio:
        raise HTTPException(400, "El audio está vacío")
    if len(audio) > MAXIMO:
        raise HTTPException(413, "El audio es demasiado largo")
    cuerpo, tipo_cuerpo = _formulario(audio, tipo)
    fallo = "No se pudo convertir el audio. Inténtalo otra vez."
    respuesta = groq_cliente.pedir("audio/transcriptions", cuerpo, tipo_cuerpo, fallo)
    if "text" not in respuesta:
        raise HTTPException(502, fallo)
    return respuesta["text"].strip()

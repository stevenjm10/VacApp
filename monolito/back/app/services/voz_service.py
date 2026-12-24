"""Convierte audio en texto con Groq (ADR-012). La clave solo vive en el servidor."""
import json
import os
from urllib.error import URLError
from urllib.request import Request, urlopen
from uuid import uuid4

from fastapi import HTTPException

URL = "https://api.groq.com/openai/v1/audio/transcriptions"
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
    clave = os.environ.get("GROQ_API_KEY")
    if not clave:
        raise HTTPException(503, "El servicio de voz no está configurado")

    cuerpo, tipo_cuerpo = _formulario(audio, tipo)
    peticion = Request(URL, data=cuerpo, headers={
        "Authorization": f"Bearer {clave}",
        "Content-Type": tipo_cuerpo,
        "User-Agent": "VacApp",
    })
    try:
        with urlopen(peticion, timeout=30) as respuesta:
            return json.load(respuesta)["text"].strip()
    except (URLError, TimeoutError, ValueError, KeyError) as error:
        print(f"Error del servicio de voz: {error}")
        raise HTTPException(502, "No se pudo convertir el audio. Inténtalo otra vez.") from error

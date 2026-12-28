"""Llamadas a Groq (ADR-012). La clave solo vive en el servidor."""
import json
import os
from urllib.error import URLError
from urllib.request import Request, urlopen

from fastapi import HTTPException

BASE = "https://api.groq.com/openai/v1/"


def pedir(ruta: str, cuerpo: bytes, tipo: str, fallo: str) -> dict:
    clave = os.environ.get("GROQ_API_KEY")
    if not clave:
        raise HTTPException(503, "El servicio de voz no está configurado")
    peticion = Request(BASE + ruta, data=cuerpo, headers={
        "Authorization": f"Bearer {clave}",
        "Content-Type": tipo,
        "User-Agent": "VacApp",
    })
    try:
        with urlopen(peticion, timeout=30) as respuesta:
            return json.load(respuesta)
    except (URLError, TimeoutError, ValueError) as error:
        print(f"Error de Groq en {ruta}: {error}")
        raise HTTPException(502, fallo) from error

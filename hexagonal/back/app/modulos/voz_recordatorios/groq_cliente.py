"""Llamadas a Groq (ADR-012). La clave solo vive en el servidor."""
import json
import math
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import HTTPException

BASE = "https://api.groq.com/openai/v1/"


def _limite(retry_after: str | None) -> HTTPException:
    try:
        segundos = max(1, math.ceil(float(retry_after)))
    except (TypeError, ValueError, OverflowError):
        segundos = 30  # Groq no dijo cuánto: el límite más común es por minuto
    cuanto = f"{segundos} segundos" if segundos < 60 else f"{math.ceil(segundos / 60)} minutos"
    return HTTPException(429, f"Hay muchos dictados a la vez. Vuelve a intentar en {cuanto}.",
                         {"Retry-After": str(segundos)})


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
    except HTTPError as error:
        print(f"Error de Groq en {ruta}: {error}")
        if error.code == 429:  # límite del plan: la app espera y reintenta sola (VAC-80)
            raise _limite(error.headers.get("Retry-After")) from error
        raise HTTPException(502, fallo) from error
    except (URLError, TimeoutError, ValueError) as error:
        print(f"Error de Groq en {ruta}: {error}")
        raise HTTPException(502, fallo) from error

"""Un solo formato para todos los errores de la API: {codigo, mensaje, campo}."""
from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from psycopg2 import OperationalError
from pydantic import BaseModel
from starlette.exceptions import HTTPException

CODIGOS = {
    400: ("DATOS_INVALIDOS", "Los datos no cuadran"),
    401: ("NO_AUTORIZADO", "Falta iniciar sesión, la sesión venció o la clave es incorrecta"),
    404: ("NO_ENCONTRADO", "No existe o es de otra finca"),
    409: ("CONFLICTO", "Choca con algo que ya existe"),
    412: ("DATO_CAMBIADO", "Otra persona cambió lo mismo después de que se leyó"),
    413: ("ARCHIVO_MUY_GRANDE", "El archivo pasa del tamaño máximo"),
    415: ("FORMATO_NO_ACEPTADO", "No es una foto o un audio de los que se aceptan"),
    422: ("DATOS_INVALIDOS", "Falta un campo o no tiene el formato correcto"),
    429: ("DEMASIADOS_PEDIDOS", "Se llegó al límite de pedidos; la cabecera Retry-After dice cuántos segundos esperar"),
    500: ("ERROR_INTERNO", "Falló algo inesperado en la API"),
    502: ("SERVICIO_EXTERNO", "Falló un servicio del que depende la API"),
    503: ("SIN_CONFIGURAR", "Ese servicio no está configurado en el servidor"),
}


class Error(BaseModel):
    codigo: str
    mensaje: str  # se puede mostrar a la persona
    campo: str | None = None  # solo cuando el problema es un campo concreto


def errores(*estados: int) -> dict:
    """Para declarar en cada ruta los errores que puede dar."""
    return {e: {"model": Error, "description": f"`{CODIGOS[e][0]}`: {CODIGOS[e][1]}"} for e in estados}


def _responder(estado, mensaje, campo=None, cabeceras=None):
    codigo = CODIGOS.get(estado, ("ERROR",))[0]
    return JSONResponse(Error(codigo=codigo, mensaje=mensaje, campo=campo).model_dump(), estado, cabeceras)


async def error_http(_: Request, error: HTTPException):
    return _responder(error.status_code, error.detail, cabeceras=error.headers)


async def error_de_validacion(_: Request, error: RequestValidationError):
    campo = ".".join(str(parte) for parte in error.errors()[0]["loc"][1:]) or None
    return _responder(422, f"Revisa el campo «{campo}»." if campo else "Revisa los datos enviados.", campo)


async def error_inesperado(_: Request, error: Exception):
    """Con mensaje, la app sabe que la API sí contestó. Sin base va vacío: usa lo descargado, como sin conexión."""
    if isinstance(error, OperationalError):
        return Response(status_code=500)
    return _responder(500, "El servidor tuvo un problema. Inténtalo otra vez.")

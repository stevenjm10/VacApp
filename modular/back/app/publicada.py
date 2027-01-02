"""La app como se publica en QA y producción: la web en / y la API en /api."""
import os

from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

from app.errores import error_inesperado
from app.main import app as api


CABECERAS = {
    "Strict-Transport-Security": "max-age=31536000",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(self), microphone=(self), geolocation=()",
}
# Solo para la web: /api/docs carga archivos de otro sitio
CONTENIDO = (
    "default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self' data:; "
    "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
)


class Web(StaticFiles):
    async def get_response(self, path, scope):
        try:
            return await super().get_response(path, scope)
        except HTTPException as error:
            if error.status_code != 404 or "." in path:
                raise
            return await super().get_response("index.html", scope)  # las pantallas las resuelve React


RUTAS_DOCS = ("/api/docs", "/api/redoc", "/api/openapi.json", "/docs", "/redoc", "/openapi.json")


def _es_qa() -> bool:
    """AMBIENTE lo escribe en-instancia.sh en los equipos nuevos; en los ya instalados,
    los nombres que genera CloudFormation (S3 y RDS) llevan el nombre de la pila
    vacapp-qa o vacapp-produccion, sin depender de APP_URL (API Gateway) ni reinstalar el reloj."""
    ambiente = os.environ.get("AMBIENTE")
    if ambiente:
        return ambiente == "qa"
    pila = f"{os.environ.get('ARCHIVOS_S3', '')} {os.environ.get('DATABASE_URL', '')}".lower()
    if "vacapp-qa" in pila:
        return True
    if "vacapp-produccion" in pila:
        return False
    return False  # sin señal del ambiente, documentación cerrada


api.add_exception_handler(Exception, error_inesperado)
app = FastAPI(openapi_url=None)


@app.middleware("http")
async def proteger(request: Request, call_next):
    # La documentación de la API se ve en QA, nunca en producción (VAC-79)
    if request.url.path in RUTAS_DOCS and not _es_qa():
        from starlette.responses import Response
        return Response("No encontrado", status_code=404)
    respuesta = await call_next(request)
    respuesta.headers.update(CABECERAS)
    if not request.url.path.startswith("/api/"):
        respuesta.headers["Content-Security-Policy"] = CONTENIDO
    return respuesta


app.mount("/api", api)
app.mount("/", Web(directory="web", html=True, check_dir=False))

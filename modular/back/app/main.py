from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException

from app.errores import error_de_validacion, error_http
from app.comun import archivos_service, recuperacion_service, usuarios_service
from app.modulos import animales, voz_recordatorios

app = FastAPI(
    title="API de VacApp",
    description="Contrato entre la app y la API. Desde la web, todas las rutas empiezan en `/api`.",
    generate_unique_id_function=lambda ruta: ruta.name,
    exception_handlers={HTTPException: error_http, RequestValidationError: error_de_validacion},
)

for router in (
    usuarios_service.router, recuperacion_service.router, animales.router, archivos_service.router, voz_recordatorios.dictados_router,
    animales.tratamientos_router, animales.bitacoras_router, voz_recordatorios.recordatorios_router,
    animales.router_qr,
):
    app.include_router(router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"estado": "ok"}

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException

from app.errores import error_de_validacion, error_http
from app.services import (
    animales_service,
    archivos_service,
    bitacoras_service,
    dictados_service,
    recordatorios_service,
    tratamientos_service,
    usuarios_service,
)

app = FastAPI(
    title="API de VacApp",
    description="Contrato entre la app y la API. Desde la web, todas las rutas empiezan en `/api`.",
    generate_unique_id_function=lambda ruta: ruta.name,
    exception_handlers={HTTPException: error_http, RequestValidationError: error_de_validacion},
)

for servicio in (
    usuarios_service, animales_service, archivos_service, dictados_service, tratamientos_service, bitacoras_service,
    recordatorios_service,
):
    app.include_router(servicio.router)
app.include_router(animales_service.router_qr)


@app.get("/health")
def health() -> dict[str, str]:
    return {"estado": "ok"}

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException

from app.comun.nucleo.errores import ErrorDelNucleo
from app.errores import error_de_validacion, error_del_nucleo, error_http
from app.comun import archivos_service, recuperacion_service, usuarios_service
from app.modulos import animales, vision, voz_recordatorios

app = FastAPI(
    title="API de VacApp",
    description="Contrato entre la app y la API. Desde la web, todas las rutas empiezan en `/api`.",
    generate_unique_id_function=lambda ruta: ruta.name,
    exception_handlers={
        HTTPException: error_http, ErrorDelNucleo: error_del_nucleo, RequestValidationError: error_de_validacion,
    },
)

# Aquí se conectan los módulos, para que animales no importe voz_recordatorios
animales.registrar_verificadores_dictado(
    voz_recordatorios.existe_dictado_en_finca, voz_recordatorios.existe_dictado_de_animal
)
animales.registrar_tareas_cumplidas(voz_recordatorios.tareas_cumplidas)

for router in (
    usuarios_service.router, recuperacion_service.router, animales.router, archivos_service.router, voz_recordatorios.dictados_router,
    animales.tratamientos_router, animales.bitacoras_router, voz_recordatorios.recordatorios_router,
    animales.router_qr, vision.crear_rutas(animales=animales.AnimalesPg),
):
    app.include_router(router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"estado": "ok"}

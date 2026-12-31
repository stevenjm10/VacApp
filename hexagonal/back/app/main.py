from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException

from app.comun.nucleo.errores import ErrorDelNucleo
from app.errores import error_de_validacion, error_del_nucleo, error_http
from app.comun.adaptadores import correo, rutas
from app.comun.adaptadores.postgres import ArchivosPg
from app.comun.adaptadores.sesion import cuentas
from app.comun.nucleo.archivos_service import ArchivosService
from app.comun.nucleo.recuperacion_service import RecuperacionService
from app.database import almacen
from app.database.transaccion import transaccion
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
    lambda cur, *datos: voz_recordatorios.DictadosPg(cur).es_de_la_finca(*datos),
    lambda cur, *datos: voz_recordatorios.DictadosPg(cur).es_del_animal(*datos),
)
animales.registrar_tareas_cumplidas(lambda cur, *datos: voz_recordatorios.RecordatoriosPg(cur).cumplidos(*datos))

for router in (
    rutas.crear_cuentas(cuentas), rutas.crear_recuperacion(RecuperacionService(cuentas.transaccion, correo)),
    animales.router, rutas.crear_archivos(ArchivosService(transaccion(archivos=ArchivosPg), almacen)),
    voz_recordatorios.crear_rutas_dictados(animales=animales.AnimalesPg),
    animales.tratamientos_router, animales.bitacoras_router,
    voz_recordatorios.crear_rutas_recordatorios(animales=animales.AnimalesPg),
    animales.router_qr, vision.crear_rutas(animales=animales.AnimalesPg),
):
    app.include_router(router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"estado": "ok"}

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException

from app.comun.nucleo.errores import ErrorDelNucleo
from app.errores import error_de_validacion, error_del_nucleo, error_http
from app.comun import push_service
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

# Aquí se eligen los adaptadores y se conectan los módulos, para que no se importen en círculo
de_animales, de_tratamientos, de_bitacoras, de_qr = animales.crear_rutas(
    dictados=voz_recordatorios.DictadosPg, tareas=voz_recordatorios.RecordatoriosPg
)

for router in (
    rutas.crear_cuentas(cuentas),
    rutas.crear_recuperacion(RecuperacionService(cuentas.transaccion, correo)),
    de_animales,
    rutas.crear_archivos(ArchivosService(transaccion(archivos=ArchivosPg), almacen)),
    voz_recordatorios.crear_rutas_avisos(push_service.avisos),
    voz_recordatorios.crear_rutas_dictados(animales=animales.AnimalesPg),
    de_tratamientos,
    de_bitacoras,
    voz_recordatorios.crear_rutas_recordatorios(animales=animales.AnimalesPg),
    de_qr,
    vision.crear_rutas(animales=animales.AnimalesPg),
):
    app.include_router(router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"estado": "ok"}

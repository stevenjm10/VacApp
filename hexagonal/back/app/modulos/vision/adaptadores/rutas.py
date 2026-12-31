"""Las rutas de /analisis: qué se recibe y qué se devuelve. Las reglas están en el núcleo."""
from datetime import date, datetime
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter
from pydantic import AfterValidator, BaseModel, Field, StringConstraints, model_validator

from app.comun.adaptadores.sesion import Sesion
from app.errores import errores
from app.modulos.vision.nucleo.analisis_service import SENALES, AnalisisService, Nivel, Pedido, Senal


def _sin_repetir(fotos: list[UUID]) -> list[UUID]:
    return list(dict.fromkeys(fotos))


def _en_orden(senales: list[Senal]) -> list[Senal]:
    return [senal for senal in SENALES if senal in senales]


Nombre = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class PedidoDeAnalisis(BaseModel):
    animal_id: UUID | None = None
    nombre: Nombre | None = Field(None, description="Nombre o nota, si el animal no es de la finca")
    fotos: Annotated[list[UUID], AfterValidator(_sin_repetir)] = Field([], max_length=3)
    senales: Annotated[list[Senal], AfterValidator(_en_orden)] = Field([], description="Lo que nota la persona")
    clave_idempotencia: UUID = Field(default_factory=uuid4)  # la crea el teléfono: reintentar no duplica

    @model_validator(mode="after")
    def _uno_de_los_dos(self):
        if bool(self.animal_id) == bool(self.nombre):
            raise ValueError("Indica el animal de la finca o un nombre, no ambos")
        return self

    @model_validator(mode="after")
    def _algo_que_revisar(self):
        if not self.fotos and not self.senales:
            raise ValueError("Toma una foto o marca lo que notas en el animal")
        return self


class Compra(BaseModel):
    nombre: Nombre  # con el que se guardaron sus análisis
    animal_id: UUID  # el que se acaba de registrar


class Analisis(BaseModel):
    id: UUID
    animal_id: UUID | None  # vacío: todavía no es de la finca
    nombre: str | None
    nivel: Nivel
    motivo: str  # se muestra a la persona; nunca es un diagnóstico
    fotos: list[UUID]
    senales: list[Senal]
    modelo: str | None  # vacío: no se analizaron fotos
    analizado_por: str
    creado_en: datetime


def crear(servicio: AnalisisService) -> APIRouter:
    router = APIRouter(prefix="/analisis", tags=["análisis de fotos"])

    @router.post("", responses=errores(401, 404, 409, 415, 422, 502))
    def analizar(pedido: PedidoDeAnalisis, sesion: Sesion) -> Analisis:
        """Busca señales visibles en hasta 3 fotos, las junta con lo que nota la persona y guarda el resultado."""
        return servicio.analizar(Pedido(**pedido.model_dump()), sesion)

    @router.get("", responses=errores(401, 404, 422))
    def historial_de_analisis(sesion: Sesion, animal_id: UUID | None = None) -> list[Analisis]:
        """Los análisis de un animal o, sin él, los de animales que no son de la finca. Primero el más reciente."""
        return servicio.historial(sesion, animal_id)

    @router.get("/bitacora", responses=errores(400, 401, 422))
    def analisis_para_la_bitacora(sesion: Sesion, desde: date, hasta: date) -> list[Analisis]:
        """Los análisis de los animales de la finca entre dos fechas (VAC-27). Los de fuera no son de su bitácora."""
        return servicio.para_la_bitacora(sesion, desde, hasta)

    @router.post("/compras", responses=errores(401, 404, 422))
    def pasar_a_la_finca(compra: Compra, sesion: Sesion) -> list[Analisis]:
        """El animal de fuera ya se registró: sus análisis pasan a su ficha (VAC-76). Repetirlo no cambia nada."""
        return servicio.pasar_a_la_finca(sesion, compra.nombre, compra.animal_id)

    return router

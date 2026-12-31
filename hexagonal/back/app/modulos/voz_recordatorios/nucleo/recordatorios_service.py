"""Lo que queda pendiente con cada animal, y lo que se repite."""
from dataclasses import dataclass
from datetime import date
from typing import Literal
from uuid import UUID, uuid5

from app.comun.nucleo.auth_service import SesionFinca
from app.comun.nucleo.errores import Conflicto, DatosInvalidos, NoEncontrado, exigir
from app.comun.nucleo.puertos import Transaccion
from app.modulos.voz_recordatorios.nucleo.fechas import sumar
from app.modulos.voz_recordatorios.nucleo.puertos import Repos

TipoRecordatorio = Literal["VACUNA", "DESPARASITANTE", "REFUERZO", "OTRO"]
UnidadRepeticion = Literal["dias", "semanas", "meses"]


@dataclass(frozen=True)
class NuevoRecordatorio:
    id: UUID
    animal_id: UUID
    tipo: TipoRecordatorio
    descripcion: str
    vence: date
    repetir_cantidad: int | None = None  # "cada 15 días" -> 15, "dias"
    repetir_unidad: UnidadRepeticion | None = None


def _con_animal(recordatorio: dict, animales: dict[UUID, dict]) -> dict:
    """Agrega el nombre, el arete o el lote, para saber de quién es."""
    animal = animales.get(recordatorio["animal_id"], {})
    partes = [str(animal[k]) for k in ("nombre", "arete", "lote") if animal.get(k)]
    return recordatorio | {"animal": " · ".join(partes)}


class RecordatoriosService:
    def __init__(self, transaccion: Transaccion[Repos]):
        self.transaccion = transaccion

    def crear(self, r: NuevoRecordatorio, sesion: SesionFinca) -> None:
        if (r.repetir_cantidad is None) != (r.repetir_unidad is None):
            raise DatosInvalidos("La repetición necesita cantidad y unidad (ej. 15 días)")
        with self.transaccion() as t:
            exigir(t.animales.especie(r.animal_id, sesion.finca_id), "Animal no encontrado")
            if not t.recordatorios.guardar(r, sesion.usuario_id):
                raise Conflicto("Ese identificador ya se usó")

    def listar(self, sesion: SesionFinca) -> list[dict]:
        with self.transaccion() as t:
            animales = {a["id"]: a for a in t.animales.de_la_finca(sesion.finca_id)}
            if not animales:
                return []
            return [_con_animal(r, animales) for r in t.recordatorios.de_animales(list(animales))]

    def cambiar(self, recordatorio_id: UUID, completado: bool, hoy: date | None, sesion: SesionFinca) -> dict:
        """Completa o deshace. Completar uno repetitivo crea el siguiente (RN-09)."""
        siguiente = uuid5(recordatorio_id, "siguiente")
        with self.transaccion() as t:
            actual = t.recordatorios.para_cambiar(recordatorio_id)
            animales = {a["id"]: a for a in t.animales.de_la_finca(sesion.finca_id)}
            if not actual or actual["animal_id"] not in animales:
                raise NoEncontrado("Recordatorio no encontrado")
            t.recordatorios.marcar(recordatorio_id, completado)
            if actual["repetir_cantidad"] and completado and not actual["completado"]:
                cada = actual["repetir_cantidad"], actual["repetir_unidad"]
                t.recordatorios.guardar_siguiente(NuevoRecordatorio(
                    siguiente, actual["animal_id"], actual["tipo"], actual["descripcion"],
                    sumar(hoy or date.today(), *cada), *cada,
                ), sesion.usuario_id)
            elif not completado and actual["completado"]:
                if t.recordatorios.esta_completado(siguiente):
                    raise Conflicto("Primero deshaz el siguiente, que ya está completado")
                t.recordatorios.borrar(siguiente)
        return _con_animal(actual, animales) | {"completado": completado}

"""Lo que se aplica a los animales y su carné."""
from dataclasses import dataclass, field, replace
from datetime import date
from typing import Literal
from uuid import UUID, uuid4

from app.comun.nucleo.archivos_service import exigir_archivos
from app.comun.nucleo.auth_service import SesionFinca
from app.comun.nucleo.cambios import corregir, exigir_vigente
from app.comun.nucleo.errores import Conflicto, DatosInvalidos, NoEncontrado, exigir
from app.comun.nucleo.puertos import Transaccion
from app.modulos.animales.nucleo.fotos import con_pendiente, foto_o_motivo
from app.modulos.animales.nucleo.puertos import Repos

Tipo = Literal["vacuna", "medicamento", "desparasitante", "vitamina"]
Unidad = Literal["horas", "dias", "semanas", "meses"]


@dataclass(frozen=True)
class NuevaAplicacion:
    animal_id: UUID
    tipo: Tipo
    producto: str
    dosis: str
    fecha_inicio: date
    fecha_fin: date | None = None
    frecuencia_cantidad: int | None = None  # "cada 8 horas" -> 8, "horas"
    frecuencia_unidad: Unidad | None = None
    dictado_id: UUID | None = None
    indicado_por: str | None = None
    notas: str | None = None
    fotos: list[UUID] = field(default_factory=list)
    motivo_sin_foto: str | None = None
    clave_idempotencia: UUID = field(default_factory=uuid4)


def _validar(a: dict) -> None:
    if not a["producto"].strip() or not a["dosis"].strip():
        raise DatosInvalidos("Escribe el producto y la dosis")
    if (a["frecuencia_cantidad"] is None) != (a["frecuencia_unidad"] is None):
        raise DatosInvalidos("La frecuencia necesita cantidad y unidad (ej. 8 horas)")
    if a["fecha_fin"] and a["fecha_fin"] < a["fecha_inicio"]:
        raise DatosInvalidos("La fecha de fin no puede ser anterior a la de inicio")


class TratamientosService:
    def __init__(self, transaccion: Transaccion[Repos]):
        self.transaccion = transaccion

    def registrar(self, a: NuevaAplicacion, sesion: SesionFinca) -> dict:
        """Con foto del envase, o el motivo por el que falta (VAC-17)."""
        _validar(vars(a))
        fotos, motivo = foto_o_motivo(a.fotos, a.motivo_sin_foto)
        with self.transaccion() as t:
            exigir(t.animales.especie(a.animal_id, sesion.finca_id), "Animal no encontrado")
            exigir_archivos(t.archivos, "FOTO", fotos, sesion)
            if a.dictado_id and not t.dictados.es_del_animal(a.dictado_id, a.animal_id):
                raise NoEncontrado("Dictado no encontrado")
            aplicacion = t.aplicaciones.guardar(replace(a, fotos=fotos, motivo_sin_foto=motivo), sesion.usuario_id)
            if not aplicacion:
                raise Conflicto("Esa clave de idempotencia ya se usó")
            return aplicacion | {"fotos": fotos, "foto_pendiente": not fotos}

    def corregir(self, aplicacion_id: UUID, cambios: dict, visto: dict, sesion: SesionFinca) -> dict:
        """Conserva qué decía antes (VAC-69)."""
        with self.transaccion() as t:
            actual = exigir(t.aplicaciones.para_cambiar(aplicacion_id, sesion.finca_id), "Aplicación no encontrada")
            exigir_vigente(t.cambios, actual, cambios, visto)
            _validar(actual | cambios)
            return con_pendiente(corregir(t.cambios, "aplicaciones", actual, cambios, sesion))

    def ficha(self, animal_id: UUID, sesion: SesionFinca) -> dict:
        """El carné del animal: sus datos, los de la finca y todo lo que se le ha aplicado."""
        with self.transaccion() as t:
            animal = exigir(t.animales.ficha(animal_id, sesion.finca_id), "Animal no encontrado")
            return {"animal": animal, "tratamientos": [con_pendiente(a) for a in t.aplicaciones.de_animal(animal_id)]}

    def activos(self, sesion: SesionFinca) -> list[dict]:
        """Lo que hay que seguir aplicando hoy."""
        with self.transaccion() as t:
            return [con_pendiente(a) for a in t.aplicaciones.activas(sesion.finca_id)]

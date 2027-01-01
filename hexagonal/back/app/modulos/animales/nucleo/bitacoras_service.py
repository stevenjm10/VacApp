"""Lo que pasa cada día con los animales, y el reporte de un periodo."""
from dataclasses import dataclass, field, replace
from datetime import date
from uuid import UUID, uuid4

from app.comun.nucleo.archivos_service import exigir_archivos
from app.comun.nucleo.auth_service import SesionFinca
from app.comun.nucleo.cambios import corregir, exigir_vigente
from app.comun.nucleo.errores import Conflicto, DatosInvalidos, NoEncontrado, exigir
from app.comun.nucleo.puertos import Transaccion
from app.modulos.animales.nucleo.fotos import con_pendiente, foto_o_motivo
from app.modulos.animales.nucleo.puertos import Repos


@dataclass(frozen=True)
class NuevaNovedad:
    nota: str
    animal_id: UUID | None = None  # vacío = nota general de la finca
    dictado_id: UUID | None = None
    fecha: date | None = None  # vacío = hoy
    peso_real_kg: float | None = None
    alimentacion: str | None = None
    fotos: list[UUID] = field(default_factory=list)
    motivo_sin_foto: str | None = None
    clave_idempotencia: UUID = field(default_factory=uuid4)


class BitacorasService:
    def __init__(self, transaccion: Transaccion[Repos]):
        self.transaccion = transaccion

    def escribir(self, n: NuevaNovedad, sesion: SesionFinca) -> dict:
        """Sin foto se pide el motivo y queda pendiente (VAC-16)."""
        nota = n.nota.strip()
        if not nota:
            raise DatosInvalidos("Escribe qué pasó con el animal")
        fotos, motivo = foto_o_motivo(n.fotos, n.motivo_sin_foto)
        n = replace(n, nota=nota, alimentacion=(n.alimentacion or "").strip() or None, fotos=fotos, motivo_sin_foto=motivo)
        with self.transaccion() as t:
            if n.animal_id:
                exigir(t.animales.especie(n.animal_id, sesion.finca_id), "Animal no encontrado")
            if n.dictado_id:
                if not n.animal_id:
                    raise DatosInvalidos("Un dictado necesita el animal al que pertenece")
                if not t.dictados.es_de_la_finca(n.dictado_id, n.animal_id, sesion.finca_id):
                    raise NoEncontrado("Dictado no encontrado")
            exigir_archivos(t.archivos, "FOTO", fotos, sesion)
            novedad = t.novedades.guardar(n, "DICTADO_VOZ" if n.dictado_id else "MANUAL", sesion.usuario_id)
            if not novedad:
                raise Conflicto("Esa clave de idempotencia ya se usó")
            if n.animal_id and n.peso_real_kg:
                t.animales.poner_ultimo_peso(n.animal_id)
            return novedad | {"fotos": fotos, "foto_pendiente": not fotos, "registrada_por": sesion.nombre}

    def corregir(self, novedad_id: UUID, cambios: dict, visto: dict, sesion: SesionFinca) -> dict:
        """Conserva qué decía antes y pone al día el peso del animal (VAC-69)."""
        if cambios.get("nota") == "":
            raise DatosInvalidos("Escribe qué pasó con el animal")
        with self.transaccion() as t:
            actual = exigir(t.novedades.para_cambiar(novedad_id, sesion.finca_id), "Novedad no encontrada")
            if cambios.get("fecha") == actual["fecha"].date():  # el mismo día conserva la hora
                cambios = {campo: valor for campo, valor in cambios.items() if campo != "fecha"}
            exigir_vigente(t.cambios, actual, cambios, visto)
            novedad = corregir(t.cambios, "novedades", actual, cambios, sesion)
            if actual["animal_id"] and cambios.keys() & {"peso_real_kg", "fecha"}:
                t.animales.poner_ultimo_peso(actual["animal_id"])
            return con_pendiente(novedad)

    def leer(self, desde: date, hasta: date, animal_id: UUID | None, sesion: SesionFinca) -> list[dict]:
        with self.transaccion() as t:
            return [con_pendiente(n) for n in t.novedades.entre(sesion.finca_id, desde, hasta, animal_id)]

    def reporte(self, desde: date, hasta: date, sesion: SesionFinca) -> dict:
        """Tratamientos aplicados, bitácoras escritas y tareas cumplidas (VAC-19)."""
        if hasta < desde:
            raise DatosInvalidos("'hasta' no puede ser anterior a 'desde'")
        with self.transaccion() as t:
            tratamientos = [con_pendiente(a) for a in t.aplicaciones.entre(sesion.finca_id, desde, hasta)]
            bitacoras = [con_pendiente(n) for n in t.novedades.entre(sesion.finca_id, desde, hasta, None)]
            tareas = t.tareas.cumplidos(sesion.finca_id, desde, hasta)
        return {
            "desde": desde,
            "hasta": hasta,
            "resumen": {
                "tratamientos": len(tratamientos),
                "animales_tratados": len({a["animal_id"] for a in tratamientos}),
                "bitacoras": len(bitacoras),
                "tareas": len(tareas),
            },
            "tratamientos": tratamientos,
            "bitacoras": bitacoras,
            "tareas": tareas,
        }

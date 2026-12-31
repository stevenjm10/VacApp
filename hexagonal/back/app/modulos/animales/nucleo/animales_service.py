"""Los animales y lotes de la finca, su QR y quién cambió sus datos."""
from dataclasses import dataclass
from datetime import date
from io import BytesIO
from typing import Literal
from uuid import UUID, uuid4

import segno

from app.comun.nucleo.auth_service import SesionFinca
from app.comun.nucleo.cambios import corregir, exigir_vigente
from app.comun.nucleo.errores import Conflicto, DatosInvalidos, NoEncontrado, exigir
from app.comun.nucleo.puertos import Transaccion
from app.modulos.animales.nucleo.bitacoras_service import NuevaNovedad
from app.modulos.animales.nucleo.puertos import Repos

Especie = Literal["bovino", "porcino", "ovino", "avicola"]


@dataclass(frozen=True)
class DatosDeAnimal:
    especie: Especie
    nombre: str | None = None
    arete: str | None = None
    lote: str | None = None
    cantidad: int | None = None  # cuántos animales tiene el lote
    raza: str | None = None
    sexo: str | None = None
    nacimiento: date | None = None
    peso_real_kg: float | None = None


def _validar(a: dict) -> None:
    if not a["arete"] and not a["lote"]:
        raise DatosInvalidos("Indica el arete del animal o el lote")
    if a["arete"] and a["lote"]:
        raise DatosInvalidos("Indica solo arete O lote, no los dos juntos")
    if bool(a["lote"]) != bool(a["cantidad"]):
        raise DatosInvalidos("Un lote necesita su cantidad de animales; un animal con arete no la lleva")
    if a["nacimiento"] and a["nacimiento"] > date.today():
        raise DatosInvalidos("La fecha de nacimiento no puede ser futura")


class AnimalesService:
    def __init__(self, transaccion: Transaccion[Repos]):
        self.transaccion = transaccion

    def registrar(self, a: DatosDeAnimal, sesion: SesionFinca) -> dict:
        """El peso queda como el primer pesaje de su bitácora (VAC-83)."""
        _validar(vars(a))
        if a.lote and a.peso_real_kg:
            raise DatosInvalidos("Un lote no lleva peso: son varios animales")
        with self.transaccion() as t:
            if a.arete and t.animales.existe_arete(a.arete, sesion.finca_id):
                raise Conflicto(f"Ya existe un animal con arete '{a.arete}' en la finca.")
            animal = t.animales.guardar(a, str(uuid4()), sesion.usuario_id, sesion.finca_id)
            if a.peso_real_kg:
                pesaje = NuevaNovedad("Peso al registrar", animal["id"], peso_real_kg=a.peso_real_kg)
                t.novedades.guardar(pesaje, "MANUAL", sesion.usuario_id)
            return animal

    def editar(self, animal_id: UUID, cambios: dict, visto: dict, sesion: SesionFinca) -> dict:
        """Corrige los datos y guarda qué decían antes. Su QR no cambia (VAC-69)."""
        with self.transaccion() as t:
            actual = exigir(t.animales.para_cambiar(animal_id, sesion.finca_id), "Animal no encontrado")
            exigir_vigente(t.cambios, actual, cambios, visto)
            _validar(actual | cambios)
            try:
                return corregir(t.cambios, "animales", actual, cambios, sesion)
            except Conflicto as error:
                raise Conflicto(f"Ya existe un animal con arete '{cambios.get('arete')}' en la finca.") from error

    def inventario(self, especie: Especie | None, sesion: SesionFinca) -> list[dict]:
        with self.transaccion() as t:
            return t.animales.inventario(sesion.finca_id, especie)

    def movimientos(self, animal_id: UUID, sesion: SesionFinca) -> list[dict]:
        """Quién registró y quién corrigió, del más nuevo al más antiguo (VAC-33)."""
        with self.transaccion() as t:
            registros = t.animales.registros(animal_id, sesion.finca_id)
            if not registros:
                raise NoEncontrado("Animal no encontrado")
            nombres = {str(r["id"]): r["registro"] for r in registros}
            correcciones = t.cambios.de(list(nombres))
        movimientos = [{"accion": "REGISTRO", **r} for r in registros]
        movimientos += [
            {"accion": "CORRECCION", "registro": nombres[str(c["entidad_id"])], **c["detalle"],
             "persona": c["persona"], "fecha": c["fecha"]}
            for c in correcciones
        ]
        return sorted(movimientos, key=lambda m: m["fecha"], reverse=True)

    def imagen_qr(self, animal_id: UUID, sesion: SesionFinca) -> bytes:
        """Solo lleva el código al azar del animal (RN-04)."""
        with self.transaccion() as t:
            codigo = exigir(t.animales.qr(animal_id, sesion.finca_id), "Animal no encontrado")
        imagen = BytesIO()
        # Corrección «q»: se lee aunque el arete se ensucie o se raye hasta en una cuarta parte
        segno.make_qr(codigo, error="q").save(imagen, kind="png", scale=20, border=4)
        return imagen.getvalue()

    def por_qr(self, codigo: UUID, sesion: SesionFinca) -> dict:
        with self.transaccion() as t:
            return exigir(t.animales.por_qr(codigo, sesion.finca_id), "Animal no encontrado")

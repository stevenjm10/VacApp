"""Junta lo que ven los modelos en las fotos con lo que nota la persona. Nunca es un diagnóstico."""
import logging
from dataclasses import dataclass, field
from datetime import date
from typing import Literal
from uuid import UUID, uuid4

from app.comun.nucleo.archivos_service import exigir_archivos
from app.comun.nucleo.auth_service import SesionFinca
from app.comun.nucleo.errores import (
    Conflicto, DatosInvalidos, ErrorDelNucleo, FormatoNoAceptado, NoSirve, ServicioExterno, exigir,
)
from app.comun.nucleo.puertos import Almacen, Transaccion
from app.modulos.vision.nucleo.puertos import Caja, Foto, FotoIlegible, Modelos, Repos

registro = logging.getLogger(__name__)

Nivel = Literal["SIN_SENALES", "REVISAR", "VETERINARIO"]
NIVELES: tuple[Nivel, ...] = ("SIN_SENALES", "REVISAR", "VETERINARIO")  # según cuántos modelos ven algo
Senal = Literal["NO_COME", "BULTOS", "UBRE_HINCHADA", "COJEA", "HERIDAS", "OJOS_LLOROSOS"]
# Lo que nota la persona y el nivel que pide cada cosa (VAC-27). Las tres primeras son graves
SENALES: dict[Senal, tuple[str, Nivel]] = {
    "NO_COME": ("no come", "VETERINARIO"),
    "BULTOS": ("tiene bultos", "VETERINARIO"),
    "UBRE_HINCHADA": ("tiene la ubre hinchada", "VETERINARIO"),
    "COJEA": ("cojea", "REVISAR"),
    "HERIDAS": ("tiene heridas", "REVISAR"),
    "OJOS_LLOROSOS": ("tiene los ojos llorosos", "REVISAR"),
}
MOTIVOS = {
    "SIN_SENALES": "Ninguno de los dos modelos ve algo fuera de lo normal. Eso no significa que el animal esté sano.",
    "REVISAR": "Uno de los dos modelos ve algo fuera de lo normal. Puede ser una falsa alarma: mira al animal de cerca.",
    "VETERINARIO": "Los dos modelos ven algo fuera de lo normal en la misma foto.",
}

REPETIR = "de lado, con el animal completo, a 2 o 3 metros y con buena luz."
SIN_BOVINO = "No se ve ningún bovino."
BORDE = 0.002  # más cerca del borde que esto, el animal sale cortado


@dataclass(frozen=True)
class Pedido:
    animal_id: UUID | None = None
    nombre: str | None = None  # si el animal no es de la finca
    fotos: list[UUID] = field(default_factory=list)
    senales: list[Senal] = field(default_factory=list)
    clave_idempotencia: UUID = field(default_factory=uuid4)


def _con_motivo(fila: dict) -> dict:
    """Junta las fotos con lo que notó la persona: manda el nivel más alto, así que nunca baja (VAC-27)."""
    de_fotos, senales = fila["nivel"], fila["senales"]
    if not senales:
        return fila | {"motivo": MOTIVOS[de_fotos]}
    nivel = max(filter(None, [de_fotos, *(SENALES[senal][1] for senal in senales)]), key=NIVELES.index)
    *otras, ultima = [SENALES[senal][0] for senal in senales]
    motivo = [f"Se notó que {', '.join(otras)} y {ultima}." if otras else f"Se notó que {ultima}."]
    if de_fotos == "SIN_SENALES":
        motivo.append("En las fotos no se ve nada fuera de lo normal.")
    elif de_fotos:
        motivo.append(MOTIVOS[de_fotos].split(".")[0] + ".")
    elif fila["fotos"]:
        motivo.append("Las fotos no se pudieron analizar.")
    if nivel == "REVISAR":
        motivo.append("Míralo de cerca y, si sigue igual o empeora, llama al veterinario.")
    return fila | {"nivel": nivel, "motivo": " ".join(motivo)}


def area(caja: Caja) -> float:
    return (caja[2] - caja[0]) * (caja[3] - caja[1])


def _por_que_no_sirve(cajas: list[Caja]) -> str | None:
    """Sirve si hay un solo animal, entero. Los que se ven pequeños al fondo no estorban."""
    if not cajas:
        return SIN_BOVINO
    principal, *otros = cajas
    if otros and area(otros[0]) >= area(principal) / 2:
        return "Se ven varios animales. Acércate a uno solo."
    if min(principal[0], principal[1], 1 - principal[2], 1 - principal[3]) <= BORDE:
        return "El animal sale cortado o muy justo. Aléjate un poco."
    return None


class AnalisisService:
    def __init__(self, transaccion: Transaccion[Repos], modelos: Modelos, almacen: Almacen):
        self.transaccion = transaccion
        self.modelos = modelos
        self.almacen = almacen

    def analizar(self, pedido: Pedido, sesion: SesionFinca) -> dict:
        with self.transaccion() as t:
            if anterior := t.analisis.guardado(sesion.finca_id, pedido.clave_idempotencia):
                return _con_motivo(anterior)
            if pedido.animal_id:
                especie = exigir(t.animales.especie(pedido.animal_id, sesion.finca_id), "Animal no encontrado")
                if pedido.fotos and especie != "bovino":  # los modelos solo conocen vacas
                    raise NoSirve("El análisis de fotos solo sirve para bovinos por ahora.")
            exigir_archivos(t.archivos, "FOTO", pedido.fotos, sesion)
            rutas = t.archivos.rutas(pedido.fotos)
        if not pedido.fotos:
            return self._guardar(pedido, sesion)
        # La transacción ya se cerró: analizar tarda cerca de un segundo por foto
        try:
            fotos = [self.almacen.leer(rutas[foto]) for foto in pedido.fotos]
            self._exigir_un_animal_completo(fotos)
            nivel, valor = self._mirar(fotos)
        except ErrorDelNucleo:
            raise
        except Exception:
            registro.exception("Falló el análisis de fotos")
            if pedido.senales:  # lo que notó la persona sirve aunque fallen los modelos
                return self._guardar(pedido, sesion)
            raise ServicioExterno("No se pudieron analizar las fotos. Inténtalo otra vez.") from None
        return self._guardar(pedido, sesion, nivel, valor)

    def historial(self, sesion: SesionFinca, animal_id: UUID | None) -> list[dict]:
        with self.transaccion() as t:
            if animal_id:
                exigir(t.animales.especie(animal_id, sesion.finca_id), "Animal no encontrado")
            return [_con_motivo(fila) for fila in t.analisis.del_animal(sesion.finca_id, animal_id)]

    def para_la_bitacora(self, sesion: SesionFinca, desde: date, hasta: date) -> list[dict]:
        if hasta < desde:
            raise DatosInvalidos("'hasta' no puede ser anterior a 'desde'")
        with self.transaccion() as t:
            return [_con_motivo(fila) for fila in t.analisis.entre(sesion.finca_id, desde, hasta)]

    def pasar_a_la_finca(self, sesion: SesionFinca, nombre: str, animal_id: UUID) -> list[dict]:
        with self.transaccion() as t:
            exigir(t.animales.especie(animal_id, sesion.finca_id), "Animal no encontrado")
            t.analisis.pasar_a_la_finca(sesion.finca_id, nombre, animal_id)
            return [_con_motivo(fila) for fila in t.analisis.del_animal(sesion.finca_id, animal_id)]

    def _guardar(self, pedido: Pedido, sesion: SesionFinca, nivel: Nivel | None = None, valor: float | None = None) -> dict:
        """`nivel` y `valor` son los de las fotos; quedan vacíos si no se analizaron."""
        with self.transaccion() as t:
            t.analisis.guardar(pedido, sesion.usuario_id, nivel, valor, nivel and self.modelos.MODELO)
            analisis = t.analisis.guardado(sesion.finca_id, pedido.clave_idempotencia)
            if not analisis:
                raise Conflicto("Esa clave de idempotencia ya se usó")
            return _con_motivo(analisis)

    def _abrir(self, numero: int, datos: bytes) -> Foto:
        try:
            return self.modelos.abrir(datos)
        except FotoIlegible:
            raise FormatoNoAceptado(f"No se pudo leer la foto {numero}. Tómala otra vez.") from None

    def _exigir_un_animal_completo(self, fotos: list[bytes]) -> None:
        """Basta una foto con el animal entero: las otras son acercamientos a la zona del problema (VAC-26)."""
        fallas = []
        for numero, datos in enumerate(fotos, 1):
            falla = _por_que_no_sirve(self.modelos.animales(self._abrir(numero, datos)))
            if not falla:
                return
            fallas.append(falla)
        falla = next((f for f in fallas if f != SIN_BOVINO), SIN_BOVINO)  # en un acercamiento es normal no verlo
        pedir = "Cambia una foto por otra" if len(fotos) == 3 else "Agrega una foto"  # caben 3
        raise NoSirve(f"{falla} {pedir} {REPETIR}")

    def _mirar(self, fotos: list[bytes]) -> tuple[Nivel, float]:
        """El peor resultado entre las fotos: cuántos modelos ven algo y qué tan seguro está el que más."""
        peor = (0, 0.0)
        for numero, datos in enumerate(fotos, 1):
            vistos = self.modelos.problemas(self._abrir(numero, datos))
            peor = max(peor, (sum(p > 0.5 for p in vistos), max(vistos)))
        return NIVELES[peor[0]], round(peor[1] * 100, 2)

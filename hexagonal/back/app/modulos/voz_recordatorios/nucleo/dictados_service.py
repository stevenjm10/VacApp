"""Propone lo que se entendió de un dictado y guarda lo que la persona confirma."""
from dataclasses import dataclass, field
from datetime import date
from uuid import UUID, uuid4

from app.comun.nucleo.archivos_service import exigir_archivos
from app.comun.nucleo.auth_service import SesionFinca
from app.comun.nucleo.errores import Conflicto, exigir
from app.comun.nucleo.puertos import Transaccion
from app.modulos.voz_recordatorios.nucleo import fechas, interprete_service
from app.modulos.voz_recordatorios.nucleo.puertos import Interprete, Repos


@dataclass(frozen=True)
class NuevoDictado:
    animal_id: UUID
    referencia_audio: UUID
    texto: str
    clave_idempotencia: UUID = field(default_factory=uuid4)


def extraer_tratamiento(texto: str) -> dict:
    # shortcut: no llama todavía a la IA; reemplazar por el modelo de lenguaje que
    # saque tipo, producto, dosis, frecuencia, fecha_inicio y fecha_fin del texto.
    return {
        "tipo": None,
        "producto": None,
        "dosis": None,
        "frecuencia_cantidad": None,
        "frecuencia_unidad": None,
        "fecha_inicio": None,
        "fecha_fin": None,
        "indicado_por": None,
        "notas": texto,
    }


class DictadosService:
    def __init__(self, transaccion: Transaccion[Repos], interprete: Interprete):
        self.transaccion = transaccion
        self.interprete = interprete

    def interpretar(self, texto: str, hoy: date | None, animal_id: UUID | None, sesion: SesionFinca) -> dict:
        """Propone las novedades y recordatorios de un dictado. No guarda nada."""
        hoy = hoy or date.today()
        if animal_id:  # antes de llamar a la IA
            with self.transaccion() as t:
                exigir(t.animales.especie(animal_id, sesion.finca_id), "Animal no encontrado")
        # Sin transacción abierta: la IA puede tardar varios segundos
        propuestas, pendientes = self.interprete.extraer(texto, hoy)
        with self.transaccion() as t:
            animales = t.animales.de_la_finca(sesion.finca_id)

        def con_animal(p: dict) -> dict:
            elegido, posibles = interprete_service.candidatos(p["animal"], animales, animal_id)
            return p | {"mencion": p["animal"], "animal_id": elegido, "candidatos": posibles}

        recordatorios = []
        for p in pendientes:
            repite = bool(p.get("cada_cantidad") and p.get("cada_unidad") and p["cada_cantidad"] > 0)
            recordatorios.append(con_animal(p) | {
                "vence": fechas.vencimiento(p, hoy),
                "repetir_cantidad": p["cada_cantidad"] if repite else None,
                "repetir_unidad": p["cada_unidad"] if repite else None,
            })
        return {
            "novedades": [con_animal(p) for p in interprete_service.aplicaciones_y_novedades(propuestas, hoy)],
            "recordatorios": recordatorios,
        }

    def guardar(self, d: NuevoDictado, sesion: SesionFinca) -> dict:
        """Guarda el dictado y devuelve el borrador del tratamiento para que la persona lo revise."""
        with self.transaccion() as t:
            exigir(t.animales.especie(d.animal_id, sesion.finca_id), "Animal no encontrado")
            exigir_archivos(t.archivos, "AUDIO", [d.referencia_audio], sesion)
            dictado = t.dictados.guardar(d, sesion.usuario_id)
            if not dictado:
                raise Conflicto("Esa clave de idempotencia ya se usó")
        borrador = extraer_tratamiento(d.texto) | {"animal_id": d.animal_id, "dictado_id": dictado["id"]}
        return {"dictado": dictado, "borrador": borrador}

"""Adaptadores en memoria: con ellos el núcleo se prueba sin PostgreSQL, sin Groq y sin los modelos."""
from contextlib import contextmanager
from copy import deepcopy
from datetime import UTC, datetime
from types import SimpleNamespace
from uuid import UUID, uuid4

from app.comun.nucleo.auth_service import SesionFinca

AHORA = datetime(2026, 12, 30, 15, tzinfo=UTC)


def sesion(nombre="Ana", finca_id: UUID | None = None) -> SesionFinca:
    return SesionFinca(uuid4(), finca_id or uuid4(), nombre, "La Esperanza", "ana@ejemplo.com", None)


class TransaccionEnMemoria:
    """Como la de verdad: si algo falla deshace todo, y no deja abrir una dentro de otra."""

    def __init__(self, **repos):
        self.repos = SimpleNamespace(**repos)
        self.abierta = False

    @contextmanager
    def __call__(self):
        assert not self.abierta, "Se abrió una transacción dentro de otra"
        self.abierta = True
        antes = {nombre: deepcopy(vars(repo)) for nombre, repo in vars(self.repos).items()}
        try:
            yield self.repos
        except BaseException:
            for nombre, estado in antes.items():
                vars(getattr(self.repos, nombre)).update(estado)
            raise
        finally:
            self.abierta = False


class AnimalesEnMemoria:
    def __init__(self):
        self.filas = {}

    def agregar(self, finca_id, especie="bovino", **datos):
        animal_id = uuid4()
        vacio = {"nombre": None, "arete": None, "lote": None}
        self.filas[animal_id] = {"id": animal_id, "finca_id": finca_id, "especie": especie} | vacio | datos
        return animal_id

    def especie(self, animal_id, finca_id):
        animal = self.filas.get(animal_id)
        return animal["especie"] if animal and animal["finca_id"] == finca_id else None

    def de_la_finca(self, finca_id):
        return [a for a in self.filas.values() if a["finca_id"] == finca_id]


class ArchivosEnMemoria:
    def __init__(self):
        self.filas = {}

    def agregar(self, finca_id, tipo="FOTO"):
        archivo_id = uuid4()
        self.filas[archivo_id] = {"finca_id": finca_id, "tipo": tipo, "ruta": f"{finca_id}/{archivo_id}.jpg"}
        return archivo_id

    def cuantos(self, tipo, ids, finca_id):
        return sum(f["tipo"] == tipo and f["finca_id"] == finca_id for i, f in self.filas.items() if i in ids)

    def rutas(self, ids):
        return {i: self.filas[i]["ruta"] for i in ids}


class AlmacenEnMemoria:
    def __init__(self):
        self.datos = {}

    def guardar(self, ruta, datos):
        self.datos[ruta] = datos

    def leer(self, ruta):
        return self.datos[ruta]

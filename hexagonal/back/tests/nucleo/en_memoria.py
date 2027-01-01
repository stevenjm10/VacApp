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

    def guardar(self, usuario_id, tipo, ruta, huella, clave):
        if any(f.get("clave") == clave for f in self.filas.values()):
            return None
        archivo_id = uuid4()
        self.filas[archivo_id] = {"id": archivo_id, "usuario_id": usuario_id, "tipo": tipo, "ruta": ruta, "clave": clave,
                                  "finca_id": UUID(ruta.split("/")[0])}
        return self.filas[archivo_id]

    def guardado(self, clave, usuario_id):
        return next((f for f in self.filas.values() if (f.get("clave"), f.get("usuario_id")) == (clave, usuario_id)), None)

    def ruta(self, archivo_id, finca_id):
        archivo = self.filas.get(archivo_id)
        return archivo["ruta"] if archivo and archivo["finca_id"] == finca_id else None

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


class CambiosEnMemoria:
    """`tablas` son los repositorios donde vive cada entidad."""

    def __init__(self, **tablas):
        self.tablas, self.filas, self.personas = tablas, [], {}

    def __deepcopy__(self, memo):  # los repositorios los copia la transacción
        return self

    def quien_cambio(self, entidad_id, campos):
        return next((self.personas[f["usuario_id"]] for f in reversed(self.filas)
                     if f["entidad_id"] == entidad_id and set(campos) & f["detalle"]["despues"].keys()), None)

    def actualizar(self, entidad, entidad_id, valores):
        self.tablas[entidad].filas[entidad_id] |= valores
        return dict(self.tablas[entidad].filas[entidad_id])

    def registrar(self, usuario_id, entidad, entidad_id, detalle):
        self.filas.append({"usuario_id": usuario_id, "entidad": entidad, "entidad_id": entidad_id, "detalle": detalle,
                           "persona": self.personas.get(usuario_id), "fecha": AHORA})

    def de(self, ids):
        return [f for f in self.filas if str(f["entidad_id"]) in {str(i) for i in ids}]

    def en_pantalla(self, valor):
        return (valor.isoformat() if hasattr(valor, "isoformat") else valor) or None

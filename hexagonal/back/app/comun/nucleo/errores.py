"""Lo que puede salir mal, sin hablar de HTTP: app/errores.py decide con qué estado se responde."""
from typing import TypeVar

T = TypeVar("T")


class ErrorDelNucleo(Exception):
    """Su mensaje se puede mostrar a la persona."""


class DatosInvalidos(ErrorDelNucleo):
    """Los datos no cuadran entre sí."""


class NoAutorizado(ErrorDelNucleo):
    """Falta la sesión o no sirve."""


class NoEncontrado(ErrorDelNucleo):
    """No existe o es de otra finca: para la persona es lo mismo."""


class Conflicto(ErrorDelNucleo):
    """Choca con algo que ya existe."""


class DatoCambiado(ErrorDelNucleo):
    """Otra persona cambió lo mismo después de que se leyó."""


class ArchivoMuyGrande(ErrorDelNucleo):
    """Pasa del tamaño máximo."""


class FormatoNoAceptado(ErrorDelNucleo):
    """No es una foto o un audio que se pueda leer."""


class NoSirve(ErrorDelNucleo):
    """Se entiende lo que se pide, pero con eso no se puede trabajar."""


class LimiteAlcanzado(ErrorDelNucleo):
    """Demasiados pedidos; `segundos` es cuánto hay que esperar."""

    def __init__(self, mensaje: str, segundos: int):
        super().__init__(mensaje)
        self.segundos = segundos


class ServicioExterno(ErrorDelNucleo):
    """Falló un servicio del que se depende."""


class SinConfigurar(ErrorDelNucleo):
    """Ese servicio no está configurado en el servidor."""


def exigir(valor: T | None, mensaje: str) -> T:
    """Lo buscado, o NoEncontrado si no está."""
    if valor is None:
        raise NoEncontrado(mensaje)
    return valor

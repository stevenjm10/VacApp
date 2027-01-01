"""Lo que animales necesita de otros módulos. Lo conecta app/main.py, así animales no los importa."""
from collections.abc import Callable

_en_finca: Callable[..., bool] | None = None
_de_animal: Callable[..., bool] | None = None
_tareas_cumplidas: Callable[..., list[dict]] | None = None


def registrar_verificadores_dictado(en_finca: Callable[..., bool], de_animal: Callable[..., bool]) -> None:
    global _en_finca, _de_animal
    _en_finca, _de_animal = en_finca, de_animal


def existe_dictado_en_finca(cur, dictado_id, animal_id, finca_id) -> bool:
    if _en_finca is None:
        raise RuntimeError("Falta registrar los verificadores de dictados")
    return _en_finca(cur, dictado_id, animal_id, finca_id)


def existe_dictado_de_animal(cur, dictado_id, animal_id) -> bool:
    if _de_animal is None:
        raise RuntimeError("Falta registrar los verificadores de dictados")
    return _de_animal(cur, dictado_id, animal_id)


def registrar_tareas_cumplidas(tareas: Callable[..., list[dict]]) -> None:
    global _tareas_cumplidas
    _tareas_cumplidas = tareas


def tareas_cumplidas(cur, finca_id, desde, hasta) -> list[dict]:
    if _tareas_cumplidas is None:
        raise RuntimeError("Falta registrar las tareas cumplidas")
    return _tareas_cumplidas(cur, finca_id, desde, hasta)

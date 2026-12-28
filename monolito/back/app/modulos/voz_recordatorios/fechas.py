"""Cuentas de fechas de lo dictado. Las hace el servidor, no la IA."""
from calendar import monthrange
from datetime import date, timedelta

DIAS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"]


def sumar(dia: date, cantidad: int, unidad: str) -> date:
    if unidad == "meses":
        anio, mes = divmod(dia.month - 1 + cantidad, 12)
        anio, mes = dia.year + anio, mes + 1
        return date(anio, mes, min(dia.day, monthrange(anio, mes)[1]))
    return dia + timedelta(days=cantidad * (7 if unidad == "semanas" else 1))


def vencimiento(dicho: dict, hoy: date) -> date | None:
    """Fecha del primer aviso según lo dicho. None si no se dijo cuándo."""
    try:
        if dicho.get("fecha"):
            return date.fromisoformat(dicho["fecha"])
        if dicho.get("dia_semana"):
            # "el lunes" es el próximo lunes, nunca hoy
            return hoy + timedelta(days=(DIAS.index(dicho["dia_semana"]) - hoy.weekday() - 1) % 7 + 1)
        for cantidad, unidad in (("en_cantidad", "en_unidad"), ("cada_cantidad", "cada_unidad")):
            if dicho.get(cantidad) and dicho.get(unidad):
                return sumar(hoy, dicho[cantidad], dicho[unidad])
    except (ValueError, OverflowError):
        return None
    return None


def ocurrio(dicho: dict, hoy: date) -> date | None:
    """Día en que pasó algo. None si fue antes y no se dijo cuándo: la persona lo elige."""
    if dicho.get("cuando") != "antes":
        return hoy
    try:
        if dicho.get("fecha"):
            dia = date.fromisoformat(dicho["fecha"])
        elif dicho.get("dia_semana"):
            # "el lunes" ya pasado es el último lunes, nunca hoy
            dia = hoy - timedelta(days=(hoy.weekday() - DIAS.index(dicho["dia_semana"]) - 1) % 7 + 1)
        elif dicho.get("hace_cantidad") and dicho.get("hace_unidad"):
            dia = sumar(hoy, -dicho["hace_cantidad"], dicho["hace_unidad"])
        else:
            return None
    except (ValueError, OverflowError):
        return None
    return dia if dia <= hoy else None


def ultimo_dia(inicio: date, cantidad: int, unidad: str) -> date | None:
    """«Por 5 días» desde el lunes termina el viernes: el primer día cuenta."""
    try:
        return max(inicio, sumar(inicio, cantidad, unidad) - timedelta(days=1))
    except (ValueError, OverflowError):
        return None

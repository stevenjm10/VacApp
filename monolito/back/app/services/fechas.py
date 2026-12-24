"""Cuentas de fechas de los recordatorios. Las hace el servidor, no la IA."""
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

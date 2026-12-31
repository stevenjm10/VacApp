"""VAC-35: el núcleo no conoce FastAPI, PostgreSQL ni la IA; de eso se encargan los adaptadores."""
import ast
import sys
from pathlib import Path

from app.comun.nucleo import errores as nucleo
from app.errores import CODIGOS, ESTADOS

APP = Path(__file__).parents[1] / "app"
# Solo calculan: no abren conexiones ni archivos
CALCULAN = {"jwt", "bcrypt", "segno"}
# Son de la biblioteca estándar, pero hablan con el exterior
HABLAN_AFUERA = {"http", "smtplib", "socket", "sqlite3", "ssl", "subprocess", "urllib"}
PERMITIDOS = (sys.stdlib_module_names - HABLAN_AFUERA) | CALCULAN
# Todavía mezclan reglas con SQL y FastAPI. Se borra cada uno al separarlo
PENDIENTES = {"comun", "modulos/animales", "modulos/vision", "modulos/voz_recordatorios"}


def importados(archivo: Path):
    for nodo in ast.walk(ast.parse(archivo.read_text(encoding="utf-8"))):
        if isinstance(nodo, ast.ImportFrom):
            yield "." * nodo.level + (nodo.module or "")
        elif isinstance(nodo, ast.Import):
            yield from (a.name for a in nodo.names)


def es_del_nucleo(nombre: str) -> bool:
    return nombre.startswith("app.") and "nucleo" in nombre.split(".")


def test_el_nucleo_no_importa_nada_de_afuera():
    archivos = [a for a in APP.rglob("*.py") if "nucleo" in a.relative_to(APP).parts]
    assert archivos
    assert [f"{a.relative_to(APP).as_posix()} importa {n}" for a in archivos for n in importados(a)
            if n.split(".")[0] not in PERMITIDOS and not es_del_nucleo(n)] == []


def test_el_sql_solo_esta_en_los_adaptadores():
    faltas = []
    for archivo in APP.rglob("*.py"):
        ruta = archivo.relative_to(APP)
        carpeta = ruta.parts[0] if ruta.parts[0] != "modulos" else "/".join(ruta.parts[:2])
        if carpeta == "database" or "adaptadores" in ruta.parts or carpeta in PENDIENTES:
            continue
        if any(isinstance(n, ast.Attribute) and n.attr in ("execute", "executemany", "cursor")
               for n in ast.walk(ast.parse(archivo.read_text(encoding="utf-8")))):
            faltas.append(ruta.as_posix())
    assert faltas == []


def test_cada_error_del_nucleo_tiene_su_estado_http():
    assert set(ESTADOS) == set(nucleo.ErrorDelNucleo.__subclasses__())
    assert set(ESTADOS.values()) <= set(CODIGOS)

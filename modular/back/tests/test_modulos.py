"""VAC-34: un módulo usa a otro solo por su interfaz pública."""
import ast
from pathlib import Path

APP = Path(__file__).parents[1] / "app"


def importados(archivo: Path):
    for nodo in ast.walk(ast.parse(archivo.read_text(encoding="utf-8"))):
        if isinstance(nodo, ast.ImportFrom) and nodo.module:
            yield nodo.module
            yield from (f"{nodo.module}.{a.name}" for a in nodo.names)
        elif isinstance(nodo, ast.Import):
            yield from (a.name for a in nodo.names)


def test_nadie_entra_en_las_tripas_de_otro_modulo():
    faltas = []
    for archivo in APP.rglob("*.py"):
        partes = archivo.relative_to(APP).parts
        propio = partes[1] if partes[0] == "modulos" and len(partes) > 2 else None
        for nombre in importados(archivo):
            trozos = nombre.split(".")
            if trozos[:2] != ["app", "modulos"] or len(trozos) < 4 or trozos[2] == propio:
                continue
            interfaz = ast.parse((APP / "modulos" / trozos[2] / "__init__.py").read_text(encoding="utf-8"))
            publicos = [c.value for n in ast.walk(interfaz) if isinstance(n, ast.Assign)
                        and any(getattr(t, "id", "") == "__all__" for t in n.targets) for c in n.value.elts]
            if trozos[3] not in publicos:
                faltas.append(f"{archivo.relative_to(APP)} usa {nombre}")
    assert faltas == []

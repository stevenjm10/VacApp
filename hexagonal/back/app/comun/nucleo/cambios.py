"""Corrige un registro y guarda quién lo cambió, cuándo y qué decía antes (RN-06)."""
from app.comun.nucleo.auth_service import SesionFinca
from app.comun.nucleo.errores import DatoCambiado
from app.comun.nucleo.puertos import Cambios


def exigir_vigente(repo: Cambios, actual: dict, cambios: dict, visto: dict) -> None:
    """Rechaza la corrección si otra persona ya cambió esos mismos campos. `actual` es el registro apartado."""
    ver = repo.en_pantalla
    pisados = [
        campo for campo, valor in cambios.items()
        if campo in visto and ver(actual[campo]) not in (ver(visto[campo]), ver(valor))
    ]
    if pisados:
        persona = repo.quien_cambio(actual["id"], pisados) or "Otra persona"
        raise DatoCambiado(f"{persona} cambió esto mientras lo corregías.")


def corregir(repo: Cambios, entidad: str, actual: dict, cambios: dict, sesion: SesionFinca) -> dict:
    """`actual` es el registro apartado para cambiarlo. Un texto vacío borra el dato."""
    if not cambios:
        return actual
    nuevo = repo.actualizar(entidad, actual["id"], {campo: valor or None for campo, valor in cambios.items()})
    # Se compara lo guardado, no lo enviado: reenviar lo mismo no cuenta como cambio
    distintos = [campo for campo in cambios if nuevo[campo] != actual[campo]]
    if distintos:
        repo.registrar(sesion.usuario_id, entidad, actual["id"], {
            "antes": {c: actual[c] for c in distintos}, "despues": {c: nuevo[c] for c in distintos},
        })
    return actual | nuevo

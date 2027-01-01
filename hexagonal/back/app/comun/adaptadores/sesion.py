"""Quién hace el pedido. Todas las rutas que piden sesión usan `Sesion`."""
from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.comun.nucleo.auth_service import SesionFinca
from app.comun.nucleo.cuentas_service import CuentasService
from app.comun.nucleo.errores import NoAutorizado
from app.database.auth_repository import AuthRepositoryPg
from app.database.transaccion import transaccion

cuentas = CuentasService(transaccion(cuentas=AuthRepositoryPg))


def sesion_actual(
    credencial: Annotated[HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))],
) -> SesionFinca:
    if not credencial:
        raise NoAutorizado("Inicia sesión para continuar.")
    return cuentas.sesion(credencial.credentials)


Sesion = Annotated[SesionFinca, Depends(sesion_actual)]

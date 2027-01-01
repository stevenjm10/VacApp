"""Abre la transacción de cada operación con cuentas; las reglas están en AuthService."""
from typing import Any, Protocol

from app.comun.nucleo.auth_service import AuthService, SesionFinca
from app.comun.nucleo.puertos import AuthRepository, Transaccion


class Repos(Protocol):
    cuentas: AuthRepository


class CuentasService:
    def __init__(self, transaccion: Transaccion[Repos]):
        self.transaccion = transaccion

    def crear(self, **datos) -> tuple[str, SesionFinca]:
        with self.transaccion() as t:
            return AuthService(t.cuentas).registrar(**datos)

    def entrar(self, identificador: str, password: str) -> tuple[str, SesionFinca]:
        with self.transaccion() as t:
            return AuthService(t.cuentas).login(identificador, password)

    def sesion(self, token: str) -> SesionFinca:
        with self.transaccion() as t:
            return AuthService(t.cuentas).resolver_sesion(token)

    def personas(self, sesion: SesionFinca) -> list[dict[str, Any]]:
        with self.transaccion() as t:
            return t.cuentas.personas(sesion.finca_id)

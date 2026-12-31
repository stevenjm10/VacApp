"""Envía correos por SMTP. Las claves llegan por el entorno; sin SMTP_HOST no se envía nada."""
import os
import smtplib
import ssl
from email.message import EmailMessage


def configurado() -> bool:
    return all(os.environ.get(clave) for clave in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "APP_URL"))


def direccion_web() -> str:
    return os.environ["APP_URL"].rstrip("/")


def enviar(para: str, asunto: str, texto: str) -> None:
    mensaje = EmailMessage()
    mensaje["From"] = f"VacApp <{os.environ['SMTP_USER']}>"
    mensaje["To"] = para
    mensaje["Subject"] = asunto
    mensaje.set_content(texto)
    contexto = ssl.create_default_context()  # exige un certificado válido
    with smtplib.SMTP(os.environ["SMTP_HOST"], int(os.environ.get("SMTP_PORT") or 587), timeout=20) as servidor:
        servidor.starttls(context=contexto)
        servidor.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
        servidor.send_message(mensaje)

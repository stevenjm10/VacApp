"""Dónde quedan las fotos y los audios: en S3 si hay ARCHIVOS_S3 (AWS); si no, en una carpeta."""
import os
from functools import cache
from pathlib import Path

import boto3

BUCKET = os.environ.get("ARCHIVOS_S3")
CARPETA = Path(os.environ.get("ARCHIVOS_DIR", "/archivos"))


@cache
def _s3():
    return boto3.client("s3")  # usa el perfil de la instancia: no hay claves que guardar


def guardar(ruta: str, datos: bytes):
    if BUCKET:
        _s3().put_object(Bucket=BUCKET, Key=ruta, Body=datos)
        return
    destino = CARPETA / ruta
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(datos)


def leer(ruta: str) -> bytes:
    if BUCKET:
        return _s3().get_object(Bucket=BUCKET, Key=ruta)["Body"].read()
    return (CARPETA / ruta).read_bytes()

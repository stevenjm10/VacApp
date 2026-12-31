"""Los modelos que miran la foto: uno busca al animal (VAC-26) y dos, señales (VAC-73). Aquí no se decide qué decirle a la persona."""
from functools import cache
from io import BytesIO
from pathlib import Path
from threading import Lock

import numpy as np
import onnxruntime
from PIL import Image, ImageOps

from app.modulos.vision.nucleo.analisis_service import area
from app.modulos.vision.nucleo.puertos import Caja, FotoIlegible

MODELO = "HerdHealthVision + EfficientNet-B3"
PESOS = Path(__file__).with_name("pesos")
MAXIMO_PIXELES = 50_000_000  # una foto enorme llenaría la memoria del servidor
MEDIA = np.float32([0.485, 0.456, 0.406])
DESVIACION = np.float32([0.229, 0.224, 0.225])
SANA = 1  # en los dos modelos «sana» es la segunda clase
LADO = 416  # el cuadro que espera YOLOX
GANADO = [17, 18, 19]  # caballo, oveja y vaca: de espaldas, YOLOX confunde la vaca con un caballo
_PASOS = np.concatenate([np.full(((LADO // paso) ** 2, 1), paso) for paso in (8, 16, 32)])
_CELDAS = np.concatenate([np.stack(np.meshgrid(range(LADO // p), range(LADO // p)), -1).reshape(-1, 2) for p in (8, 16, 32)])

_uno_a_la_vez = Lock()  # el servidor tiene dos núcleos: así un análisis no frena al resto de la app


@cache
def _cargar(nombre: str) -> onnxruntime.InferenceSession:
    opciones = onnxruntime.SessionOptions()
    opciones.intra_op_num_threads = 1
    opciones.enable_cpu_mem_arena = False  # devuelve la memoria al terminar cada foto
    return onnxruntime.InferenceSession(PESOS / nombre, opciones, providers=["CPUExecutionProvider"])


def abrir(datos: bytes) -> Image.Image:
    """La foto derecha y en RGB."""
    try:
        foto = Image.open(BytesIO(datos))
        foto.draft("RGB", (900, 900))  # un JPG grande se lee reducido
        if foto.width * foto.height > MAXIMO_PIXELES:
            raise FotoIlegible("La foto es demasiado grande")
        return ImageOps.exif_transpose(foto).convert("RGB")
    except (OSError, ValueError, SyntaxError) as error:  # lo que lanza Pillow con una foto dañada
        raise FotoIlegible(str(error)) from error


def _pixeles(foto: Image.Image, lado: int) -> np.ndarray:
    return np.asarray(foto.resize((lado, lado), Image.Resampling.BILINEAR), "float32")


def _se_enciman(a: Caja, b: Caja) -> bool:
    comun = max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
    return comun > 0.45 * (area(a) + area(b) - comun)


def animales(foto: Image.Image) -> list[Caja]:
    """Dónde está cada animal en la foto, del más grande al más pequeño."""
    escala = LADO / max(foto.size)
    ancho, alto = (max(1, round(lado * escala)) for lado in foto.size)
    entrada = np.full((LADO, LADO, 3), 114, "float32")  # la foto entera; lo que sobra va en gris
    entrada[:alto, :ancho] = np.asarray(foto.resize((ancho, alto), Image.Resampling.BILINEAR))[:, :, ::-1]
    with _uno_a_la_vez:
        salida = _cargar("yolox-tiny.onnx").run(None, {"images": entrada.transpose(2, 0, 1)[None]})[0][0]
    seguridad = salida[:, 4] * salida[:, 5:][:, GANADO].max(1)
    centro, tamano = (salida[:, :2] + _CELDAS) * _PASOS, np.exp(salida[:, 2:4]) * _PASOS
    cajas = np.hstack([centro - tamano / 2, centro + tamano / 2]) / [ancho, alto, ancho, alto]
    vistos: list[Caja] = []
    for i in np.argsort(-seguridad):
        if seguridad[i] < 0.3:
            break
        caja = tuple(cajas[i].tolist())
        if not any(_se_enciman(caja, otra) for otra in vistos):  # el modelo repite el mismo animal
            vistos.append(caja)
    return sorted(vistos, key=area, reverse=True)


def problemas(foto: Image.Image) -> tuple[float, float]:
    """Qué tan seguro está cada modelo, de 0 a 1, de que algo no se ve sano."""
    with _uno_a_la_vez:
        normal = ((_pixeles(foto, 224) / 255 - MEDIA) / DESVIACION).transpose(2, 0, 1)
        herd = _cargar("herdhealthvision.onnx").run(None, {"x": normal[None]})[0][0]
        b3 = _cargar("efficientnet-b3.onnx").run(None, {"x": _pixeles(foto, 300)[None]})[0][0]
    return 1 - float(herd[SANA]), 1 - float(b3[SANA])

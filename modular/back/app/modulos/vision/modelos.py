"""Los dos modelos que miran la foto (VAC-73). Aquí no se decide qué decirle a la persona."""
from functools import cache
from io import BytesIO
from pathlib import Path
from threading import Lock

import numpy as np
import onnxruntime
from PIL import Image, ImageOps

MODELO = "HerdHealthVision + EfficientNet-B3"
PESOS = Path(__file__).with_name("pesos")
MAXIMO_PIXELES = 50_000_000  # una foto enorme llenaría la memoria del servidor
MEDIA = np.float32([0.485, 0.456, 0.406])
DESVIACION = np.float32([0.229, 0.224, 0.225])
SANA = 1  # en los dos modelos «sana» es la segunda clase

_uno_a_la_vez = Lock()  # el servidor tiene dos núcleos: así un análisis no frena al resto de la app


@cache
def _cargar(nombre: str) -> onnxruntime.InferenceSession:
    opciones = onnxruntime.SessionOptions()
    opciones.intra_op_num_threads = 1
    opciones.enable_cpu_mem_arena = False  # devuelve la memoria al terminar cada foto
    return onnxruntime.InferenceSession(PESOS / nombre, opciones, providers=["CPUExecutionProvider"])


def abrir(datos: bytes) -> Image.Image:
    """La foto derecha y en RGB. Lanza OSError o ValueError si no se puede leer."""
    foto = Image.open(BytesIO(datos))
    foto.draft("RGB", (900, 900))  # un JPG grande se lee reducido
    if foto.width * foto.height > MAXIMO_PIXELES:
        raise ValueError("La foto es demasiado grande")
    return ImageOps.exif_transpose(foto).convert("RGB")


def _pixeles(foto: Image.Image, lado: int) -> np.ndarray:
    return np.asarray(foto.resize((lado, lado), Image.Resampling.BILINEAR), "float32")


def problemas(foto: Image.Image) -> tuple[float, float]:
    """Qué tan seguro está cada modelo, de 0 a 1, de que algo no se ve sano."""
    with _uno_a_la_vez:
        normal = ((_pixeles(foto, 224) / 255 - MEDIA) / DESVIACION).transpose(2, 0, 1)
        herd = _cargar("herdhealthvision.onnx").run(None, {"x": normal[None]})[0][0]
        b3 = _cargar("efficientnet-b3.onnx").run(None, {"x": _pixeles(foto, 300)[None]})[0][0]
    return 1 - float(herd[SANA]), 1 - float(b3[SANA])

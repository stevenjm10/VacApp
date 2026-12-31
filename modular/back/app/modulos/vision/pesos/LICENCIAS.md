# Origen y licencia de los modelos

| Archivo | Modelo original | Licencia |
|---|---|---|
| `herdhealthvision.onnx` | [HerdHealthVision](https://github.com/harunkor/HerdHealthVision) | MIT |
| `efficientnet-b3.onnx` | [EfficientNet-B3-Cattle-Disease](https://huggingface.co/xprotocol/EfficientNet-B3-Cattle-Disease) | Apache 2.0 |
| `yolox-tiny.onnx` | [YOLOX-Tiny](https://github.com/Megvii-BaseDetection/YOLOX), versión 0.1.1rc0 | Apache 2.0 |

`yolox-tiny.onnx` es el archivo original, sin cambios. Su SHA-256 es
`427cc366d34e27ff7a03e2899b5e3671425c262ea2291f88bb942bc1cc70b0f7`.

Cambios en los otros dos: se convirtieron a ONNX y sus pesos se guardan en 16 bits. No se volvieron a entrenar.

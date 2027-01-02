# VAC-74 · Conectar los modelos con la API y guardar los análisis

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-74](https://vacapp-uce.atlassian.net/browse/VAC-74) |
| Requisitos | RF-11, RF-13 |
| Pull requests | [70](https://github.com/stevenjm10/VacApp/pull/70) |
| Página del expediente | [03 · Requisitos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/753665) |

## Para qué

La app necesita un solo lugar para enviar fotos y recibir el resultado.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Recibe las fotos, las analiza y guarda el resultado con el modelo usado | `test_analisis.py`, con los modelos de verdad | Cumple |
| 2 | Se consulta el historial de análisis de un animal | `test_analisis.py` | Cumple |
| 3 | Funciona en QA sin dejar lenta la app | Medido en QA, abajo | Cumple |
| 4 | Si falla, la app lo dice y deja reintentar | `test_analisis.py`: responde 502, no guarda y el reintento no duplica | Cumple |
| 5 | Usa las respuestas de VAC-27 | Esa tarea está por hacer | Pendiente |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /analisis` | `animal_id` y de 1 a 3 `fotos`. Devuelve `nivel`, `motivo` y `modelo` |
| `GET /analisis?animal_id=` | Los análisis de un animal, del más reciente al más antiguo |
| `estimaciones` | Columnas nuevas `nivel` y `clave_idempotencia`; `valor` es la seguridad en % |

## Cómo está hecho

- `modelos.py` solo corre los modelos. `analisis_service.py` aplica la regla de VAC-73 y guarda.
- Los modelos se convirtieron a ONNX: 38 MB en vez de 159 y sin instalar PyTorch. En 67 fotos el nivel fue el mismo antes y después de guardar los pesos en 16 bits.
- Se analiza una foto a la vez y con un solo núcleo, para no frenar al resto.
- Con varias fotos manda la peor. Que cada modelo vea algo en una foto distinta no cuenta como acuerdo.

## Medidas

50 fotos de VAC-73 enviadas a la API, con el servidor corriendo en una computadora:

| Medida | Resultado |
|---|---|
| Tiempo por foto | 0,7 s; el más lento, 1,1 s |
| Memoria de la API con los dos modelos | 259 MB como máximo |
| Otra consulta mientras analiza | 0,17 s |
| 25 enfermas | 22 veterinario, 2 revisar, 1 sin señales |
| 25 sanas | 0 veterinario, 9 revisar, 16 sin señales |

En QA, el 31 de diciembre de 2026, con 14 fotos de vacas enviadas una tras otra:

| Medida | Resultado |
|---|---|
| Tiempo por foto | 0,55 s; la más lenta, 1,4 s |
| Otra consulta, sin analizar | 0,11 s |
| Otra consulta mientras analiza | 0,10 s; la más lenta, 0,21 s |
| Errores | 0 |

No se midieron varias personas analizando a la vez.

## Pendiente

- Sumar las respuestas de VAC-27, que solo pueden subir el nivel.

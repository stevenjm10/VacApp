# VAC-28 · Buscar problemas de salud en las fotos

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Isis Altamirano |
| Revisa | Julián Guevara |
| Jira | [VAC-28](https://vacapp-uce.atlassian.net/browse/VAC-28) |
| Requisitos | RF-11, RF-13 |
| Pull requests | [PR 63](https://github.com/stevenjm10/VacApp/pull/63) (ficha); implementación ya integrada en `modular/dev` ([PR 70](https://github.com/stevenjm10/VacApp/pull/70), [PR 71](https://github.com/stevenjm10/VacApp/pull/71)) |
| Página del expediente | [08 · Análisis de fotos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/851969) |

## Para qué

Avisar de algo que conviene revisar a partir de 1 a 3 fotos del animal, sin dar un diagnóstico y sin
calcular el peso: el cálculo del peso con una sola foto se descartó en VAC-73 porque fallaba demasiado.
Las señales visibles se complementan con las preguntas cortas de VAC-27.

## Decisión de VAC-73 (cerrada el 28/12/2026)

- **Modelos:** HerdHealthVision y EfficientNet-B3 juntos (MIT y Apache 2.0), convertidos a ONNX.
- **Regla:** si los dos ven algo en la misma foto → «Llama al veterinario»; si lo ve uno → «Conviene
  revisar»; si ninguno → «Sin señales visibles», aclarando que no significa que el animal esté sano.
  Las respuestas de VAC-27 solo pueden subir el nivel, nunca bajarlo.
- **Fotos que se piden:** el animal completo y, si algo llama la atención, esa zona de cerca.
- No se muestra el nombre de la enfermedad ni se calcula peso.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Acepta de 1 a 3 fotos | [PR 70](https://github.com/stevenjm10/VacApp/pull/70), ya integrado: `POST /analisis` con `Field(min_length=1, max_length=3)`, `test_analisis.py` | Cumple |
| 2 | Informa posibles señales, no un diagnóstico | `MOTIVOS` en `analisis_service.py`: habla de «algo fuera de lo normal», sin nombre de enfermedad ni diagnóstico | Cumple |
| 3 | Uno de tres resultados, con motivo | `NIVELES` = `SIN_SENALES`, `REVISAR`, `VETERINARIO`; cada uno devuelve `motivo` y `test_analisis.py` comprueba la regla de los dos modelos | Cumple |
| 4 | «Sin señales visibles» aclara que no significa que el animal esté sano | `MOTIVOS["SIN_SENALES"]` y `test_sin_senales_aclara_que_no_es_estar_sano` | Cumple |
| 5 | Se anota cuántos problemas encuentra y cuántas falsas alarmas da con fotos de prueba | Medición con las 1.314 fotos etiquetadas de VAC-25: los dos modelos juntos encuentran el 76 % de los problemas, con 4 % de falsas alarmas. El detalle está en la ficha de VAC-63 (PR 88) y en la [página 08](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/851969) | Cumple |
| 6 | El resultado queda en la bitácora | `POST /analisis` guarda en `estimaciones` (`tipo='SALUD'`, con `nivel`, `valor`, `modelo`); [PR 71](https://github.com/stevenjm10/VacApp/pull/71) lo añade a la ficha y, desde VAC-27 (PR 87), también a la bitácora general de la finca | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /analisis` | `animal_id` y de 1 a 3 `fotos`; devuelve `nivel`, `motivo`, `modelo`, `analizado_por` |
| `GET /analisis?animal_id=` | Historial de análisis del animal |
| VAC-73 | Decisión de modelos, fotos y licencias; descarta el peso por foto |
| VAC-25 | 1.314 fotos etiquetadas de vacas sanas y con problemas (Julián) |
| VAC-27 | Preguntas cortas sobre lo que nota la persona (Julián); pueden subir el nivel |
| VAC-63 | Medición de los modelos con las fotos de VAC-25 (PR 88) |
| VAC-74 | API con los dos modelos y guardado del resultado (Steven, PR 70) |
| VAC-75 | Pantalla «Analizar» y entrada en el historial de la ficha (Steven, PR 71) |

## Cómo está hecho

- Se trabaja desde `modular/dev`, no desde `monolito/dev`.
- La regla de los tres resultados vive en `analisis_service.py` y los modelos en `modelos.py`, dentro de
  `modular/back/app/modulos/vision`; el peso ya no se calcula.
- Resultado y motivo viajan juntos; el texto evita palabras de diagnóstico.
- Los PR 70 y 71 ya están integrados en `modular/dev`, junto con VAC-27 (PR 87) para la bitácora de la finca.
- Este PR es solo documentación: no toca `modular/back/app/modulos/vision/__init__.py`, que en
  `modular/dev` ya publica `router`.

## Pendiente

- Medir en QA.

## Fuera de esta tarea

- Preparar el conjunto de fotos de prueba (VAC-25, Julián).
- Preguntas cortas sobre lo que nota la persona (VAC-27, Julián).
- Elegir el modelo (VAC-73, Steven) y conectar el análisis con la API (VAC-74, Steven).

# VAC-28 · Buscar problemas de salud en las fotos

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Isis Altamirano |
| Revisa | Steven Morales |
| Jira | [VAC-28](https://vacapp-uce.atlassian.net/browse/VAC-28) |
| Requisitos | RF-11, RF-13 |
| Pull requests | — |
| Página del expediente | [08 · Análisis de fotos](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/748341) |

## Para qué

Avisar de algo que conviene revisar a partir de 1 a 3 fotos del animal, sin dar un diagnóstico y sin
calcular el peso: el cálculo del peso con una sola foto se descartó porque fallaba demasiado (VAC-73).
Las señales visibles se complementan con las preguntas cortas de VAC-27.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Acepta de 1 a 3 fotos | Pendiente de implementar el endpoint en `modular/back/app/modulos/vision` | Pendiente |
| 2 | Informa posibles señales, no un diagnóstico | Pendiente de conectar el modelo elegido en VAC-73 | Pendiente |
| 3 | Resultado uno de tres: sin señales visibles, conviene revisar o llama al veterinario, y dice por qué | Pendiente | Pendiente |
| 4 | «Sin señales visibles» aclara que no significa que el animal esté sano | Pendiente | Pendiente |
| 5 | Se anota cuántos problemas encuentra y cuántas falsas alarmas da con fotos de prueba | Pendiente; las fotos de prueba prepara Julián en VAC-25 | Pendiente |
| 6 | El resultado queda en la bitácora | Pendiente; la conexión con la API y el historial corresponden a VAC-74 | Pendiente |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `modular/back/app/modulos/vision` | Módulo reservado para el análisis de fotos (`__init__.py` documenta el alcance; aún sin código) |
| VAC-73 | Prueba los modelos y elige cuál se usa; hasta que cierre no se fija el modelo de esta tarea |
| VAC-25 | Fotos de prueba de vacas sanas y con problemas, con origen y licencia |
| VAC-27 | Preguntas cortas sobre lo que nota la persona; se juntan con este resultado |
| VAC-74 | Conecta los modelos con la API, guarda los análisis y expone el historial |

## Cómo está hecho

- Se trabaja desde `modular/dev`, no desde `monolito/dev`.
- No se calcula peso ni se estima salud a partir de una medida: solo se buscan posibles señales visibles.
- Resultado y motivo siempre viajan juntos; el texto evita palabras de diagnóstico.
- La selección del modelo queda bloqueada por VAC-73; lo demás (contrato, validación de 1 a 3 fotos y
  criterios de evaluación con las fotos de VAC-25) se puede empezar ahora.

## Pendiente

- Esperar a que Steven cierre VAC-73 para elegir el modelo y su licencia.
- Implementar el análisis en `modular/back/app/modulos/vision` y probarlo con las fotos de VAC-25.
- Registrar aciertos y falsas alarmas, y conectar el resultado con la bitácora junto a VAC-74.

## Fuera de esta tarea

- Preparar el conjunto de fotos de prueba (VAC-25, Julián).
- Preguntas cortas sobre lo que nota la persona (VAC-27, Julián).
- Elegir el modelo (VAC-73, Steven) y conectar el análisis con la API (VAC-74, Steven).

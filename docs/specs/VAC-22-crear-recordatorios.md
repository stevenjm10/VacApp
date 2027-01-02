# VAC-22 · Crear recordatorios desde el audio

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | David Chalán |
| Revisa | Julián Guevara |
| Jira | [VAC-22](https://vacapp-uce.atlassian.net/browse/VAC-22) |
| Requisitos | RF-09 (CA-19), RN-08 |
| Pull requests | [PR 24](https://github.com/stevenjm10/VacApp/pull/24) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

No olvidar vacunas ni refuerzos.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Entiende «cada 15 días» o «el lunes» | Prueba local con Groq con las dos frases; fechas con pruebas automáticas | Cumple |
| 2 | Muestra fecha y repetición antes de guardar | Tarjetas revisadas en la prueba local | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /recordatorios` | Guarda un recordatorio confirmado |
| Tarjeta Recordatorio | Animal, tipo, fecha y repetición |

## Cómo está hecho

- La IA identifica lo dicho y el servidor calcula la fecha.
- «El lunes» es el próximo lunes, nunca hoy. «Cada 15 días» avisa primero en 15 días.
- Si no se dice cuándo, la persona elige la fecha.
- El identificador lo crea el teléfono: reintentar no duplica.

## Pendiente

- Probar en un teléfono. Solo se probó en una computadora.
- Que lo pruebe otra persona: hasta ahora lo probó quien lo programó.
- Probar en QA. Falta comprobar que tenga la clave de voz (ver [infra/README.md](../../infra/README.md)).

## Fuera de esta tarea

- Ver y completar recordatorios (VAC-23).
- Notificaciones al teléfono (VAC-24).

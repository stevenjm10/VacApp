# VAC-21 · Convertir el dictado en novedades por animal

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | David Chalán |
| Revisa | Steven Morales |
| Jira | [VAC-21](https://vacapp-uce.atlassian.net/browse/VAC-21) |
| Requisitos | RF-08 (CA-16 a CA-18), RN-07, RN-08 |
| Pull requests | [PR 23](https://github.com/stevenjm10/VacApp/pull/23), [PR 31](https://github.com/stevenjm10/VacApp/pull/31) |
| Página del expediente | [04 · Registro de decisiones](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/720965) |

## Para qué

Que la IA llene el registro y la persona solo revise y confirme.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Reconoce animal, tipo, producto y dosis | Prueba local con Groq: vacuna aftosa, dos mililitros | Cumple |
| 2 | Un dictado puede nombrar varios animales | Prueba local con Lola y Luna | Cumple |
| 3 | Si hay nombres repetidos, pregunta cuál es | Prueba local con dos vacas llamadas Lola | Cumple |
| 4 | Nada se guarda sin confirmar | Prueba local y pruebas automáticas de confirmar y descartar | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /dictados/interpretar` | Propone novedades y recordatorios; no guarda |
| Tarjetas | Corregir, confirmar o descartar cada propuesta |

## Cómo está hecho

- Groq, modelo `openai/gpt-oss-120b`, con respuesta en formato fijo (ADR-012).
- A Groq va el texto, no la lista de animales: el animal se busca en el servidor.
- Al confirmar se usan `/tratamientos` o `/bitacoras`, con una clave para no duplicar.
- PR 31: se puede cambiar el animal reconocido y los errores salen en español.

## Pendiente

- Probar en un teléfono. Solo se probó en una computadora.
- Que lo pruebe otra persona: hasta ahora lo probó quien lo programó.
- Probar en QA. Falta comprobar que tenga la clave de voz (ver [infra/README.md](../../infra/README.md)).
- Con nombres repetidos, la lista solo ofrece los animales de ese nombre.
- La fecha de la aplicación es la de hoy.
- Lo confirmado no queda enlazado al audio.
- La foto o el motivo de su falta (RN-05) depende de VAC-16.

## Fuera de esta tarea

- Recordatorios (VAC-22).
- Pantalla para iniciar sesión.

# VAC-20 · Grabar un audio y convertirlo en texto

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | David Chalán |
| Revisa | Steven Morales |
| Jira | [VAC-20](https://vacapp-uce.atlassian.net/browse/VAC-20) |
| Requisitos | RF-08 (CA-15) |
| Pull requests | [PR 19](https://github.com/stevenjm10/VacApp/pull/19) |
| Página del expediente | [04 · Registro de decisiones](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/720965) |

## Para qué

Registrar sin tener que escribir: la persona habla y ve el texto para corregirlo.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Graba desde la app y muestra el texto en español | Prueba local con Groq: «Hoy vacuné a la vaca Lola» | Cumple en computadora |
| 2 | Se puede corregir el texto | A mano en la caja de texto y prueba automática | Cumple |
| 3 | La clave de voz no está en el repositorio | La clave va en `monolito/.env`, que Git ignora | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /dictados/transcribir` | Recibe el audio y devuelve el texto |
| Botón Grabar | Graba y deja corregir el texto |

## Cómo está hecho

- Groq, modelo `whisper-large-v3-turbo`, en español (ADR-012).
- La clave solo la usa el servidor. El audio no se guarda en este paso.
- Acepta WebM, OGG, MP4, MP3 y WAV, hasta 10 MB.

## Pendiente

- Probar en un teléfono. Solo se probó en una computadora.
- Que lo pruebe otra persona: hasta ahora lo probó quien lo programó.
- Probar en QA. Falta comprobar que tenga la clave de voz (ver [infra/README.md](../../infra/README.md)).
- La voz puede escribir mal nombres o productos (por ejemplo, «Aptosa» por «aftosa»).

## Fuera de esta tarea

- Interpretar el texto (VAC-21).
- Guardar el archivo de audio (VAC-18).

# VAC-45 · Diagramas de sistema y arquitectura (C4)

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Steven Morales |
| Revisa | Isis Altamirano |
| Jira | [VAC-45](https://vacapp-uce.atlassian.net/browse/VAC-45) |
| Requisitos | — |
| Pull requests | [PR 2](https://github.com/stevenjm10/VacApp/pull/2) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Mostrar VacApp, sus usuarios y los servicios externos, para explicar la arquitectura y comparar cada versión.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Contexto, contenedores y componentes del monolito | Los tres diagramas de [arquitectura.md](../arquitectura.md) | Cumple |
| 2 | Muestra los servicios de voz, visión y notificaciones | Comparación con el código de `monolito/dev`, 24/12/2026 | Cumple |

## Cómo está hecho

- Se escriben en Mermaid, así que los cambios se ven en cada pull request.
- Línea punteada: todavía no existe en el código.
- El 24/12/2026 pasaron a línea continua la voz, la IA y los recordatorios. Leer el QR quedó punteado hasta terminar VAC-12 y VAC-13.

## Pendiente

- Repetir el nivel 3 para el monolito modular y la versión hexagonal, en sus sprints.

## Fuera de esta tarea

- Diagramas de clases y secuencia (VAC-43).

# VAC-47 · Definir cómo probamos y quién aprueba

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | David Chalán |
| Revisa | Isis Altamirano |
| Jira | [VAC-47](https://vacapp-uce.atlassian.net/browse/VAC-47) |
| Requisitos | Plan de pruebas y QA |
| Pull requests | [PR 13](https://github.com/stevenjm10/VacApp/pull/13) |
| Página del expediente | [07 · Plan de pruebas y QA](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/819201) |

## Para qué

Que nada llegue a `main` sin revisar.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Tech Lead revisa de dev a qa; QA aprueba a main y DevOps integra | Escrito en la lista de QA y en la página 07 | Definido; falta aplicarlo |
| 2 | Lista de comprobación de QA en docs/ | Archivo en el repositorio | Cumple |
| 3 | Al pasar QA, el equipo publica en main | Todavía no se ha hecho una publicación con este proceso | Pendiente |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| [lista-qa.md](../lista-qa.md) | Quién aprueba, lista de comprobación y registro |

## Cómo está hecho

- Nadie prueba lo que programó.

## Pendiente

- Usar la lista en la primera publicación a `main`.
- Elegir quién prueba las tareas de voz y recordatorios.

## Fuera de esta tarea

- Pipeline de CI/CD (VAC-51, VAC-53, VAC-55).

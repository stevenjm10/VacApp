# VAC-55 · Crear producción y publicar desde main

| Campo | Valor |
|---|---|
| Estado | Por hacer. Vence el 27/12/2026 |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-55](https://vacapp-uce.atlassian.net/browse/VAC-55) |
| Requisitos | RNF-01, RNF-03 |
| Pull requests | — |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Tener la versión que se presenta el 4 de enero de 2027.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Entorno separado de QA, con su base de datos | Laboratorio 201434 y los mismos archivos de `infra/` | Preparado, sin crear |
| 2 | Solo publica desde `main`, con aprobación de un integrante | Entorno `produccion` de GitHub, con David como aprobador | Configurado, sin usar |
| 3 | Numera la versión y guarda la lista de cambios | Etiqueta `v1-monolito` | Pendiente |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `ambiente.sh encender produccion` | El mismo comando que en QA |
| Imagen | La misma que se probó en QA. Si el código no pasó por QA, el CI se detiene |

## Cómo está hecho

- No hay archivos propios de producción: solo cambia el nombre del ambiente.

## Pendiente

- Que entren las correcciones de la web y la API, y probarlas en QA.
- Que David apruebe el paso a `monolito/main`.
- Iniciar el laboratorio, encender y guardar la dirección en GitHub.

## Fuera de esta tarea

- Dominio propio (VAC-57).

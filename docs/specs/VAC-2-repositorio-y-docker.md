# VAC-2 · Preparar repositorio, ramas y Docker

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Steven Morales |
| Revisa | Isis Altamirano |
| Jira | [VAC-2](https://vacapp-uce.atlassian.net/browse/VAC-2) |
| Requisitos | — |
| Pull requests | [PR 1](https://github.com/stevenjm10/VacApp/pull/1) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Que todo el equipo levante la misma app y trabaje sin pisarse.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | La app arranca con un solo comando de Docker Compose | El CI la levanta en cada pull request, en «Arranca con Docker» | Cumple |
| 2 | Cada tarea usa su rama con la clave de Jira y un pull request hacia la `dev` de su arquitectura | El CI revisa la rama y el título | Cumple |
| 3 | El README explica cómo empezar | Revisión | Cumple |
| 4 | La versión del sprint queda marcada como `v1-monolito` | Etiqueta en Git | Pendiente: se pone al publicar en `monolito/main` |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `docker compose up --build`, en `monolito` | Web en el puerto 5173, API en el 8000 y PostgreSQL en el 5432, solo para esa computadora |
| Ramas | `dev`, `qa` y `main` por cada arquitectura |

## Cómo está hecho

- [docker-compose.yml](../../monolito/docker-compose.yml) levanta tres servicios: `db`, `back` y `front`. Cada uno espera a que el anterior responda.
- Los cambios en `back/app` y `front/src` se ven sin reiniciar.
- La base usa la hora de Ecuador.

## Pendiente

- Poner la etiqueta `v1-monolito` cuando David apruebe el paso a `monolito/main`.

## Fuera de esta tarea

- Crear los servidores de AWS (VAC-52 y VAC-55).

# VAC-51 · CI en cada pull request

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Steven Morales |
| Revisa | Isis Altamirano |
| Jira | [VAC-51](https://vacapp-uce.atlassian.net/browse/VAC-51) |
| Requisitos | — |
| Pull requests | [PR 3](https://github.com/stevenjm10/VacApp/pull/3), [PR 10](https://github.com/stevenjm10/VacApp/pull/10) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Que cada cambio se compruebe solo antes de entrar.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | GitHub Actions compila y prueba la API y la web | Comprobaciones «API» y «Web» | Cumple |
| 2 | Valida la clave de Jira en la rama y en el título | [revisar-pr.sh](../../.github/scripts/revisar-pr.sh), con 13 casos de prueba propios | Cumple |
| 3 | Camino `feature` → `dev` → `qa` → `main` | El mismo script y las reglas de GitHub | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| Hacia `dev` | Se integra sin aprobación. El CI debe estar en verde por acuerdo del equipo |
| Hacia `qa` y `main` | GitHub exige una aprobación y el CI en verde |

## Cómo está hecho

- Un solo flujo, [ci.yml](../../.github/workflows/ci.yml), comprueba y publica.
- Las pruebas de la API usan un PostgreSQL real.
- «Arranca con Docker» levanta la app completa y comprueba que la web llega a la API.
- Qué hacer si algo falla está en el [README](../../README.md).

## Pendiente

- Añadir la carpeta de cada arquitectura nueva al empezar su sprint.

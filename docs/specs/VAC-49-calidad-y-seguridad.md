# VAC-49 · Análisis de calidad y seguridad

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Steven Morales |
| Revisa | Isis Altamirano |
| Jira | [VAC-49](https://vacapp-uce.atlassian.net/browse/VAC-49) |
| Requisitos | RNF-03 |
| Pull requests | [PR 4](https://github.com/stevenjm10/VacApp/pull/4), [PR 6](https://github.com/stevenjm10/VacApp/pull/6), [PR 7](https://github.com/stevenjm10/VacApp/pull/7) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Encontrar fallos en el código, las dependencias y las imágenes antes de publicar.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | SonarCloud, Dependabot y auditoría de npm y Python | Se ven en cada pull request y en GitHub | Cumple |
| 2 | Trivy revisa las imágenes Docker | Tres revisiones dentro de «Arranca con Docker» | Cumple |
| 3 | Un problema crítico con solución detiene el despliegue | «Imagen» solo se ejecuta si pasan las demás comprobaciones | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| Trivy | Detiene el cambio si hay un fallo crítico con solución |
| `npm audit` | Detiene el cambio si hay algo crítico |
| `pip-audit` | Solo avisa, porque no distingue la gravedad |
| SonarCloud | Solo informa: errores, seguridad y cobertura del código nuevo |
| Dependabot | Propone actualizaciones cada semana |

## Cómo está hecho

- Todo está en [ci.yml](../../.github/workflows/ci.yml), [dependabot.yml](../../.github/dependabot.yml) y [sonar-project.properties](../../sonar-project.properties).
- Las dependencias de Python se fijan con su huella y las acciones externas, por commit.
- Los contenedores no se ejecutan como administrador.

## Fuera de esta tarea

- Pruebas de carga (VAC-50).

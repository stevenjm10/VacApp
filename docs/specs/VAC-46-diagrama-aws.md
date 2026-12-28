# VAC-46 · Diagrama de infraestructura en AWS

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Steven Morales |
| Revisa | Isis Altamirano |
| Jira | [VAC-46](https://vacapp-uce.atlassian.net/browse/VAC-46) |
| Requisitos | RNF-06 |
| Pull requests | [PR 2](https://github.com/stevenjm10/VacApp/pull/2) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Saber qué se crea en la nube antes de gastar crédito.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | QA y producción separados | Diagrama de [infraestructura.md](../infraestructura.md) | Cumple |
| 2 | Incluye dominio, API Gateway, balanceador, instancias, base y fotos | Comparación con [ambiente.yaml](../../infra/ambiente.yaml) | Cumple |
| 3 | Anota el costo y lo que permite la cuenta | Página 06, secciones de costos y límites | Cumple |

## Cómo está hecho

- Cada ambiente vive en su propio laboratorio, con USD 50 de crédito.
- Un ambiente encendido cuesta cerca de USD 0,10 por hora.
- El dominio es opcional: el laboratorio no permite registrarlo.
- Línea punteada: es opcional, o todavía no se ha usado. Los dos ambientes ya existen.

## Fuera de esta tarea

- Crear los ambientes (VAC-52 y VAC-55).

# VAC-55 · Crear producción y publicar desde main

| Campo | Valor |
|---|---|
| Estado | En curso. Vence el 27/12/2026 |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-55](https://vacapp-uce.atlassian.net/browse/VAC-55) |
| Requisitos | RNF-01, RNF-03 |
| Pull requests | [PR 30](https://github.com/stevenjm10/VacApp/pull/30) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Tener la versión que se presenta el 4 de enero de 2027.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Entorno separado de QA, con su base de datos | Creado el 24/12/2026 en el laboratorio 201434, otra cuenta de AWS. Tardó 9 minutos y pasaron 13 pruebas de punta a punta. El entorno sigue creado, pero apagado | Cumple |
| 2 | Solo publica desde `main`, con aprobación de un integrante | Entorno `produccion` de GitHub, con David como aprobador | Configurado, sin usar |
| 3 | Numera la versión y guarda la lista de cambios | Etiqueta `v1-monolito` | Pendiente |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| Dirección de producción | https://tupp68mxb6.execute-api.us-east-1.amazonaws.com. Es la definitiva, pero **hoy no responde**: producción está apagada para no gastar crédito. Al encenderla conserva esta misma dirección |
| `ambiente.sh encender produccion` | El mismo comando que en QA |
| Imagen | La misma que se probó en QA. Si el código no pasó por QA, el CI se detiene |

## Cómo está hecho

- No hay archivos propios de producción: solo cambia el nombre del ambiente.
- Como `monolito/main` todavía no tiene la app, se creó y se probó con la versión que ya había pasado por QA (`monolito-1b0aa81`). Se hizo con una copia temporal del script; el repositorio no cambió.
- `ambiente.sh encender produccion` instala la versión aprobada en `main`. Hasta que exista, el comando se detiene al preparar las instancias.
- Quedó apagada, no eliminada. Los dos servidores y la base siguen en AWS, detenidos. El balanceador se quita al apagar y se vuelve a crear al encender.
- La base está vacía: se borró el usuario de prueba de la app, no la cuenta de AWS.

## Pendiente

- Que entren las correcciones de la web y la API, y probarlas en QA.
- Que David apruebe el paso a `monolito/main`.
- Encender producción, comprobar la versión final y guardar la dirección en GitHub.
- Escribir la clave de voz, según [infra/README.md](../../infra/README.md). Sin ella el dictado no funciona.
- Revisar la base hacia el 31/12/2026: AWS la vuelve a encender sola a los siete días.

## Fuera de esta tarea

- Dominio propio (VAC-57).

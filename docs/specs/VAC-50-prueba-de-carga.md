# VAC-50 · Prueba de carga

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-50](https://vacapp-uce.atlassian.net/browse/VAC-50) |
| Pull requests | [78](https://github.com/stevenjm10/VacApp/pull/78) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Comprobar que la app aguanta a 20 personas a la vez antes de la presentación.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | k6 con 20 usuarios a la vez | Guion infra/carga.js, 2 minutos contra QA | Cumple |
| 2 | Menos de 1 % de errores | 0 errores en 3.397 peticiones, en QA | Cumple |
| 3 | p95 menor a 500 ms | 129 ms en QA, medido desde Ecuador | Cumple |

## Qué se encontró

La API abría una conexión nueva a la base en cada petición, y a veces dos. En la computadora, abrirla tarda 36 ms y consultar tarda 0,09 ms. Ahora guarda hasta 10 conexiones libres y las reutiliza.

| Medida, 20 usuarios | Antes | Ahora |
|---|---|---|
| p95 | 537 ms | 23 ms |
| Promedio | 268 ms | 16 ms |
| Errores | 0 | 0 |

Se midió en Windows, donde abrir una conexión cuesta más que en Linux.

## Medidas en QA

31 de diciembre de 2026, con la versión modular, dos instancias y el balanceador:

| Medida, 20 usuarios | Resultado |
|---|---|
| Peticiones | 3.397, unas 25 por segundo |
| Errores | 0 |
| Promedio | 100 ms |
| p95 | 129 ms |
| La más lenta | 408 ms |

El análisis de fotos se midió aparte, en [VAC-74](VAC-74-analizar-fotos.md).

## Cómo está hecho

- Cada persona entra una vez, abre el inicio, abre una ficha y, una de cada cinco veces, anota una novedad.
- Cada corrida crea su propia finca de prueba, con clave al azar. No toca los datos de otras fincas.
- No usa el dictado ni el análisis de fotos.
- Antes de prestar una conexión libre, la API comprueba que siga viva. Si la base se reinició, abre otra.

## Para repetirla

k6 run -e URL=https://direccion-de-qa/api infra/carga.js

## Fuera de esta tarea

- Borrar la finca de prueba de QA: la app no tiene cómo borrar fincas.

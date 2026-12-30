# VAC-50 · Prueba de carga

| Campo | Valor |
|---|---|
| Estado | En curso |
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
| 1 | k6 con 20 usuarios a la vez | Guion infra/carga.js, 50 segundos en una computadora | Falta en QA |
| 2 | Menos de 1 % de errores | 0 errores en 1.319 peticiones, en una computadora | Falta en QA |
| 3 | p95 menor a 500 ms | 23 ms en una computadora | Falta en QA |

## Qué se encontró

La API abría una conexión nueva a la base en cada petición, y a veces dos. En la computadora, abrirla tarda 36 ms y consultar tarda 0,09 ms. Ahora guarda hasta 10 conexiones libres y las reutiliza.

| Medida, 20 usuarios | Antes | Ahora |
|---|---|---|
| p95 | 537 ms | 23 ms |
| Promedio | 268 ms | 16 ms |
| Errores | 0 | 0 |

Se midió en Windows, donde abrir una conexión cuesta más que en Linux. En QA la mejora puede ser menor.

## Cómo está hecho

- Cada persona entra una vez, abre el inicio, abre una ficha y, una de cada cinco veces, anota una novedad.
- Cada corrida crea su propia finca de prueba, con clave al azar. No toca los datos de otras fincas.
- No usa el dictado ni el análisis de fotos.
- Antes de prestar una conexión libre, la API comprueba que siga viva. Si la base se reinició, abre otra.

## Pendiente

- Correrlo en QA con el modular publicado: k6 run -e URL=https://direccion-de-qa/api infra/carga.js
- Medir aparte el análisis de fotos, que usa más procesador.

## Fuera de esta tarea

- Borrar la finca de prueba de QA: la app no tiene cómo borrar fincas.

# VAC-55 · Crear producción y publicar desde main

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-55](https://vacapp-uce.atlassian.net/browse/VAC-55) |
| Requisitos | RNF-01, RNF-03 |
| Pull requests | [PR 30](https://github.com/stevenjm10/VacApp/pull/30), [PR 56](https://github.com/stevenjm10/VacApp/pull/56) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Tener la versión que se presenta el 4 de enero de 2027.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Entorno separado de QA, con su base de datos | Creado el 24/12/2026 en el laboratorio 201434, otra cuenta de AWS. Tardó 9 minutos y pasaron 13 pruebas de punta a punta. El 27/12/2026 se actualizó con las mismas protecciones que QA | Cumple |
| 2 | Solo publica desde `main`, con aprobación de un integrante | El 27/12/2026 David aprobó el [PR 56](https://github.com/stevenjm10/VacApp/pull/56) y luego autorizó la publicación en GitHub | Cumple |
| 3 | Numera la versión y guarda la lista de cambios | Etiqueta [`v1-monolito`](https://github.com/stevenjm10/VacApp/tree/v1-monolito), con la lista de cambios en su mensaje | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| Dirección de producción | https://tupp68mxb6.execute-api.us-east-1.amazonaws.com. Es la definitiva, pero **hoy no responde**: producción está apagada para no gastar crédito. Al encenderla conserva esta misma dirección |
| `ambiente.sh encender produccion` | El mismo comando que en QA |
| Imagen | La misma que se probó en QA. Si el código no pasó por QA, el CI se detiene |

## Cómo está hecho

- No hay archivos propios de producción: solo cambia el nombre del ambiente.
- `ambiente.sh encender produccion` instala la versión aprobada en `main`: hoy, `monolito-89cdaf5`, la misma imagen que se probó en QA.
- Encenderla tarda unos 12 minutos.
- Quedó apagada, no eliminada. Los dos servidores y la base siguen en AWS, detenidos. El balanceador se quita al apagar y se vuelve a crear al encender.
- La base está vacía: se borraron las fincas de prueba.

## Pruebas del 27/12/2026 en producción

| Qué | Resultado |
|---|---|
| Uso de la API, con voz e IA reales | Bien |
| Pantallas en tamaño de teléfono: cuenta, registro, inventario, ficha y QR con cámara simulada | 12 de 12 |
| Seguridad: inyección, 22 rutas sin sesión, acceso a otra finca, archivos disfrazados y claves en la web | 22 de 25 |
| AWS: entrada solo por HTTPS, balanceador interno, base no pública, y discos y base cifrados | Bien |

Las tres que faltan:

- Cabeceras de seguridad en la web: hechas en el [PR 49](https://github.com/stevenjm10/VacApp/pull/49), sin publicar.
- Límite de intentos de contraseña y documentación de la API visible en producción: [VAC-79](https://vacapp-uce.atlassian.net/browse/VAC-79).

## Pendiente

- Probar en un teléfono real.
- Usar la plantilla del PR 49 al encender, hasta que llegue a `main`. La anterior volvería a abrir el balanceador a internet.
- Revisar la base hacia el 03/01/2027: AWS la vuelve a encender sola a los siete días.

## Fuera de esta tarea

- Dominio propio (VAC-57).

# VAC-15 · Ficha de cada animal con su historial

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Julián Guevara |
| Revisa | David Chalán |
| Jira | [VAC-15](https://vacapp-uce.atlassian.net/browse/VAC-15) |
| Requisitos | RF-03, RF-05, RN-02 |
| Pull requests | Por abrir. Necesita antes el de VAC-14 |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Ver en una sola pantalla todo lo que se sabe de un animal o un lote, sin confundirlo con otro del mismo nombre.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Muestra edad, peso, alimentación, vacunas, vitaminas y tratamientos | `Ficha.test.jsx`, `historial.test.jsx` y navegador a 390 y 1440 px | La pantalla cumple. Hoy ninguna ruta guarda el peso ni la alimentación: ver Pendiente |
| 2 | Historial ordenado por fecha desde el nacimiento | `historial.test.jsx`: de lo más reciente al nacimiento, como en Figma | Cumple |
| CA-11 | La novedad aparece con su autor y sus fotos | `Ficha.test.jsx` | Cumple |
| RF-03 | El QR se ve, se descarga y se imprime desde la ficha | Navegador a 390 y 1440 px, con un animal de 46 registros y con un lote: el archivo es el mismo que da la API, y el PDF tiene una sola hoja en A4, carta y horizontal | Cumple. Falta imprimirlo en papel y leerlo con un teléfono |
| RN-02 | Solo la propia finca y el animal correcto | `test_ficha.py` y `Ficha.test.jsx`: dos Lunas con aretes 031 y 058 no se mezclan; desde otra finca, 404 | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `/animales/{id}` | La ficha. Se abre desde el inventario o con su dirección |
| [historial.js](../../monolito/front/src/historial.js) | Edad, próximo control e historial ya ordenado, sin depender de la pantalla |

De dónde sale cada dato. No cambia la API:

| Dato | Ruta |
|---|---|
| Nombre, especie, sexo, edad, vacunas, vitaminas y tratamientos | `GET /tratamientos/ficha/{id}` |
| Observaciones, peso y alimentación | `GET /bitacoras` con el `animal_id` |
| Fotos | `GET /archivos/{id}`, solo al tocar «Ver fotos», para no gastar datos |
| Próximo control | `GET /recordatorios`, el pendiente más cercano |
| Código QR | `GET /animales/{id}/qr`, solo al abrirlo |

## Cómo está hecho

- El animal se busca siempre por su id, nunca por su nombre.
- «Ver QR» abre el código dentro de la ficha, como en Figma ([celular](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-12282), [computadora](https://www.figma.com/design/6Q6XZS450jUcEev5ZhAvRw/VacApp?node-id=629-12536)). El código no se guarda en el teléfono: sin conexión se avisa y se puede intentar otra vez.
- Si falla la ficha o la bitácora se muestra el error, no un historial a medias. Si fallan los recordatorios, solo se avisa de eso.
- Un animal de otra finca y uno que no existe dan el mismo aviso.
- La bitácora guarda la fecha escrita a mano como medianoche UTC. En Ecuador sería el día anterior, así que se lee solo la fecha.
- Volver conserva los filtros del inventario.
- Vacunas, vitaminas, tratamientos, peso, alimentación y último registro van en una sola tarjeta. Lo que falta dice «Sin registrar». Si el animal aún no tiene registros, el botón de dictar va antes que el resumen.

## Diferencias con Figma

- El filtro del historial usa la lista del teléfono en vez de una hoja.
- No está «Editar»: la API aún no permite editar un animal. Queda como función futura.
- No está «Fotos de Mora»: el historial visual es del análisis de fotos.

## Pendiente

- Guardar peso y alimentación. La base tiene las columnas y `GET /bitacoras` las devuelve, pero `POST /bitacoras` no las recibe, tampoco en el [PR 25](https://github.com/stevenjm10/VacApp/pull/25) (VAC-16). Depende de Isis Altamirano. Hace falta:
  - aceptar `alimentacion` (texto) y `peso_real_kg` (mayor que 0), los dos opcionales;
  - guardarlos en la novedad y llevar el peso a `ultimo_peso_real_kg` del animal;
  - actualizar el contrato OpenAPI y sus pruebas.
- Confirmar con el equipo el orden del historial: el criterio también se puede leer como «empezando por el nacimiento».

## Fuera de esta tarea

- Dictar desde la ficha con el animal ya elegido. Por ahora el botón lleva al dictado de Inicio.

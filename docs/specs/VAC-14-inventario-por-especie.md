# VAC-14 · Lista de animales con símbolos por especie

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Julián Guevara |
| Revisa | David Chalán |
| Jira | [VAC-14](https://vacapp-uce.atlassian.net/browse/VAC-14) |
| Requisitos | RF-04, RN-02, RNF-09 |
| Pull requests | Por abrir. Necesita antes el [PR 33](https://github.com/stevenjm10/VacApp/pull/33) y el de VAC-12 |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Encontrar un animal o un lote de la finca en segundos, tocando su símbolo o escribiendo su nombre o arete.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Muestra los 4 símbolos: bovino, ovino, porcino y avícola | `Inventario.test.jsx` y navegador a 390 y 1440 px, comparado con Figma | Cumple |
| 2 | Se combina con la búsqueda por nombre o arete | `Inventario.test.jsx`: «luna» da dos animales y con Ovinos queda uno | Cumple |
| CA-08 | Al tocar bovinos salen solo bovinos | `Inventario.test.jsx` | Cumple |
| CA-09 | Un filtro sin resultados lo explica y se puede quitar | `Inventario.test.jsx` y navegador | Cumple |

Falta probarlo en un teléfono real y con un inventario de cientos de animales.

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `/animales` | El inventario. Los filtros van en la dirección: `?especie=ovino&buscar=luna`, `?ver=lotes` |
| `/animales/registrar` | El formulario de VAC-11 |
| `/recordatorios` | La lista de VAC-23 |
| [estilos.css](../../monolito/front/src/estilos.css) | Colores, letra y botones del sistema de diseño, para las demás pantallas |
| [rutas.jsx](../../monolito/front/src/rutas.jsx) | `useRuta`, `ir` y `Enlace` para cambiar de pantalla |

No cambia la API: usa `GET /animales` y `GET /recordatorios`, que ya devuelven solo lo de la finca.

## Cómo está hecho

- La lista se pide una vez y se filtra en el teléfono: responde al instante y no gasta datos en cada letra.
- La búsqueda no distingue tildes ni mayúsculas.
- Los animales con arete llevan su placa amarilla; los lotes, el símbolo de su especie y su cantidad.
- Al elegir una especie salen también sus lotes. Sin filtros, los lotes están en su pestaña.
- El próximo control sale de los recordatorios. Si no cargan, el inventario se ve igual.
- Las piezas están en `src/componentes` por tamaño (átomos, moléculas y organismos) y las pantallas en `src/paginas`.
- La letra Nunito se sirve desde la propia app. No se añadió ninguna librería de componentes ni de rutas.

## Diferencias con Figma

- Figma muestra el lote de un animal con arete. La base no guarda los dos a la vez, así que se muestra la especie y la raza.
- Bitácora y Reportes no están en el menú porque su pantalla aún no existe; las añade quien las haga.
- Los filtros de especie son solo símbolos, como en Figma. Llevan nombre para el lector de pantalla, pero RNF-09 pide texto al lado.

## Pendiente

- Que el equipo decida si los filtros llevan texto visible (RNF-09).

## Fuera de esta tarea

- La ficha que se abre al tocar un animal (VAC-15).
- El aspecto de las pantallas de VAC-1, VAC-11, VAC-21 y VAC-23.

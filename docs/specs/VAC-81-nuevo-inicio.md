# VAC-81 · Rediseñar la pantalla de Inicio

| Campo | Valor |
|---|---|
| Estado | En revisión |
| Responsable | Steven Morales |
| Revisa | David Chalán |
| Jira | [VAC-81](https://vacapp-uce.atlassian.net/browse/VAC-81) |
| Pull requests | [PR 60](https://github.com/stevenjm10/VacApp/pull/60) |

## Para qué

El botón de dictar ocupaba casi toda la pantalla y lo que había que hacer en la finca quedaba abajo. Ahora se abre lo más usado con un toque y se ve qué toca hoy.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Dictar, escanear un QR y registrar un animal se abren con un toque | `Inicio.test.jsx` prueba «Dictar»; los otros dos son enlaces a pantallas que ya existían | Cumple |
| 2 | Debajo están los controles vencidos y los de hoy, con lo atrasado primero | `Inicio.test.jsx` y navegador | Cumple |
| 3 | Si no hay nada para hoy, muestra el próximo control | `Inicio.test.jsx` y navegador | Cumple |
| 4 | En la computadora se ve cuántos animales hay y cuántos están en tratamiento | `Inicio.test.jsx`: un lote de 40 cuenta por 40, y un animal con dos tratamientos cuenta una vez | Cumple |
| 5 | Funciona en celular y computadora | Navegador a 320, 390 y 1440 px, con datos de ejemplo | Cumple. Falta verlo en un teléfono real |

## De dónde sale cada dato

No cambia la API.

| Dato | Ruta |
|---|---|
| Controles | `GET /recordatorios` |
| Total de animales, nombre y arete | `GET /animales` |
| En tratamiento | `GET /tratamientos/activos` |

## Cómo está hecho

- Los accesos salen de una lista en [Inicio.jsx](../../modular/front/src/paginas/Inicio.jsx). Para sumar «Analizar» (VAC-75) basta una línea: con cuatro, el celular los muestra de dos en dos.
- Se ven hasta cuatro controles. El resto está en «Ver todos».
- Si falla el total o el conteo de tratamientos, esa cifra no aparece. Si fallan los recordatorios, se avisa.

## Diferencias con lo anterior

- El dibujo de la vaca ya no está en Inicio. Sigue en la pantalla de dictado.
- El enlace «¿Qué puedo dictar?» de la computadora se quitó.

## Pendiente

- Pasar el diseño a Figma.

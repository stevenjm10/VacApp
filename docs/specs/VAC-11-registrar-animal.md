# VAC-11 · Registrar un animal con su arete

| Campo | Valor |
|---|---|
| Estado | Listo |
| Responsable | Isis Altamirano |
| Revisa | Steven Morales |
| Jira | [VAC-11](https://vacapp-uce.atlassian.net/browse/VAC-11) |
| Requisitos | RF-02, RN-03, RN-04 |
| Pull requests | [PR 14](https://github.com/stevenjm10/VacApp/pull/14), [PR 33](https://github.com/stevenjm10/VacApp/pull/33), [PR 34](https://github.com/stevenjm10/VacApp/pull/34) |
| Página del expediente | [05 · Arquitectura técnica](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/786433) |

## Para qué

Tener la ficha de cada animal desde su nacimiento, con un arete que no se repite en la finca y un QR ligado a ese animal.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Pide especie, nombre, arete, sexo y fecha de nacimiento | `RegistroAnimal.jsx` y `Animal` en `animales_service.py`; nombre, sexo y nacimiento opcionales para el lote | Cumple |
| 2 | No permite dos animales con el mismo arete en la finca | `uq_animales_finca_arete` + validación en `registrar_animal` (409, sin distinguir mayúsculas ni espacios); `test_el_arete_no_se_repite_en_la_finca` | Cumple |
| 3 | Permite registrar un lote sin aretes con su cantidad | `lote` + `cantidad >= 1` en `schema.sql`; `test_registro_animal.py` y `test_lote_con_su_cantidad` | Cumple |
| 4 | Arete en blanco, fecha futura o lote sin cantidad se rechazan | `StringConstraints(strip_whitespace=True)`, `nacimiento > date.today()`, `bool(lote) != bool(cantidad)` → 400 | Cumple |
| 5 | El QR lo crea el servidor y no se puede enviar a mano | `qr = str(uuid4())` al insertar; `Animal` no acepta `qr`; `test_arete_en_blanco_fecha_futura_y_qr_propio` | Cumple |

## Qué ve el resto del sistema

| Pieza | Qué ofrece |
|---|---|
| `POST /animales` | Registra animal con arete o lote con cantidad; devuelve `id`, `qr` y `registrado_por` (`usuario_id`) |
| `GET /animales` | Inventario de la finca, con filtro opcional por `especie` |
| `GET /animales/{animal_id}/qr` | Imagen PNG del QR para imprimir (VAC-12) |
| `RegistroAnimal.jsx` | Formulario de animal o de lote, con fecha máxima de hoy. Si el arete ya existe, abre la ficha de ese animal |

## Cómo está hecho

- `schema.sql`: columna `cantidad INT CHECK (cantidad > 0)` agregada con `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, e índice único parcial sobre `(finca_id, UPPER(BTRIM(arete)))`.
- `registrar_animal` valida arete XOR lote, arete único y fecha, y captura `UniqueViolation` para devolver 409.
- El QR es un UUID que se genera en el servidor; VAC-12 lo dibuja en PNG y VAC-13 lo escanea.

## Pendiente

- Probar impresión y lectura del QR en un teléfono real (VAC-12/VAC-13).

## Fuera de esta tarea

- Editar un animal ya registrado (Figma lo muestra, la API no lo permite).

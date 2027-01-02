# VAC-54 · Generar la app móvil de QA y de producción

| Campo | Valor |
|---|---|
| Estado | En curso |
| Responsable | Steven Morales |
| Revisa | Isis Altamirano |
| Jira | [VAC-54](https://vacapp-uce.atlassian.net/browse/VAC-54) |
| Pull requests | [PR 107](https://github.com/stevenjm10/VacApp/pull/107) |
| Página del expediente | [06 · Infraestructura y CI/CD](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/196616) |

## Para qué

Instalar VacApp en Android además de usarla en la web, y que se actualice sola.

## Criterios y comprobación

| N.º | Criterio | Cómo se comprobó | Resultado |
|---|---|---|---|
| 1 | Un APK para QA y otro para producción | El trabajo «App Android» del CI genera los dos | En curso |
| 2 | Cada uno con su API | Cada APK abre la web de su ambiente, que usa su propia API | Falta probarlo en un teléfono |
| 3 | El de producción va firmado | El CI comprueba la firma y que su huella sea la de `assetlinks.json` | Clave creada; falta ver la firma al llegar a `modular/qa` |
| 4 | La clave no está en el repositorio | Vive en dos secretos de GitHub. `movil/.gitignore` bloquea los archivos de clave | Cumple |
| 5 | Se actualiza sola | La app no guarda pantallas: muestra la web publicada | Falta probarlo en un teléfono |

## Cómo está hecho

- **Es una Trusted Web Activity:** abre la web con el Chrome del teléfono, a pantalla completa. No lleva código propio.
- **Por qué no Capacitor con la web adentro:** cada cambio obligaría a instalar otro APK. Apuntando a la web publicada sí se
  actualizaría, pero el navegador interno de Android no recibe los avisos push de VAC-24.
- **Lo demás no cambia:** la cámara, el micrófono, los avisos y el trabajo sin señal son los de la web.
- **La web y la app se reconocen** por la huella de la clave, en `/.well-known/assetlinks.json`. Si no coincide, la app
  funciona con la barra del navegador a la vista.
- Los enlaces de la web, como el QR de un animal, abren la app si está instalada.
- Instalar y crear la clave: [movil/README.md](../../movil/README.md).

## Pendiente

- Probar en un teléfono: abrir, cámara, dictado, avisos y modo avión.
- Si VAC-57 cambia la dirección de la web, cambiarla en `movil/app/build.gradle` y reinstalar.

## Fuera de esta tarea

- Publicar en Google Play y hacer la app de iPhone. En iPhone se añade la web a la pantalla de inicio.

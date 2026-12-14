# CampoVet

App móvil y web para que el ganadero y el veterinario lleven la ficha sanitaria de cada animal
(bovino, porcino, ovino y avícola). El ganadero graba un audio con los síntomas, la IA arma un
borrador de ficha y el veterinario la completa por voz o a mano.

Proyecto de Arquitectura de Software, Universidad Central del Ecuador.

## Documentación

Toda la documentación vive en Confluence: [espacio CampoVet](https://altamirano-arq-soft.atlassian.net/wiki/spaces/CAMPOVET)

## Estructura

| Carpeta    | Contenido                          |
|------------|------------------------------------|
| `mobile/`  | App React Native (Expo) del ganadero |
| `web/`     | Panel React para veterinarios y clínicas |
| `backend/` | Spring Boot: monolito modular (hato, sanidad, atencion, seguimiento) |
| `docs/`    | Diagramas y decisiones de arquitectura |

## Ramas

- `main`: versión estable.
- `develop`: integración del equipo.
- `feature/<tarea>`: una rama por tarea, con pull request hacia `develop`.

## Cómo arrancar el proyecto

Requisitos: JDK 21, Maven, Node.js LTS, Docker Desktop y Git.
El código se agregará en la clase práctica de monolito.

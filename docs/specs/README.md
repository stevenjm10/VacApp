# Documentación por tarea

Cada tarea de Jira tiene su ficha: para qué es, cómo se comprobó, cómo está hecha y qué falta.

Va una ficha por tarea, en su propio archivo y en su propia página: no se juntan varias. Que sea corta, de unas 50 líneas.

La misma ficha está en Confluence, en
[13 · Documentación por tarea](https://vacapp-uce.atlassian.net/wiki/spaces/V/pages/2162707).

## Cómo se hace

1. Al empezar la tarea, copia [_plantilla.md](_plantilla.md) a `VAC-n-tema-corto.md` y escribe el para qué y los criterios.
2. Sube la ficha en el mismo pull request que el código.
3. Al terminar, anota cómo se comprobó cada criterio y lo que falta. No marques «Cumple» si no se probó.
4. Copia la ficha a Confluence y añádela a la tabla de abajo.

Si el archivo y la página no coinciden, vale el archivo del repositorio.

## Fichas

| Tarea | Ficha | Estado |
|---|---|---|
| VAC-1 | [Crear cuenta y entrar a la finca](VAC-1-cuenta-y-acceso.md) | Listo |
| VAC-2 | [Preparar repositorio, ramas y Docker](VAC-2-repositorio-y-docker.md) | Listo |
| VAC-4 | [Actualizar el README con la idea nueva de VacApp](VAC-4-readme.md) | Listo |
| VAC-11 | [Registrar un animal con su arete](VAC-11-registrar-animal.md) | Listo |
| VAC-12 | [Crear el código QR de cada animal](VAC-12-qr-por-animal.md) | Listo |
| VAC-13 | [Escanear el QR y abrir la ficha](VAC-13-escanear-el-qr.md) | Listo |
| VAC-14 | [Lista de animales con símbolos por especie](VAC-14-inventario-por-especie.md) | Listo |
| VAC-15 | [Ficha de cada animal con su historial](VAC-15-ficha-del-animal.md) | Listo |
| VAC-16 | [Escribir la bitácora diaria con foto](VAC-16-bitacora-diaria.md) | En revisión |
| VAC-17 | [Registrar lo que se aplica con foto del medicamento](VAC-17-aplicaciones.md) | En curso |
| VAC-18 | [Guardar fotos y audios](VAC-18-fotos-y-audios.md) | Listo |
| VAC-19 | [Sacar reportes por animal y por finca](VAC-19-reportes.md) | En revisión |
| VAC-20 | [Grabar un audio y convertirlo en texto](VAC-20-audio-a-texto.md) | Listo |
| VAC-21 | [Convertir el dictado en novedades por animal](VAC-21-novedades-por-animal.md) | Listo |
| VAC-22 | [Crear recordatorios desde el audio](VAC-22-crear-recordatorios.md) | Listo |
| VAC-23 | [Ver la sección de recordatorios](VAC-23-ver-recordatorios.md) | Listo |
| VAC-24 | [Recibir notificaciones push](VAC-24-notificaciones-push.md) | En curso |
| VAC-25 | [Preparar las fotos de prueba](VAC-25-fotos-de-prueba.md) | En revisión |
| VAC-26 | [Revisar que la foto sirva](VAC-26-revisar-la-foto.md) | En revisión |
| VAC-27 | [Preguntar qué se nota en el animal](VAC-27-que-se-nota-en-el-animal.md) | En revisión |
| VAC-28 | [Buscar problemas de salud en las fotos](VAC-28-buscar-problemas-en-las-fotos.md) | En curso |
| VAC-31 | [Registrar sin conexión](VAC-31-registrar-sin-conexion.md) | En revisión |
| VAC-32 | [Sincronizar al volver la conexión](VAC-32-sincronizar.md) | En revisión |
| VAC-33 | [Ver quién registró o cambió cada dato](VAC-33-quien-cambio.md) | En revisión |
| VAC-34 | [Aislar los módulos](VAC-34-monolito-modular.md) | Listo |
| VAC-37 | [Ensayar la presentación del 4 de enero](VAC-37-ensayo.md) | En curso |
| VAC-42 | [Diagramas UML de casos de uso y actividades](VAC-42-diagramas-uml.md) | Listo |
| VAC-43 | [Diagramas UML de clases y secuencia](VAC-43-clases-y-secuencia.md) | En revisión |
| VAC-44 | [Modelo de datos](VAC-44-modelo-de-datos.md) | Listo |
| VAC-45 | [Diagramas de sistema y arquitectura (C4)](VAC-45-diagramas-c4.md) | Listo |
| VAC-46 | [Diagrama de infraestructura en AWS](VAC-46-diagrama-aws.md) | Listo |
| VAC-47 | [Definir cómo probamos y quién aprueba](VAC-47-proceso-de-qa.md) | Listo |
| VAC-48 | [Pruebas de la API y de punta a punta](VAC-48-pruebas-punta-a-punta.md) | En revisión |
| VAC-49 | [Análisis de calidad y seguridad](VAC-49-calidad-y-seguridad.md) | Listo |
| VAC-50 | [Prueba de carga](VAC-50-prueba-de-carga.md) | En revisión |
| VAC-51 | [CI en cada pull request](VAC-51-ci-en-cada-pull-request.md) | Listo |
| VAC-52 | [Crear el entorno de QA en AWS](VAC-52-entorno-qa.md) | Listo |
| VAC-53 | [Desplegar automáticamente en QA](VAC-53-despliegue-automatico.md) | Listo |
| VAC-54 | [Generar la app móvil de QA y de producción](VAC-54-app-android.md) | En curso |
| VAC-55 | [Crear producción y publicar desde main](VAC-55-produccion.md) | Listo |
| VAC-56 | [Balanceador de carga y API Gateway](VAC-56-balanceador.md) | En revisión |
| VAC-59 | [Pantallas y prototipo en Figma](VAC-59-pantallas-figma.md) | Listo |
| VAC-60 | [Contrato de la API entre el back y el front](VAC-60-contrato-api.md) | Listo |
| VAC-63 | [Documentar las pruebas y el análisis de fotos](VAC-63-pruebas-y-analisis.md) | En revisión |
| VAC-64 | [Documentar la infraestructura, los reportes y el glosario](VAC-64-infraestructura-y-glosario.md) | En curso |
| VAC-68 | [Dictar novedades desde la ficha del animal](VAC-68-dictado-desde-la-ficha.md) | En revisión |
| VAC-69 | [Editar animales y corregir registros](VAC-69-editar-animales-y-registros.md) | En revisión |
| VAC-70 | [Ver la bitácora de la finca](VAC-70-bitacora.md) | En revisión |
| VAC-71 | [Registrar lo aplicado al completar un recordatorio](VAC-71-registrar-lo-aplicado.md) | En revisión |
| VAC-72 | [Recuperar la contraseña](VAC-72-recuperar-clave.md) | En revisión |
| VAC-73 | [Probar los modelos de fotos y elegir](VAC-73-prueba-de-modelos.md) | En revisión |
| VAC-74 | [Conectar los modelos con la API y guardar los análisis](VAC-74-analizar-fotos.md) | En revisión |
| VAC-75 | [Analizar un animal desde el menú y desde su ficha](VAC-75-pantalla-analizar.md) | En revisión |
| VAC-76 | [Analizar un animal que no es de la finca](VAC-76-animal-de-otra-finca.md) | En revisión |
| VAC-77 | [Agregar fotos al dictar una novedad](VAC-77-fotos-al-dictar.md) | En revisión |
| VAC-78 | [Analizar con una cámara cada cierto tiempo](VAC-78-fotos-cada-cierto-tiempo.md) | En revisión |
| VAC-79 | [Frenar intentos de contraseña y cerrar la documentación en producción](VAC-79-frenar-intentos-y-docs.md) | En revisión |
| VAC-81 | [Rediseñar la pantalla de Inicio](VAC-81-nuevo-inicio.md) | En revisión |
| VAC-83 | [Poner el peso al registrar un animal](VAC-83-peso-al-registrar.md) | En revisión |
| VAC-85 | [Usar la app con el servidor apagado y simplificar el menú](VAC-85-navegacion-y-sin-conexion.md) | En revisión |

Las del sprint 1 se escribieron al final, a partir del código y de las pruebas hechas. Las demás tareas las
documenta su responsable.

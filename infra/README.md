# Ambientes de AWS

Cada ambiente vive en su propio laboratorio de AWS Academy y sale de los mismos archivos.

| Ambiente | Rama | Laboratorio | Entorno en GitHub |
|---|---|---|---|
| QA | `<arquitectura>/qa` | 201433 | `qa` |
| Producción | `<arquitectura>/main` | 201434 | `produccion` |

## Cómo se publica

Al integrar en `qa` o `main`, GitHub construye la imagen y la marca como aprobada para ese ambiente
(`ghcr.io/stevenjm10/vacapp:qa` o `:produccion`). Cada instancia busca esa marca cada cuatro minutos, por turnos,
y se actualiza sola. GitHub no entra a AWS y no guarda credenciales.

- Si la versión nueva no responde, la instancia vuelve sola a la anterior y GitHub lo marca en rojo.
- Si el laboratorio está cerrado, la versión se instala al volver a encenderlo.
- Para volver a una versión, repetir el trabajo **Publicar en AWS** de su ejecución en **Actions → CI/CD**.
- Las tablas no se deshacen: los cambios de `schema.sql` deben añadir (`ADD COLUMN IF NOT EXISTS`), no borrar.

## Encender y apagar

1. En AWS Academy, abrir el laboratorio del ambiente, pulsar **Start Lab** y luego **AWS** para abrir la consola.
2. Abrir **CloudShell** (el icono de terminal de la barra superior) y pegar, cambiando `qa` por `produccion` si toca:

   ```bash
   [ -d VacApp ] || git clone -q https://github.com/stevenjm10/VacApp
   git -C VacApp fetch -q && git -C VacApp switch -q hexagonal/qa && git -C VacApp pull -q
   bash VacApp/infra/ambiente.sh encender qa
   ```

   `hexagonal/qa` es la rama de la arquitectura en curso: de ahí salen los archivos de los dos ambientes.
   La primera vez tarda unos 15 minutos, casi todo por la base de datos. Hay que dejar la pestaña abierta.
   Si se corta, esperar unos minutos y repetir el comando.
3. Al terminar de trabajar, lo mismo con `apagar`. Borra el balanceador y detiene las instancias y la base;
   se conservan los datos y la dirección.

Un ambiente creado antes de cerrar el balanceador a internet debe estar apagado la primera vez que se use esta plantilla:
AWS no deja que el balanceador viejo y el nuevo compartan las instancias.

**Apagar siempre al terminar.** El balanceador cobra aunque el laboratorio esté cerrado.

## Solo la primera vez

1. Integrar algo en la rama del ambiente, para que exista su imagen.
2. La imagen nace privada. Para que las instancias puedan descargarla: perfil de GitHub →
   **Packages → vacapp → Package settings → Change visibility → Public**.
3. Guardar la clave de Groq, para que funcione el dictado. En CloudShell, pegar esto, escribir la clave (no se ve) y
   pulsar Enter. Queda cifrada en ese laboratorio; nunca va al repositorio.

   ```bash
   read -rs CLAVE && aws ssm put-parameter --region us-east-1 --name /vacapp/voz --type SecureString --overwrite --value "$CLAVE"; unset CLAVE
   ```

   Si la clave cambia, repetir esto y volver a encender. Sin ella todo funciona menos el dictado.
4. Guardar la cuenta que envía los correos para recuperar la contraseña. Hace falta una cuenta de Gmail con
   verificación en dos pasos y una [contraseña de aplicación](https://myaccount.google.com/apppasswords), no la normal.
   Escribir la cuenta, un espacio y esa contraseña:

   ```bash
   read -rs CORREO && aws ssm put-parameter --region us-east-1 --name /vacapp/correo --type SecureString --overwrite --value "$CORREO"; unset CORREO
   ```

   Sin ella todo funciona menos «Olvidé mi contraseña».
5. Crear las claves de los avisos push. Se crean una sola vez: si cambian, cada teléfono debe activar los avisos
   otra vez. Sustituye `CORREO` por un correo del equipo (por ejemplo `mailto:avisos@vacapp.ec`):

   ```bash
   npx --yes web-push generate-vapid-keys --json |
     python3 -c 'import json,sys; k=json.load(sys.stdin); print(json.dumps({"public":k["publicKey"],"private":k["privateKey"],"subject":"mailto:CORREO"}))' > vapid.json
   aws secretsmanager create-secret --region us-east-1 --name /vacapp/vapid --secret-string file://vapid.json; rm vapid.json
   ```

   Sin ellas todo funciona menos los avisos.
6. Encender. Al final sale la dirección, que ya no cambia: guardarla en GitHub, en
   **Settings → Environments → (qa o produccion) → Environment variables**, con el nombre `URL`.
   Con ella GitHub comprueba que cada versión quedó publicada.

## Archivos

- `ambiente.yaml`: lo que se crea en AWS.
- `ambiente.sh`: encender y apagar.
- `en-instancia.sh`: lo que cada instancia ejecuta para actualizarse.
- `comprobar.sh`: lo que GitHub ejecuta para saber qué versión quedó publicada.
- `carga.js`: prueba de carga con k6. Cada corrida deja una finca «Prueba de carga» en ese ambiente.

Cada arquitectura nueva necesita un `Dockerfile` en su carpeta que escuche en el puerto 8000, responda en
`/api/health`, tenga `python -m app.database.preparar` y publique `VERSION` en `/version.txt`. Lo demás no cambia.

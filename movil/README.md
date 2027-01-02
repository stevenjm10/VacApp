# App de Android

La app abre la web publicada con el Chrome del teléfono, a pantalla completa y con su propio icono
([Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity)). No tiene pantallas propias:
**cuando se publica una versión de la web, la app ya la muestra**, sin instalar nada otra vez.

| App | Abre | Descarga |
|---|---|---|
| VacApp QA | La web de QA | [VacApp-QA.apk](https://github.com/stevenjm10/VacApp/releases/download/android-qa/VacApp-QA.apk) |
| VacApp | La web de producción | [VacApp.apk](https://github.com/stevenjm10/VacApp/releases/download/android/VacApp.apk) |

Las dos caben en el mismo teléfono. Hace falta Android 8 o posterior, con Chrome.

## Instalar

1. Abre el enlace de descarga en el teléfono y toca el archivo.
2. Si Android lo pide, permite instalar aplicaciones desde ese navegador.

Solo hay que reinstalar si cambia esta carpeta: el icono, el nombre o la dirección de la web.

## Cómo se genera

El trabajo «App Android» del CI genera las dos en cada cambio y las deja como archivo `app-android` de la ejecución.
Las de un pull request van firmadas con una clave de usar y tirar: sirven para probar, con la barra del navegador a la vista.
Al publicar en `*/qa` o `*/main` se firman con la clave del equipo y se suben a los enlaces de arriba.

## La clave, solo la primera vez

Android solo actualiza una app si la firma la misma clave. **Si se pierde, hay que desinstalar y volver a instalar en cada
teléfono**: guarda `vacapp.p12` y su contraseña en un gestor de contraseñas. Nunca van al repositorio ni a un chat.

1. Crear la clave, en PowerShell con Java instalado. Pide la contraseña dos veces:

   ```powershell
   keytool -genkeypair -keystore "$HOME\vacapp.p12" -storetype PKCS12 -alias vacapp -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=VacApp"
   ```

2. Ver su huella. Es pública: se pone en `front/public/.well-known/assetlinks.json`, donde la web reconoce a la app.

   ```powershell
   keytool -list -v -keystore "$HOME\vacapp.p12" -alias vacapp | Select-String "SHA256:"
   ```

3. Copiar la clave para GitHub:

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\vacapp.p12")) | Set-Clipboard
   ```

4. En GitHub, **Settings → Secrets and variables → Actions → New repository secret**, crear dos:
   `ANDROID_CLAVE`, pegando lo copiado, y `ANDROID_CONTRASENA`, con la contraseña.

Si la huella no coincide con la de la clave, el CI se detiene antes de publicar.

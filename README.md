# Video Global

Aplicación web de videos cortos con feed vertical, registro, perfiles, publicaciones, likes, comentarios, búsqueda, reportes y estructura de mensajes. Preparada para GitHub Pages + Supabase.

## 1. Qué funciona ahora

- Vista previa sin configurar servicios (muestra videos de demostración).
- Registro e inicio de sesión con Supabase Auth.
- Perfil básico y edición de nombre/biografía.
- Subida de video a Supabase Storage y publicación en el feed.
- Feed público, sección Siguiendo, Descubrir y búsqueda por descripción.
- Likes, comentarios y reportes.
- PWA instalable y shell con caché básica.
- Esquema SQL con Row Level Security.

**Importante:** el módulo de mensajes es una estructura inicial. Para abrir conversaciones nuevas hace falta añadir un flujo de selección/invitación de usuario y controles anti-spam; no se deben abrir mensajes directos indiscriminados. No incluye todavía directos, recomendador algorítmico, monetización, pagos ni moderación automatizada.

## 2. Crear el proyecto Supabase

1. Un adulto responsable debe crear y administrar el proyecto y revisar sus ajustes de privacidad.
2. En Supabase, abre **SQL Editor**, crea una consulta y pega todo el contenido de `supabase.sql`. Ejecuta.
3. Abre **Storage > New bucket**. Nombre exacto: `videos`. Márcalo como **Public**. Las políticas de almacenamiento están al final del SQL.
4. Abre **Project Settings > API** y copia Project URL y la clave `anon` / publishable. Nunca uses `service_role`.
5. Edita `config.js`:
   - `SUPABASE_URL`: URL del proyecto.
   - `SUPABASE_ANON_KEY`: clave pública anon/publishable.
6. En Authentication > URL Configuration, configura Site URL y Redirect URLs para tu dirección GitHub Pages, por ejemplo `https://TU-USUARIO.github.io/TU-REPOSITORIO/`.
7. Para empezar, deja la confirmación de correo activada. Configura proveedor de correo y políticas de contraseña en Supabase.

## 3. Publicar en GitHub desde Android

1. Crea un repositorio llamado `video-global`.
2. Sube todos los archivos y la carpeta `assets` conservando la estructura.
3. En GitHub, abre **Settings > Pages**.
4. En Build and deployment elige **Deploy from a branch**, rama `main`, carpeta `/ (root)`, y guarda.
5. Espera a que GitHub Pages publique la dirección.
6. Pega esa dirección en Supabase Authentication > URL Configuration.

## 4. Límites y costos

- GitHub Pages aloja el frontend, no procesa cuentas ni guarda videos.
- Supabase proporciona autenticación, base de datos y almacenamiento. Los límites gratuitos pueden cambiar; revisa uso y facturación antes de permitir muchas subidas.
- Videos consumen bastante ancho de banda. Antes de crecer, añade compresión/transcodificación, límites de duración/tamaño, cuotas por usuario y monitoreo.
- El bucket público significa que los videos publicados pueden verse mediante su URL. No subas material privado.
- No publiques claves secretas en GitHub.

## 5. Antes de abrir al público

- Configura verificación de correo, límites de registro y protección contra bots.
- Añade flujo completo para bloquear usuarios, borrar publicaciones, apelaciones y panel de moderación.
- Designa moderadores adultos y un proceso de atención de reportes.
- Establece reglas de comunidad, privacidad, términos y política de derechos de autor.
- Protege a menores: no habilites pagos, regalos convertibles ni retiros sin supervisión legal y adulta.
- Añade límites de mensajes y controles para impedir contacto no deseado.
- Revisa la normativa aplicable en Ecuador y las políticas de los proveedores.

## 6. Solución de problemas

- **Solo veo videos de ejemplo:** falta configurar `config.js` o Supabase no responde.
- **Error al registrarme:** revisa Authentication > Providers y URL Configuration.
- **No sube el video:** confirma que el bucket se llame `videos`, sea público, y que las políticas Storage del SQL estén creadas.
- **No aparece el perfil:** comprueba que se ejecutó el trigger y la tabla `profiles`.
- **No aparecen videos:** revisa las políticas RLS y que `visibility` sea `public`.

## 7. Archivos

- `index.html`: estructura de la aplicación.
- `styles.css`: diseño adaptable a móvil y escritorio.
- `app.js`: lógica del frontend.
- `config.js`: configuración pública de Supabase.
- `supabase.sql`: base de datos y políticas de acceso.
- `manifest.webmanifest` y `sw.js`: instalación y caché básica.

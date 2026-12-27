# TokMax - Red Social tipo TikTok

## Publicar en GitHub Pages
1. Crea un repositorio nuevo en GitHub (ejemplo: `tokmax`).
2. Sube `index.html` y `.nojekyll` a la raíz del repositorio.
3. Ve a **Settings > Pages**.
4. En **Branch** elige `main` y carpeta `/ (root)`, guarda.
5. Tu app quedará en `https://TU-USUARIO.github.io/tokmax/`

## Acceso administrador (demo)
- Usuario: `admin`
- Contraseña: `admin123`
Cámbiala en `index.html` buscando `admin123` antes de publicar.

## Monetización incluida
- Monedas (100/$1, 550/$5, 1200/$10) con pago a Banco Guayaquil 0019861282 y registro de voucher
- Regalos virtuales, Premium $3/mes, tienda, anuncios patrocinados
- Panel admin para aprobar pagos y ver ingresos

## Nota importante
Esta versión guarda datos en el navegador de cada teléfono (localStorage).
Para cuentas reales entre muchos usuarios y pagos automáticos necesitas conectar
una base de datos como Supabase o Firebase.


## Supabase
1. Crea proyecto en supabase.com
2. SQL Editor: pega supabase.sql y RUN
3. Settings > API: copia Project URL y anon key
4. Pegalos en supabase-config.js
5. Sube a GitHub index.html, supabase-config.js y .nojekyll

# SDBeauty Club — sitio web

Sitio estático (HTML + CSS + JS puro). Todo el contenido se edita en `data.js`.

## ⚠ Qué reemplazar antes de publicar
- [ ] **WhatsApp / teléfono** (`data.js` → `BUSINESS.whatsapp`, `phoneDisplay`). En el catálogo aparece "9953902700"; puse `593995390270`. Confirma el número.
- [ ] Correo, dirección, `mapsEmbed` (Google Maps → Compartir → Insertar mapa → copia solo la URL de `src`), `mapsLink` y horario.
- [ ] Nombre de la especialista y su foto en `img/especialista.webp` (vertical o cuadrada; mientras no exista se muestra el logo).
- [ ] Redes: confirma las URL de Facebook y TikTok (asumí `@sdbeautyclub`).
- [ ] Testimonios: los de `TESTIMONIALS` son de ejemplo; reemplázalos por reseñas reales o borra la sección.
- [ ] **Precios que leí del PDF con dudas**: limpieza para pieles maduras (sin precio), y el orden de precios en acné, melasma y paquetes corporales. Revisa `SERVICES`.
- [ ] Dominio: busca y reemplaza `sdbeautyclub.vercel.app` (HTML, `data.js`, `robots.txt`, `sitemap.xml`).
- [ ] Antes/después: hoy usan fotos del catálogo (melasma, abdomen). Usa solo fotos propias y con permiso de la clienta.

## Subir a GitHub + Vercel
1. Crea un repo en GitHub → "Add file → Upload files" → arrastra todos los archivos de esta carpeta (y la carpeta `img/`).
2. En vercel.com → "Add New Project" → importa el repo → Framework: **Other** → Deploy.
3. En Vercel → Settings → Domains para conectar tu dominio.

## Backend: formulario y panel de clientes (Supabase)

Pasos (una sola vez):
1. Crea un proyecto en supabase.com (plan gratuito sirve).
2. SQL Editor → pega el contenido de `supabase.sql` → Run.
3. Authentication → Sign In / Providers → desactiva "Allow new users to sign up" y crea tu usuario en Authentication → Users → Add user (correo + contraseña).
4. Settings → API → copia **Project URL** y **anon public key** en `SUPABASE` dentro de `data.js`.
5. Sube los cambios a GitHub. El panel queda en `/admin.html` (ya excluido en `robots.txt`).

Cómo funciona: el formulario guarda el cliente en `leads` y abre WhatsApp en el mismo clic. Si Supabase no está configurado, solo abre WhatsApp. En el panel puedes cambiar el estado, la fecha de cita y las notas, y enviar un mensaje de seguimiento por WhatsApp con plantillas.

Seguridad: los visitantes solo pueden insertar leads (RLS). Para spam más fuerte se puede añadir Cloudflare Turnstile más adelante.

## Fase 2 (anterior, referencia)
`leads` (insert anónimo con RLS), `services` editable desde `admin.html` con Supabase Auth, y reservas por día/hora. Como el catálogo vive en un solo objeto (`SERVICES`), migrarlo a una tabla solo exige cambiar de dónde se lee el arreglo.

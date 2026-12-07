# Amigo Secreto 🎁

App web para organizar un intercambio de "amigo secreto": el administrador crea el evento con la lista de participantes, la app hace el sorteo automáticamente, y cada persona entra con un mismo enlace, selecciona quién es, completa su propia lista de deseos (wishlist) y foto, y luego revela —con una animación— a quién le toca regalarle, viendo su foto y su wishlist.

## Estructura
- `public/index.html` — Panel del organizador: crea el evento, agrega participantes y genera el enlace.
- `public/evento.html` — Vista de cada participante: elegir "quién soy", completar wishlist/foto, y revelar amigo secreto.
- `public/css/styles.css` — Estilos y animaciones (nieve, confeti, apertura de regalo).
- `public/js/` — Lógica de cada vista + cliente de Supabase.

## Backend
Usa [Supabase](https://supabase.com) (Postgres + Storage) como base de datos:
- Tabla `events`: evento, nombre, presupuesto.
- Tabla `participants`: participantes, foto, wishlist, a quién le tocó regalar, si ya reveló.
- Bucket `fotos` en Storage para las fotos de cada participante.

Las credenciales del proyecto están en `public/js/supabaseClient.js` (clave pública "anon", protegida con Row Level Security).

## Desarrollo local
No requiere build ni dependencias: es HTML/CSS/JS plano. Para probarlo localmente:

```bash
npx serve public
```

## Despliegue
Configurado para Netlify (`netlify.toml`, directorio publicado: `public`).

# Pizarra de luz

Aplicación web para eventos: los participantes escanean un QR, escriben su nombre o eligen una palabra, y aparece como una luz en una esfera 3D proyectada en pantalla grande.

## Partes

| Ruta | Para qué |
| --- | --- |
| `/admin` | Panel del equipo: crear y personalizar pizarras, QR, moderación en vivo |
| `/p/[slug]` | Formulario del celular |
| `/pantalla/[slug]` | Pantalla del proyector (Three.js) |
| `/cartel/[slug]` | Cartel con el QR para proyectar |

## Puesta en marcha

1. Instala las dependencias: `npm install`
2. Crea un archivo `.env` con las claves de tu proyecto de Supabase:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...   # clave "publishable"
   SUPABASE_SERVICE_ROLE_KEY=...       # clave "secret" (nunca la compartas)
   ```
3. En Supabase → SQL Editor, ejecuta en orden los archivos de `supabase/migrations/`.
4. En Supabase → Authentication, crea el usuario del equipo y desactiva el registro público.
5. Arranca: `npm run dev` y abre http://localhost:3000/admin

## Comprobaciones

```
npm test
npm run build
```

Hecho con Next.js, Supabase, Three.js y qr-code-styling.

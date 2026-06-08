# MotionForge — Guía de Deploy (Testing Privado)
# Windows — sin npm

---

## Estructura del proyecto

```
motionforge-backend/
├── supabase/
│   ├── migrations/
│   │   ├── 20250604000001_init.sql      — tablas, funciones, triggers, límites de plan
│   │   └── 20250604000002_rls.sql       — Row Level Security + buckets de storage
│   └── functions/
│       ├── save-scene/index.ts          — Edge Function: guardar escena
│       └── load-scene/index.ts          — Edge Function: cargar escena
├── assets/                              — módulos JS del editor
│   ├── engine.js, anim.js, char.js
│   ├── render.js, io.js, ui.js
├── motionforge-sdk.js                   — SDK cliente (auth email/password + cloud save)
├── motionforge-scene.html               — editor de escenas (con SDK integrado)
├── motionforge-rig.html                 — editor de personajes (con SDK integrado)
├── motionforge_landing.html             — landing page
└── DEPLOY.md                            — este archivo
```

---

## Paso 1 — Instalar Scoop (package manager para Windows)

Abrir **PowerShell** (no hace falta como administrador) y ejecutar:

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
Invoke-RestMethod -Uri https://get.scoop.sh | Invoke-Expression
```

Verificar que funcionó:
```powershell
scoop --version
```

---

## Paso 2 — Instalar Supabase CLI con Scoop

```powershell
scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
scoop install supabase
```

Verificar:
```powershell
supabase --version
```

---

## Paso 3 — Autenticarse en Supabase

```powershell
supabase login
```

Abre el browser automáticamente para autenticar con tu cuenta de Supabase.

---

## Paso 4 — Linkear al proyecto

Abrir PowerShell en la carpeta `motionforge-backend` (o navegar con `cd`):

```powershell
cd C:\ruta\a\motionforge-backend

supabase init
# Genera supabase/config.toml — si pregunta si sobreescribir, decir que no

supabase link --project-ref rjdagoujegcaatuigcfv
# Pide el database password: Dashboard → Settings → Database → Database password
```

---

## Paso 5 — Aplicar las migraciones

```powershell
supabase db push
```

Crea en la base de datos:
- Tablas: `profiles`, `characters`, `scenes`, `share_links`, `audit_log`
- Triggers: auto-crear perfil al registrarse, `updated_at` automático
- Límites de plan: 1 escena y 3 personajes para usuarios free
- Storage buckets: `sprites` (privado) y `thumbnails` (público)
- RLS en todas las tablas y buckets

**Verificar:** Supabase Dashboard → Table Editor → deben aparecer las 5 tablas.

---

## Paso 6 — Desactivar confirmación de email (para testing)

Por defecto Supabase exige confirmar el email antes de poder iniciar sesión.
Para desactivarlo durante el desarrollo:

**Supabase Dashboard → Authentication → Providers → Email**
→ desactivar **"Confirm email"** → guardar

---

## Paso 7 — Deploy de las Edge Functions

```powershell
# El service role key está en: Dashboard → Settings → API → service_role (secret)
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=<tu_service_role_key>

supabase functions deploy save-scene
supabase functions deploy load-scene
```

**Verificar:** Dashboard → Edge Functions → ambas deben aparecer como activas.

---

## Paso 8 — Correr los editores localmente

No necesitás instalar nada extra. Windows incluye Python en versiones recientes.
Abrir PowerShell en la carpeta del proyecto:

```powershell
python -m http.server 8080
```

Si Python no está instalado, descargarlo desde https://python.org (instalador .exe,
sin npm ni package managers).

Abrir en el browser:
- `http://localhost:8080/motionforge-scene.html`
- `http://localhost:8080/motionforge-rig.html`

> ⚠ Siempre abrir desde `localhost`, nunca haciendo doble clic en el .html.
> El SDK hace peticiones HTTP a Supabase y el browser las bloquea con file://.

---

## Paso 9 — Probar el flujo completo

1. Abrir `http://localhost:8080/motionforge-scene.html`
2. Clic en **"⚡ ENTRAR"** en el topbar
3. Tab **REGISTRARSE** → ingresar email y contraseña (mín. 6 caracteres)
4. El modal se cierra y aparecen las iniciales del usuario y **"☁ GUARDAR"**
5. Importar un `.nrchar`, agregar algo a la escena
6. Clic en **"☁ GUARDAR"**
7. Verificar en Dashboard → Table Editor → `scenes` que aparece el registro

---

## Troubleshooting frecuente

### "Email o contraseña incorrectos" al entrar
Verificar que "Confirm email" esté desactivado (Paso 6). Si te registraste
antes de desactivarlo, ir a Dashboard → Authentication → Users → buscar el
usuario → confirmar manualmente, o registrarse con otro email.

### "límite de escenas alcanzado"
El plan free permite 1 escena. Para testing sin límites, ejecutar en
Dashboard → SQL Editor:

```sql
UPDATE public.profiles SET plan = 'pro'
WHERE id = (SELECT id FROM auth.users WHERE email = 'tuemail@example.com');
```

### Error 500 en la Edge Function al guardar
El service role key no está seteado o es incorrecto. Verificar:
```powershell
supabase secrets list
```
Si no aparece `SUPABASE_SERVICE_ROLE_KEY`, volver a ejecutar el `secrets set` del Paso 7.

### PowerShell dice "execution policy" al instalar Scoop
Ejecutar primero:
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

---

## Verificaciones rápidas en el Dashboard

| Qué verificar            | Dónde                        |
|--------------------------|------------------------------|
| Tablas creadas           | Table Editor                 |
| RLS activo               | Authentication → Policies    |
| Buckets de storage       | Storage                      |
| Edge Functions activas   | Edge Functions               |
| Usuarios registrados     | Authentication → Users       |
| Logs de errores          | Logs → Edge Functions        |

---

## Límites por plan

| Feature    | Free | Pro        |
|------------|------|------------|
| Escenas    | 1    | Ilimitadas |
| Personajes | 3    | Ilimitados |

Para testing, elevar el plan con el SQL del Troubleshooting de arriba.

---

## Próximos pasos (cuando quieras publicar)

- [ ] Hosting: subir los archivos a Netlify Drop o GitHub Pages (drag & drop, sin CLI)
- [ ] Reactivar confirmación de email en el Dashboard
- [ ] Rate limiting: Dashboard → API → Rate limits
- [ ] Stripe para pagos (webhooks que actualicen `profiles.plan`)

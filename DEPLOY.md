# RigFlow — Guía de Deploy

---

## Estructura del proyecto

```
RigFlow/
├── assets/
│   ├── engine.js       — RigDefs · FKEngine · FFDRenderer (núcleo FK)
│   ├── char.js         — RigState · LayerSystem · HeadAnimSystem
│   ├── anim.js         — KeyframeSystem · PresetPlayer · AnimController
│   ├── render.js       — EditorRenderer · AnimRenderer · PoseEditor
│   ├── compose.js      — CompositorEngine (escena multi-personaje)
│   ├── io.js           — CustomAnim · CharIO · AnimIO (import/export)
│   ├── export.js       — MFExport (JSON · Spritesheet · GIF · Spine · DragonBones)
│   └── ui.js           — UI · App · PartsPanel
├── localdb.js          — LocalDB: base de datos local (IndexedDB, sin servidor)
├── rigflow-rig.html    — Editor de personajes
├── rigflow-scene.html  — Editor de escenas / compositor
├── dashboard.html      — Dashboard principal
├── rigflow_landing.html — Landing page
└── DEPLOY.md           — este archivo
```

> **Sin backend.** Toda la persistencia corre en el browser del usuario vía IndexedDB (`localdb.js`).
> No hay servidor, ni base de datos externa, ni Supabase, ni Edge Functions.

---

## Correr localmente

No se necesita instalar nada. Abrir PowerShell en la carpeta del proyecto y ejecutar:

```powershell
python -m http.server 8080
```

Luego abrir en el browser:

- `http://localhost:8080/rigflow-rig.html` — editor de personajes
- `http://localhost:8080/rigflow-scene.html` — editor de escenas
- `http://localhost:8080/dashboard.html` — dashboard

> ⚠ Siempre abrir desde `localhost`, nunca haciendo doble clic en el `.html`.
> Algunas APIs del browser (como IndexedDB y FileReader) requieren un contexto HTTP.

---

## Deploy en Netlify

El proyecto es 100% estático — no requiere build ni CI/CD.

### Opción A — Drag & drop (más rápido)

1. Ir a [app.netlify.com](https://app.netlify.com)
2. Arrastrar la carpeta `RigFlow/` al área de deploy
3. Listo — Netlify genera una URL pública automáticamente

### Opción B — Netlify CLI

```bash
# Instalar CLI (una sola vez)
npm install -g netlify-cli

# Desde la carpeta RigFlow/
netlify deploy --dir . --prod
```

### Dominio personalizado

Dashboard de Netlify → Site settings → Domain management → Add custom domain.

---

## Almacenamiento de datos

| Dato | Dónde vive | Límite aprox. |
|---|---|---|
| Personajes (`.rfchar`) | IndexedDB del browser | ~500 MB (varía por browser) |
| Escenas | IndexedDB del browser | ~500 MB |
| Autoguardado | IndexedDB del browser | 1 slot por tipo |

Los datos son **locales al browser y al dominio**. Si el usuario cambia de browser o dispositivo, debe exportar sus archivos manualmente (`.rfchar` para personajes, `.json` para animaciones).

El módulo `localdb.js` avisa automáticamente en la UI cuando el almacenamiento supera el 80% de la cuota asignada por el browser.

---

## Exportación de activos

Desde el editor de personajes (`rigflow-rig.html`) el usuario puede exportar:

| Formato | Uso |
|---|---|
| `.rfchar` | Personaje completo (reimportar en RigFlow) |
| `.json` (rigflow) | Animación individual |
| `.json` (Spine 4.2) | Spine 2D / DragonBones / Phaser Spine plugin |
| `.json` (estructurado) | Unity · Godot · Phaser · Pixi.js · Three.js |
| `.png` + atlas `.json` | Spritesheet (TexturePacker / Unity Sprite Atlas) |
| `.gif` | GIF animado (client-side, sin servidor) |

---

## Variables de entorno

Ninguna. El proyecto no tiene configuración de entorno.

---

## Próximos pasos opcionales

- [ ] Dominio personalizado en Netlify
- [ ] `netlify.toml` con headers de caché para assets
- [ ] Service Worker para uso offline (PWA)

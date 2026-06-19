// ═══════════════════════════════════════════════════════════
// IMPORT CHARACTERS
// ═══════════════════════════════════════════════════════════
// ── Validación centralizada de archivos ─────────────────────
// Retorna null si el archivo es válido, o un string de error.
// Valida tamaño y, para imágenes, los magic bytes reales.
async function validateFile(file, type) {
  const LIMITS = { json: 9, image: 10, video: 200, audio: 50 }; // MB
  const limitMB = LIMITS[type] ?? 10;
  if (file.size > limitMB * 1024 * 1024)
    return `"${file.name}" supera el límite de ${limitMB} MB`;

  if (type === 'image') {
    const buf   = await file.slice(0, 12).arrayBuffer();
    const b     = new Uint8Array(buf);
    const isPNG = b[0]===0x89 && b[1]===0x50 && b[2]===0x4E && b[3]===0x47;
    const isJPG = b[0]===0xFF && b[1]===0xD8;
    const isGIF = b[0]===0x47 && b[1]===0x49 && b[2]===0x46;
    const isWEBP= b[0]===0x52 && b[1]===0x49 && b[2]===0x46 && b[3]===0x46
               && b[8]===0x57 && b[9]===0x45 && b[10]===0x42 && b[11]===0x50;
    if (!isPNG && !isJPG && !isGIF && !isWEBP)
      return `"${file.name}" no es una imagen válida (PNG, JPG, GIF o WEBP)`;
  }

  if (type === 'video') {
    // Bug fix: el check anterior asumía que el box 'ftyp' siempre está en el
    // offset fijo [4..7], lo que es cierto para la mayoría de MP4 pero falla con:
    //   - Archivos que tienen un box 'wide' (8 bytes) antes del ftyp (encoders de Apple)
    //   - MP4s con 'free' o 'skip' como primer box (streaming-first sin faststart)
    // Fix: leer suficientes bytes para parsear el primer box del container ISO BMFF
    // y buscar 'ftyp' en su tipo, independientemente del offset.
    // Para WEBM y OGG los magic bytes están al inicio fijo, sin boxes — no cambia.
    const buf  = await file.slice(0, 32).arrayBuffer();
    const b    = new Uint8Array(buf);

    // WEBM: EBML magic bytes fijos al inicio
    const isWebm = b[0]===0x1A && b[1]===0x45 && b[2]===0xDF && b[3]===0xA3;
    // OGG: "OggS" magic bytes fijos al inicio
    const isOgg  = b[0]===0x4F && b[1]===0x67 && b[2]===0x67 && b[3]===0x53;

    // MP4 / ISO BMFF: parsear el primer box para leer su tipo.
    // Estructura del box: [4 bytes tamaño big-endian][4 bytes tipo ASCII]...
    // El tipo puede ser 'ftyp' directamente, o un box contenedor como 'wide'
    // que precede al 'ftyp'. Leer los primeros dos boxes alcanza para cubrir
    // todos los casos conocidos (wide+ftyp son 8+8 = 16 bytes mínimo).
    let isMp4 = false;
    const boxType = (offset) =>
      String.fromCharCode(b[offset], b[offset+1], b[offset+2], b[offset+3]);
    const boxSize = (offset) =>
      (b[offset]<<24 | b[offset+1]<<16 | b[offset+2]<<8 | b[offset+3]) >>> 0;

    // Primer box: tipo en [4..7]
    if (b.length >= 8) {
      const type0 = boxType(4);
      if (type0 === 'ftyp') {
        isMp4 = true;
      } else {
        // Si el primer box no es ftyp (ej: 'wide', 'free', 'skip'),
        // saltar al siguiente box y chequear su tipo
        const size0 = boxSize(0);
        if (size0 >= 8 && size0 <= 24 && b.length >= size0 + 8) {
          const type1 = boxType(size0 + 4);
          if (type1 === 'ftyp') isMp4 = true;
        }
      }
    }

    if (!isMp4 && !isWebm && !isOgg)
      return `"${file.name}" no es un video válido (MP4, WEBM u OGG)`;
  }

  return null; // válido
}
// ─────────────────────────────────────────────────────────────

// ═══════════════════════════════════════════════════════════
function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch(e) {
    throw new Error('El archivo no es un JSON válido: ' + e.message);
  }
}

function importCharFiles(input) {
  const files = [...input.files];
  let loaded = 0;
  files.forEach(async file => {
    const err = await validateFile(file, 'json');
    if (err) { toast('⚠ ' + err); return; }
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const data = safeParse(e.target.result);
        // Accept 'nano_rig_character' format OR legacy nanorig-v6 files (no format field)
        const isValid = data.format === 'nano_rig_character'
                     || (data.version && data.version.startsWith('nanorig-'))
                     || data.format === 'nano_rig_animations';
        if (!isValid) {
          toast(`⚠ "${file.name}" no es un archivo .rfchar válido`); return;
        }
        loadCharacter(data, file.name.replace(/\.[^.]+$/, ''));
        loaded++;
        if (loaded === files.length) toast(`✓ ${loaded} personaje(s) importado(s)`);
      } catch(err) { toast('⚠ Error: ' + err.message); }
    };
    reader.readAsText(file);
  });
  input.value = '';
}

function loadCharacter(data, filename) {
  const cid   = 'char_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
  const color = CHAR_COLORS[characters.length % CHAR_COLORS.length];
  const name  = filename || data.name || ('Personaje ' + (characters.length + 1));

  // Cargar imágenes desde base64 (imagen base + variantes)
  const parts = {};
  const promises = Object.entries(data.parts || {}).map(([pid, pd]) =>
    new Promise(res => {
      const img = new Image();
      img.onload = () => {
        // Cargar variantes del rfchar-v9+ si existen
        const variantObjs = [null, null, null];
        const varPromises = (pd.variants || []).map((v, i) => {
          if (!v?.src) return Promise.resolve();
          return new Promise(vres => {
            const vi = new Image();
            vi.onload  = () => { variantObjs[i] = { img:vi, src:v.src, w:v.w||vi.naturalWidth, h:v.h||vi.naturalHeight }; vres(); };
            vi.onerror = () => vres();
            vi.src = v.src;
          });
        });
        Promise.all(varPromises).then(() => {
          parts[pid] = { ...pd, img, variants: variantObjs, activeVariant: pd.activeVariant ?? 0 };
          res();
        });
      };
      img.onerror = () => { parts[pid] = { ...pd, img: null, variants:[null,null,null], activeVariant:0 }; res(); };
      img.src = pd.src;
    })
  );

  // Cargar sprites de headAnim si el archivo los tiene (nanorig-v8+)
  const headAnimPromises = [];
  if (data.headAnim?.sprites) {
    const MOODS = ['normal','happy','sad','angry','crying'];
    const headSprites = {};
    MOODS.forEach(m => {
      headSprites[m] = [null, null, null, null];
      const slots = data.headAnim.sprites[m] || [];
      slots.forEach((s, i) => {
        if (!s?.src) return;
        headAnimPromises.push(new Promise(res => {
          const img = new Image();
          img.onload = () => { headSprites[m][i] = { img, src: s.src, w: s.w, h: s.h }; res(); };
          img.onerror = () => res();
          img.src = s.src;
        }));
      });
    });
    // guardar ref para asignar al char después
    data._headSpritesRef = headSprites;
    data._headAnimMeta   = data.headAnim;
  }

  Promise.all([...promises, ...headAnimPromises]).then(() => {
    // If the file has no animations (legacy format), auto-generate one entry
    // per builtin preset so the user can assign walk/run/etc to timeline blocks
    let animations = data.animations || [];
    if (!animations.length) {
      animations = Object.entries(PRESETS).map(([name, params]) => ({
        name, preset: name, params: { ...params },
      }));
    }

    // Use CSS pixel dimensions (not physical pixels which include DPR)
    const dpr = window.devicePixelRatio || 1;
    const char = {
      id: cid, name, color,
      parts, layerOrder: data.layerOrder || Object.keys(parts),
      animations,
      x: (sceneCanvas.width  / dpr) / 2,
      y: (sceneCanvas.height / dpr) * 0.7,
      scale: 1.0,
      visible: true,
      flip: false,
      // Sin animación inicial — el personaje queda estático hasta que
      // se le asigne un bloque en el timeline
      animState: { preset: 'idle', t: 0, params: { bob:0, speed:0.7, tilt:0, arm:0, leg:0, head:0 } },
      mouth:        data.mouth    ? { ...data.mouth }    : null,
      headAnim:     null,    // se rellena después de cargar imágenes
      currentMood:  data.headAnim?.mood ?? 'normal',
      mouthTalking: false,
      bobEnabled:   true,
      bobHeight:    null,
      animSpeed:    1.0,     // multiplicador global de velocidad de animación
      ffdPerPart:   data.ffdPerPart ?? {},  // FFD por parte (para cuando se porte FFDRenderer)
    };
    // Asignar sprites de headAnim si se cargaron
    if (data._headSpritesRef) {
      char.headAnim = {
        sprites: data._headSpritesRef,
        speed:   data._headAnimMeta?.speed ?? 0.6,
        talking: false,
      };
    }
    characters.push(char);
    tlTracks.push({ charId: cid, blocks: [] });
    selectedChar = characters.length - 1;

    // FFD: sincronizar por parte y activar motor globalmente si corresponde
    if (char.ffdPerPart && typeof FFDRenderer !== 'undefined') {
      Object.entries(char.ffdPerPart).forEach(([id, v]) => FFDRenderer.setPartEnabled(id, v));
      const anyEnabled = Object.values(char.ffdPerPart).some(v => v === true);
      FFDRenderer.setEnabled(anyEnabled);
    }

    document.getElementById('empty-hint')?.remove();
    rebuildCharList();
    syncLayerStack();
    updateTrackCanvas();
    drawRuler();
    drawTracks();
    renderScene();
    refreshRightPanel();
    toast(`"${name}" añadido a la escena`);
  });
}

function importAnimsOnly(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);

      // Aceptar todos los formatos de animación que puede exportar el rig
      const validFormats = ['nano_rig_animations', 'nano_rig_character', 'rigflow_anim'];
      if (!validFormats.includes(data.format) && !data.allKeyframes && !data.keyframes) {
        toast('⚠ Formato incorrecto: ' + (data.format || 'desconocido'));
        input.value = '';
        return;
      }

      // Extraer animaciones según el formato
      let animsToImport = [];

      if (data.format === 'rigflow_anim' && Array.isArray(data.frames)) {
        // Formato de CustomAnim.saveAnimation(): { name, frames:[{t,uarm_r,...,bob,speed}] }
        animsToImport = [{ name: data.name, preset: 'walk', params: { ...data.frames[0] }, keyframes: data.frames }];
      } else if (data.allKeyframes && typeof data.allKeyframes === 'object') {
        // Formato de AnimIO.export(): { allKeyframes:{ animName:[kfs] } }
        Object.entries(data.allKeyframes).forEach(([name, kfs]) => {
          if (!kfs || !kfs.length) return;
          const p = { ...kfs[0] }; delete p.t;
          animsToImport.push({ name, preset: 'walk', params: p, keyframes: kfs });
        });
      } else if (data.keyframes && data.preset) {
        // Formato de AnimIO.export() (un solo preset)
        const p = { ...data.keyframes[0] }; if (p) delete p.t;
        animsToImport = [{ name: data.preset, preset: 'walk', params: p || {}, keyframes: data.keyframes }];
      } else {
        // nano_rig_character y nano_rig_animations: tienen data.animations[]
        animsToImport = data.animations || [];
      }

      if (animsToImport.length === 0) {
        toast('⚠ El archivo no contiene animaciones guardadas');
        input.value = '';
        return;
      }

      if (characters.length === 0) {
        toast('⚠ Importá un personaje primero');
        input.value = '';
        return;
      }

      // Agregar las animaciones a todos los personajes, reemplazando si ya existe
      let added = 0, updated = 0;
      characters.forEach(ch => {
        animsToImport.forEach(a => {
          const existing = ch.animations.findIndex(x => x.name === a.name);
          if (existing >= 0) {
            ch.animations[existing] = a; // actualizar si ya existe
            updated++;
          } else {
            ch.animations.push(a);
            added++;
          }
        });
      });

      rebuildAnimSelectList();
      const msg = [];
      if (added > 0)   msg.push(`${added} nueva(s)`);
      if (updated > 0) msg.push(`${updated} actualizada(s)`);
      toast(`✓ Animaciones: ${msg.join(', ')}`);
    } catch(err) { toast('⚠ Error: ' + err.message); }
    input.value = '';
  };
  reader.readAsText(file);
}


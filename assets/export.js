// RigFlow — export.js
// Exportaciones de compatibilidad profesional
//
// Formatos:
//   MFExport.exportJSON()        — JSON estructurado (Unity, Godot, Phaser, web)
//   MFExport.exportSpritesheet() — Spritesheet PNG con atlas JSON
//   MFExport.exportGIF()         — GIF animado (animación activa)
//   MFExport.exportSpine()       — Spine 2D JSON (compatible DragonBones)
//
// Depende de: RigState, RigDefs, FKEngine, LayerSystem, AnimRenderer
// ════════════════════════════════════════════════════════════════

const MFExport = (() => {

  // ── Helpers ──────────────────────────────────────────────────

  function _download(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function _downloadText(text, filename, mime = 'application/json') {
    _download(new Blob([text], { type: mime }), filename);
  }

  // Obtiene el nombre del personaje desde el primer campo disponible
  function _charName() {
    const stored = document.getElementById('export-char-json')?.value;
    if (stored) {
      try { return JSON.parse(stored).name || 'character'; } catch (_) {}
    }
    return 'character';
  }

  // Obtiene el rfchar data sin abrir el modal
  function _getNrcharData() {
    CharIO.export();
    const val = document.getElementById('export-char-json')?.value;
    UI.closeModal('modal-export-char');
    if (!val) return null;
    try { return JSON.parse(val); } catch (_) { return null; }
  }

  // Convierte base64 data URL a canvas ImageBitmap (async)
  function _srcToImage(src) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = src;
    });
  }

  // ════════════════════════════════════════════════════════════
  // 1. JSON ESTRUCTURADO
  //    Compatible con: Unity (script de importación), Godot 4
  //    (GDScript loader), Phaser 3, Pixi.js, Three.js
  //
  //    Estructura:
  //    {
  //      meta: { format, version, generator, exportedAt },
  //      skeleton: { bones: [...], scale },
  //      skins: [{ name, slots: [{bone, attachment}] }],
  //      animations: [{ name, duration, tracks: [{bone, keyframes}] }]
  //    }
  //
  //    Las imágenes NO se embeben — se referencian por nombre.
  //    El spritesheet PNG acompaña este JSON.
  // ════════════════════════════════════════════════════════════

  function exportJSON() {
    const rfchar = _getNrcharData();
    if (!rfchar) { UI.toast('⚠ No hay personaje cargado'); return; }

    const ts = RigState.get('torso');
    if (!ts.img) { UI.toast('⚠ Cargá el torso primero'); return; }

    const tsc    = ts.scale || 1.0;
    const baseH  = FKEngine.CH * 0.38;
    const tScale = (baseH / ts.h) * tsc;

    // ── Bones (esqueleto) ─────────────────────────────────────
    // Convertimos los attach/pivot de coords PNG a coordenadas
    // de mundo normalizadas (0..1 relativas al torso)
    const layout = FKEngine.computeAssembledLayout(); // calcular UNA vez fuera del map
    const bones = RigDefs.FK_ORDER.map(partId => {
      const def = RigDefs.getPart(partId);
      const sp  = RigState.get(partId);
      if (!sp.img) return null;

      const info = layout?.[partId];

      return {
        name:   partId,
        label:  def.label,
        parent: def.parent,
        // Pivot normalizado respecto al canvas (0..1)
        pivot: sp.pivot ? {
          x: Math.round(sp.pivot.x * 1000) / 1000,
          y: Math.round(sp.pivot.y * 1000) / 1000,
        } : null,
        // Attach normalizado respecto al PNG del padre
        attach: sp.attach ? {
          x: Math.round(sp.attach.x * 1000) / 1000,
          y: Math.round(sp.attach.y * 1000) / 1000,
        } : null,
        // Dimensiones originales del PNG
        size: { w: sp.w, h: sp.h },
        scale: sp.scale || 1.0,
        // Posición en canvas en estado de reposo (normalizada 0..1)
        restPose: info ? {
          x: Math.round((info.pivCX / FKEngine.CW) * 10000) / 10000,
          y: Math.round((info.pivCY / FKEngine.CH) * 10000) / 10000,
        } : null,
        // Límites de ángulo para este hueso
        angleMin: def.angleMin ?? null,
        angleMax: def.angleMax ?? null,
        // Nombre del archivo de imagen (para spritesheet o archivos separados)
        image: partId + '.png',
      };
    }).filter(Boolean);

    // ── Animations (pistas de animación) ──────────────────────
    const animations = (rfchar.animations || []).map(anim => {
      const fps = anim.params?.speed ?? 2.2;
      const kfs = anim.keyframes || [];

      // Una track por hueso — solo incluir huesos con cambio de ángulo
      const boneNames = ['torso','head','uarm_r','farm_r','uarm_l','farm_l',
                         'thigh_r','shin_r','thigh_l','shin_l'];

      const tracks = boneNames.map(bone => {
        const frames = kfs
          .filter(kf => kf[bone] != null && kf[bone] !== 0)
          .map(kf => ({
            time:  Math.round(kf.t * 1000) / 1000,
            angle: Math.round(kf[bone] * 100) / 100,
            // Curva de interpolación — linear por defecto
            curve: 'linear',
          }));
        if (!frames.length) return null;
        return { bone, keyframes: frames };
      }).filter(Boolean);

      // Track de posición (bob + offset)
      const posFrames = kfs.filter(kf => kf.px || kf.py || kf.bob).map(kf => ({
        time:  kf.t,
        x:     kf.px  ?? 0,
        y:     kf.py  ?? 0,
        bob:   kf.bob ?? 0,
      }));

      const duration = kfs.length
        ? Math.max(...kfs.map(kf => kf.t)) / fps
        : 0;

      return {
        name:     anim.name,
        preset:   anim.preset,
        fps,
        duration: Math.round(duration * 1000) / 1000,
        loop:     true,
        tracks,
        position: posFrames.length ? posFrames : undefined,
      };
    });

    // ── Skins (variantes de partes) ───────────────────────────
    const slots = RigDefs.FK_ORDER.map(partId => {
      const sp = RigState.get(partId);
      if (!sp.img) return null;
      const variants = (sp.variants || [])
        .map((v, i) => v ? { index: i, image: `${partId}_v${i}.png` } : null)
        .filter(Boolean);
      return {
        bone:       partId,
        attachment: partId + '.png',
        variants:   variants.length ? variants : undefined,
      };
    }).filter(Boolean);

    // ── Output final ──────────────────────────────────────────
    const out = {
      meta: {
        format:     'rigflow_character',
        version:    '1.0',
        generator:  'RigFlow',
        exportedAt: new Date().toISOString(),
        // Instrucciones de importación por entorno
        compatibility: {
          unity:    'Use RigFlowImporter.cs to instantiate bones from this JSON',
          godot:    'Use RigFlowLoader.gd with Skeleton2D node',
          phaser:   'Use RigFlowPhaser.js with Phaser.GameObjects.Container',
          pixi:     'Instantiate Sprite per bone using the restPose coords',
          spine:    'Use exportSpine() for native Spine JSON format',
        },
      },
      skeleton: {
        name:  _charName(),
        bones,
        // Escala de referencia: altura del personaje en px de canvas
        referenceHeight: Math.round(FKEngine.CH * 0.38),
        canvasSize: { w: FKEngine.CW, h: FKEngine.CH },
        layerOrder: LayerSystem.getOrder(),
      },
      skins: [{ name: 'default', slots }],
      animations,
    };

    const name = _charName().replace(/\s+/g, '_');
    _downloadText(JSON.stringify(out, null, 2), `${name}.json`);
    UI.toast('✓ JSON exportado — ' + animations.length + ' animaciones');
  }


  // ════════════════════════════════════════════════════════════
  // 2. SPRITESHEET PNG + atlas JSON
  //    Compatible con: Unity (Sprite Atlas), Godot (AtlasTexture),
  //    Phaser (texture atlas), Pixi.js, cualquier motor 2D
  //
  //    Genera un PNG con todas las partes en una grilla,
  //    y un atlas JSON con las coordenadas de cada sprite.
  // ════════════════════════════════════════════════════════════

  async function exportSpritesheet() {
    const parts = RigDefs.FK_ORDER.filter(id => RigState.get(id).img);
    if (!parts.length) { UI.toast('⚠ No hay partes cargadas'); return; }

    UI.toast('⏳ Generando spritesheet...');

    // Calcular layout en grilla
    const PADDING = 4;
    const MAX_COLS = 4;
    const spriteData = [];

    // Recopilar todas las imágenes incluyendo variantes
    const entries = [];
    for (const partId of parts) {
      const sp = RigState.get(partId);
      entries.push({ key: partId, img: sp.img, w: sp.w, h: sp.h });
      if (sp.variants) {
        sp.variants.forEach((v, i) => {
          if (v?.img) entries.push({ key: `${partId}_v${i}`, img: v.img, w: v.w, h: v.h });
        });
      }
    }

    // Grilla automática
    const cols  = Math.min(entries.length, MAX_COLS);
    const rows  = Math.ceil(entries.length / cols);
    const cellW = Math.max(...entries.map(e => e.w)) + PADDING * 2;
    const cellH = Math.max(...entries.map(e => e.h)) + PADDING * 2;
    const sheetW = cols * cellW;
    const sheetH = rows * cellH;

    const canvas = document.createElement('canvas');
    canvas.width  = sheetW;
    canvas.height = sheetH;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, sheetW, sheetH);

    const frames = {};
    entries.forEach((entry, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x   = col * cellW + PADDING;
      const y   = row * cellH + PADDING;
      ctx.drawImage(entry.img, x, y, entry.w, entry.h);
      frames[entry.key] = {
        frame:  { x, y, w: entry.w, h: entry.h },
        pivot:  _getPivotNorm(entry.key.split('_v')[0]),
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: entry.w, h: entry.h },
        sourceSize: { w: entry.w, h: entry.h },
      };
    });

    // Atlas JSON (formato TexturePacker / Unity / Phaser compatible)
    const name  = _charName().replace(/\s+/g, '_');
    const atlas = {
      meta: {
        app:     'RigFlow',
        version: '1.0',
        image:   name + '_sheet.png',
        format:  'RGBA8888',
        size:    { w: sheetW, h: sheetH },
        scale:   1,
      },
      frames,
    };

    // Descargar PNG
    canvas.toBlob(blob => {
      _download(blob, `${name}_sheet.png`);
      // Descargar atlas JSON
      setTimeout(() => {
        _downloadText(JSON.stringify(atlas, null, 2), `${name}_sheet.json`);
        UI.toast(`✓ Spritesheet ${sheetW}×${sheetH}px — ${entries.length} sprites`);
      }, 200);
    }, 'image/png');
  }

  function _getPivotNorm(partId) {
    const sp = RigState.get(partId);
    if (!sp?.pivot || !sp.w || !sp.h) return { x: 0.5, y: 0 };
    return {
      x: Math.round((sp.pivot.x / sp.w) * 1000) / 1000,
      y: Math.round((sp.pivot.y / sp.h) * 1000) / 1000,
    };
  }


  // ════════════════════════════════════════════════════════════
  // 3. GIF ANIMADO
  //    Renderiza la animación activa frame a frame usando el
  //    canvas del editor y encoda con gif.js (CDN).
  //
  //    Sin dependencia de servidor — todo client-side.
  // ════════════════════════════════════════════════════════════

  async function exportGIF() {
    // Cargar gif.js desde CDN si no está disponible
    if (!window.GIF) {
      UI.toast('⏳ Cargando encoder GIF...');
      await _loadScript('https://cdnjs.cloudflare.com/ajax/libs/gif.js/0.2.0/gif.js');
      if (!window.GIF) { UI.toast('⚠ No se pudo cargar gif.js'); return; }
    }

    const rfchar = _getNrcharData();
    if (!rfchar?.animations?.length) { UI.toast('⚠ No hay animaciones en este personaje'); return; }

    // Usar la primera animación disponible (o la activa)
    const anim = rfchar.animations[0];
    const kfs  = anim.keyframes || [];
    if (!kfs.length) { UI.toast('⚠ La animación no tiene frames'); return; }

    const FPS        = 24;
    const DURATION_S = Math.max(...kfs.map(k => k.t)) / (anim.params?.speed ?? 2.2);
    const TOTAL_FRAMES = Math.max(Math.round(DURATION_S * FPS), kfs.length * 2);
    const SIZE       = 320; // GIF output size

    UI.toast(`⏳ Renderizando ${TOTAL_FRAMES} frames...`);

    // Canvas offscreen de renderizado
    const canvas = document.createElement('canvas');
    canvas.width  = SIZE;
    canvas.height = SIZE;

    const gif = new GIF({
      workers:   2,
      quality:   8,
      width:     SIZE,
      height:    SIZE,
      workerScript: 'https://cdnjs.cloudflare.com/ajax/libs/gif.js/0.2.0/gif.worker.js',
    });

    // Renderizar cada frame del GIF
    for (let fi = 0; fi < TOTAL_FRAMES; fi++) {
      const t = (fi / TOTAL_FRAMES) * DURATION_S;
      _renderFrameToCanvas(canvas, anim, t);
      gif.addFrame(canvas, { copy: true, delay: Math.round(1000 / FPS) });
    }

    gif.on('progress', p => {
      if (Math.round(p * 10) % 2 === 0)
        UI.toast(`⏳ Compilando GIF ${Math.round(p * 100)}%...`);
    });

    gif.on('finished', blob => {
      _download(blob, (_charName().replace(/\s+/g, '_') || 'animacion') + '.gif');
      UI.toast('✓ GIF exportado — ' + Math.round(blob.size / 1024) + ' KB');
    });

    gif.render();
  }

  // Renderiza un instante t de una animación en un canvas dado
  function _renderFrameToCanvas(canvas, anim, t) {
    const ctx  = canvas.getContext('2d');
    const kfs  = anim.keyframes || [];
    const fps  = anim.params?.speed ?? 2.2;
    const SIZE = canvas.width;

    // Interpolar ángulos en t
    const angles = _interpolateAngles(kfs, t, fps);
    const bob    = _interpolateProp(kfs, t, fps, 'bob') ?? 0;
    const posX   = _interpolateProp(kfs, t, fps, 'px')  ?? 0;
    const posY   = _interpolateProp(kfs, t, fps, 'py')  ?? 0;

    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.fillStyle = 'rgba(0,0,0,0)'; // Transparente
    ctx.fillRect(0, 0, SIZE, SIZE);

    const ts = RigState.get('torso');
    if (!ts.img) return;

    // Escalar el personaje al tamaño del GIF
    const scaleToFit  = SIZE / FKEngine.CW;
    const stageX      = (SIZE / 2) + posX * scaleToFit;
    const stageY      = (SIZE * 0.48) + posY * scaleToFit;

    const tsc     = ts.scale || 1.0;
    const baseH   = FKEngine.CH * 0.38 * scaleToFit;
    const tScale  = (baseH / ts.h) * tsc;

    // Computar FK y dibujar
    const { worldJoints, tpivX, tpivY } = FKEngine.compute(
      angles, stageX, stageY, bob * scaleToFit, 1, 1, angles.torso ?? 0
    );

    // Dibujar en orden de capas
    LayerSystem.getOrder().forEach(partId => {
      const sp  = RigState.get(partId);
      const img = sp.img;
      if (!img) return;

      if (partId === 'torso') {
        const j = worldJoints.torso;
        if (!j) return;
        ctx.save();
        if (ts.pivot) {
          ctx.translate(tpivX, tpivY);
          ctx.rotate((angles.torso ?? 0) * Math.PI / 180);
          ctx.translate(-tpivX, -tpivY);
        }
        ctx.drawImage(img, j.tox, j.toy, j.pw, j.ph);
        ctx.restore();
      } else {
        const joint = worldJoints[partId];
        if (!joint) return;
        const { ax, ay, ppx, ppy, pw, ph, rad } = joint;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(rad);
        ctx.translate(-ax, -ay);
        ctx.drawImage(img, ax - ppx, ay - ppy, pw, ph);
        ctx.restore();
      }
    });
  }

  // Interpola ángulos entre keyframes
  function _interpolateAngles(kfs, t, fps) {
    const bones = ['torso','head','uarm_r','farm_r','uarm_l','farm_l',
                   'thigh_r','shin_r','thigh_l','shin_l'];
    const tNorm = t * fps; // t en unidades de keyframe

    // Encontrar los dos keyframes vecinos
    let prev = kfs[0], next = kfs[kfs.length - 1];
    for (let i = 0; i < kfs.length - 1; i++) {
      if (kfs[i].t <= tNorm && kfs[i + 1].t >= tNorm) {
        prev = kfs[i]; next = kfs[i + 1]; break;
      }
    }

    const span = next.t - prev.t;
    const alpha = span > 0 ? (tNorm - prev.t) / span : 0;
    const eased = alpha < 0.5
      ? 2 * alpha * alpha
      : 1 - Math.pow(-2 * alpha + 2, 2) / 2; // ease in-out quad

    const out = {};
    bones.forEach(b => {
      const a = prev[b] ?? 0, bv = next[b] ?? 0;
      out[b] = a + (bv - a) * eased;
    });
    return out;
  }

  function _interpolateProp(kfs, t, fps, prop) {
    const tNorm = t * fps;
    let prev = kfs[0], next = kfs[kfs.length - 1];
    for (let i = 0; i < kfs.length - 1; i++) {
      if (kfs[i].t <= tNorm && kfs[i + 1].t >= tNorm) {
        prev = kfs[i]; next = kfs[i + 1]; break;
      }
    }
    const span = next.t - prev.t;
    const alpha = span > 0 ? (tNorm - prev.t) / span : 0;
    return (prev[prop] ?? 0) + ((next[prop] ?? 0) - (prev[prop] ?? 0)) * alpha;
  }

  function _loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }


  // ════════════════════════════════════════════════════════════
  // 4. SPINE 2D JSON
  //    Compatible con: Spine Editor (import), DragonBones,
  //    Phaser (Spine plugin), Pixi.js (Spine runtime)
  //
  //    Genera la estructura que Spine 2D / DragonBones esperan:
  //    bones, slots, skins, animations con timelines de rotación.
  //
  //    NOTA: Las imágenes deben estar en una carpeta con el mismo
  //    nombre que el personaje (convención de Spine).
  // ════════════════════════════════════════════════════════════

  function exportSpine() {
    const rfchar = _getNrcharData();
    if (!rfchar) { UI.toast('⚠ No hay personaje cargado'); return; }

    const ts = RigState.get('torso');
    if (!ts.img) { UI.toast('⚠ Cargá el torso primero'); return; }

    const layout = FKEngine.computeAssembledLayout();
    if (!layout) { UI.toast('⚠ Configurá los pivots primero'); return; }

    // Spine 4.x — coordenadas Y hacia arriba, posiciones relativas al padre.
    // La unidad de Spine es el pixel de canvas (sin normalizar).
    const CW = FKEngine.CW, CH = FKEngine.CH;

    // ── Bones ─────────────────────────────────────────────────
    // Hueso raíz en el centro del canvas
    const rootX = CW / 2;
    const rootY = CH / 2;
    const spineBones = [{ name: 'root', length: 0 }];

    RigDefs.FK_ORDER.forEach(partId => {
      const sp   = RigState.get(partId);
      const def  = RigDefs.getPart(partId);
      const info = layout[partId];
      if (!sp.img || !info) return;

      // Pivot del padre en canvas (o root si no tiene padre)
      const parentInfo = def.parent ? layout[def.parent] : null;
      const parentPivX = parentInfo ? parentInfo.pivCX : rootX;
      const parentPivY = parentInfo ? parentInfo.pivCY : rootY;

      // Posición del pivot de este hueso relativa al padre (Y invertido)
      const boneX = Math.round((info.pivCX - parentPivX) * 100) / 100;
      const boneY = Math.round(-(info.pivCY - parentPivY) * 100) / 100;

      // Longitud del hueso: distancia desde el pivot hasta el tip "natural".
      // En FK cutout el tip es el extremo opuesto del pivot sobre el eje del PNG.
      // Usamos la distancia al borde más lejano del sprite respecto al pivot.
      const pivInSpriteX = sp.pivot ? sp.pivot.x * (info.tScale * (sp.scale || 1) / info.tsc) : info.dw / 2;
      const pivInSpriteY = sp.pivot ? sp.pivot.y * (info.tScale * (sp.scale || 1) / info.tsc) : 0;
      const tipX = info.dh - pivInSpriteY; // eje principal = largo del sprite
      const boneLen = Math.round(Math.max(tipX, pivInSpriteX, info.dw - pivInSpriteX));

      spineBones.push({
        name:   partId,
        parent: def.parent ?? 'root',
        length: boneLen,
        x: boneX,
        y: boneY,
      });
    });

    // ── Slots (orden de dibujado = LayerSystem) ───────────────
    const spineSlots = LayerSystem.getOrder()
      .filter(id => RigState.get(id).img)
      .map(partId => ({
        name:       partId,          // Spine 4.x: slot name = part name (sin sufijo _slot)
        bone:       partId,
        attachment: partId,
      }));

    // ── Skins ─────────────────────────────────────────────────
    // En Spine 4.x la skin default usa el nombre del slot como clave externa
    // y el attachment name como clave interna.
    const skinAttachments = {};
    RigDefs.FK_ORDER.forEach(partId => {
      const sp   = RigState.get(partId);
      const info = layout[partId];
      if (!sp.img || !info) return;

      const sc       = sp.scale || 1;
      const tscRatio = info.tScale * sc / info.tsc; // px canvas por px PNG

      // Pivot del sprite en coords de canvas, relativo al attach (= pivot del hueso)
      const pivInSpriteX = sp.pivot ? sp.pivot.x * tscRatio : info.dw / 2;
      const pivInSpriteY = sp.pivot ? sp.pivot.y * tscRatio : 0;

      // Centro del sprite en coords canvas relativo al pivot (= hueso)
      // Spine Y = positivo hacia arriba
      const cx = (info.dw / 2) - pivInSpriteX;
      const cy = -((info.dh / 2) - pivInSpriteY);

      skinAttachments[partId] = {
        [partId]: {
          type:         'region',
          x:            Math.round(cx * 100) / 100,
          y:            Math.round(cy * 100) / 100,
          rotation:     0,
          width:        Math.round(info.dw),
          height:       Math.round(info.dh),
          // scaleX/scaleY = 1 porque ya convertimos a px canvas en width/height
          scaleX:       1,
          scaleY:       1,
          // path = nombre del archivo PNG (sin extensión), relativo a la carpeta del atlas
          path:         partId,
        },
      };
    });

    // ── Animations ────────────────────────────────────────────
    // Spine 4.x format: animations > boneName > rotate > [{time, value, curve}]
    // "value" en Spine = grados, positivo = antihorario
    const BONE_KEYS = ['torso','head','uarm_r','farm_r','uarm_l','farm_l',
                       'thigh_r','shin_r','thigh_l','shin_l'];
    const spineAnimations = {};

    (rfchar.animations || []).forEach(anim => {
      const kfs = anim.keyframes || [];
      if (!kfs.length) return;

      const fps   = anim.params?.speed ?? 2.2;
      // Duración total en segundos (el t de los keyframes está en beats, fps convierte)
      const dur   = Math.max(...kfs.map(k => k.t)) / fps;
      const bones = {};

      BONE_KEYS.forEach(bone => {
        const hasChange = kfs.some(kf => (kf[bone] ?? 0) !== 0);
        if (!hasChange) return;

        bones[bone] = {
          rotate: kfs.map(kf => ({
            time:  Math.round((kf.t / fps) * 1000) / 1000,
            value: Math.round(-(kf[bone] ?? 0) * 100) / 100, // MF = CW, Spine = CCW
            curve: 'linear',
          })),
        };
      });

      // Traslación global del root (bob = movimiento vertical oscilante, px/py = offset)
      const hasTrans = kfs.some(kf => (kf.px ?? 0) !== 0 || (kf.py ?? 0) !== 0 || (kf.bob ?? 0) !== 0);
      if (hasTrans) {
        bones['root'] = {
          translate: kfs.map(kf => ({
            time:  Math.round((kf.t / fps) * 1000) / 1000,
            x:     Math.round((kf.px ?? 0) * 100) / 100,
            // Bob en MF = desplazamiento hacia abajo; Spine Y = hacia arriba → negar
            y:     Math.round((-(kf.py ?? 0) - (kf.bob ?? 0)) * 100) / 100,
            curve: 'linear',
          })),
        };
      }

      spineAnimations[anim.name] = { bones };
    });

    // ── Output ────────────────────────────────────────────────
    const spineData = {
      skeleton: {
        hash:   Date.now().toString(36),
        spine:  '4.2',
        x:      0,
        y:      0,
        width:  CW,
        height: CH,
        images: './',          // El usuario coloca los PNG junto al .json
        audio:  './',
      },
      bones:  spineBones,
      slots:  spineSlots,
      skins:  [{
        name:        'default',
        attachments: skinAttachments,
      }],
      events:     {},
      animations: spineAnimations,
    };

    const name = _charName().replace(/\s+/g, '_');
    _downloadText(JSON.stringify(spineData, null, 2), `${name}.json`);
    UI.toast(`✓ Spine 4.2 JSON — ${Object.keys(spineAnimations).length} anim. · copiá los PNG junto al archivo`);
  }


  // ════════════════════════════════════════════════════════════
  // 5. DRAGONBONES JSON
  //    Compatible con: Cocos2d-x, Egret, Unity (via plugin),
  //    y cualquier runtime que soporte Spine via la conversion
  //    automatica que DragonBones incluye.
  //
  //    Estructura: { armature, bone, slot, skin, animation }
  //    Coordenadas: Y hacia arriba, origen en el pivot del hueso.
  // ════════════════════════════════════════════════════════════
  function exportDragonBones() {
    const rfchar = _getNrcharData();
    if (!rfchar) { UI.toast('⚠ No hay personaje cargado'); return; }

    const ts = RigState.get('torso');
    if (!ts.img) { UI.toast('⚠ Cargá el torso primero'); return; }

    const layout = FKEngine.computeAssembledLayout();
    if (!layout) { UI.toast('⚠ Configurá los pivots primero'); return; }

    const CW = FKEngine.CW, CH = FKEngine.CH;
    const name = _charName().replace(/\s+/g, '_');

    // ── Bones ─────────────────────────────────────────────────
    // DragonBones separa 'root' del armature y luego lista los huesos del rig.
    // Posiciones relativas al padre, Y invertido.
    const rootX = CW / 2, rootY = CH / 2;
    const dbBones = [{ name: 'root', length: 0, type: 'bone' }];

    RigDefs.FK_ORDER.forEach(partId => {
      const sp   = RigState.get(partId);
      const def  = RigDefs.getPart(partId);
      const info = layout[partId];
      if (!sp.img || !info) return;

      const parentInfo = def.parent ? layout[def.parent] : null;
      const pPivX = parentInfo ? parentInfo.pivCX : rootX;
      const pPivY = parentInfo ? parentInfo.pivCY : rootY;

      const sc       = sp.scale || 1;
      const tscRatio = info.tScale * sc / info.tsc;
      const pivInSpriteY = sp.pivot ? sp.pivot.y * tscRatio : 0;
      const boneLen = Math.round(info.dh - pivInSpriteY);

      dbBones.push({
        name:   partId,
        parent: def.parent ?? 'root',
        length: boneLen,
        type:   'bone',
        transform: {
          x:  Math.round((info.pivCX - pPivX) * 100) / 100,
          y:  Math.round(-(info.pivCY - pPivY) * 100) / 100,
          skX: 0, skY: 0, scX: 1, scY: 1,
        },
      });
    });

    // ── Slots ─────────────────────────────────────────────────
    const dbSlots = LayerSystem.getOrder()
      .filter(id => RigState.get(id).img)
      .map((partId, i) => ({
        name:       partId,
        parent:     partId,
        displayIndex: 0,
        z:          i,
      }));

    // ── Skins / display list ───────────────────────────────────
    const displays = {};
    RigDefs.FK_ORDER.forEach(partId => {
      const sp   = RigState.get(partId);
      const info = layout[partId];
      if (!sp.img || !info) return;

      const sc       = sp.scale || 1;
      const tscRatio = info.tScale * sc / info.tsc;
      const pivInSpriteX = sp.pivot ? sp.pivot.x * tscRatio : info.dw / 2;
      const pivInSpriteY = sp.pivot ? sp.pivot.y * tscRatio : 0;

      displays[partId] = [{
        type:      'image',
        name:      `${name}/${partId}`,
        transform: {
          x:  Math.round((info.dw / 2 - pivInSpriteX) * 100) / 100,
          y:  Math.round(-(info.dh / 2 - pivInSpriteY) * 100) / 100,
          scX: 1, scY: 1, skX: 0, skY: 0,
        },
        pivot: {
          x: sp.pivot ? sp.pivot.x / sp.w : 0.5,
          y: sp.pivot ? sp.pivot.y / sp.h : 0,
        },
      }];
    });

    // ── Animations ────────────────────────────────────────────
    const BONE_KEYS = ['torso','head','uarm_r','farm_r','uarm_l','farm_l',
                       'thigh_r','shin_r','thigh_l','shin_l'];
    const dbAnimations = (rfchar.animations || []).map(anim => {
      const kfs = anim.keyframes || [];
      if (!kfs.length) return null;
      const fps = anim.params?.speed ?? 2.2;
      const dur = Math.max(...kfs.map(k => k.t)) / fps;

      const boneTracks = {};
      BONE_KEYS.forEach(bone => {
        const hasChange = kfs.some(kf => (kf[bone] ?? 0) !== 0);
        if (!hasChange) return;
        boneTracks[bone] = {
          rotateFrame: kfs.map(kf => ({
            duration: 0,
            tweenEasing: 0,
            rotate: Math.round(-(kf[bone] ?? 0) * 100) / 100,
          })),
        };
      });

      // Bob/pos en el root
      const hasTrans = kfs.some(kf => (kf.px ?? 0) !== 0 || (kf.py ?? 0) !== 0 || (kf.bob ?? 0) !== 0);
      if (hasTrans) {
        boneTracks['root'] = {
          translateFrame: kfs.map(kf => ({
            duration: 0,
            tweenEasing: 0,
            x: Math.round((kf.px ?? 0) * 100) / 100,
            y: Math.round((-(kf.py ?? 0) - (kf.bob ?? 0)) * 100) / 100,
          })),
        };
      }

      return {
        name:      anim.name,
        duration:  Math.round(dur * 24),  // DragonBones usa frames a 24fps por defecto
        playTimes: 0,                      // 0 = loop infinito
        bone:      Object.entries(boneTracks).map(([n, v]) => ({ name: n, ...v })),
      };
    }).filter(Boolean);

    // ── Textura / atlas info ───────────────────────────────────
    const textureAtlas = {
      name:       `${name}_tex`,
      imagePath:  `${name}_sheet.png`,
      SubTexture: RigDefs.FK_ORDER.filter(id => RigState.get(id).img).map(partId => {
        const sp = RigState.get(partId);
        return {
          name:          `${name}/${partId}`,
          width:         sp.w,
          height:        sp.h,
          frameX:        0, frameY: 0,
          frameWidth:    sp.w,
          frameHeight:   sp.h,
          pivot:         `${sp.pivot ? sp.pivot.x / sp.w : 0.5},${sp.pivot ? sp.pivot.y / sp.h : 0}`,
        };
      }),
    };

    // ── Output principal ──────────────────────────────────────
    const dbData = {
      frameRate: 24,
      name,
      version:   '5.5',
      compatibleVersion: '5.5',
      armature: [{
        type:          'Armature',
        frameRate:     24,
        name,
        aabb:          { x: 0, y: 0, width: CW, height: CH },
        bone:          dbBones,
        slot:          dbSlots,
        skin:          [{ name: 'default', slot: Object.entries(displays).map(([n,d]) => ({ name: n, display: d })) }],
        animation:     dbAnimations,
        defaultActions: [{ gotoAndPlay: dbAnimations[0]?.name ?? 'idle' }],
      }],
    };

    // DragonBones se distribuye como dos archivos: _ske.json + _tex.json
    _downloadText(JSON.stringify(dbData, null, 2),         `${name}_ske.json`);
    setTimeout(() => {
      _downloadText(JSON.stringify(textureAtlas, null, 2), `${name}_tex.json`);
      UI.toast(`✓ DragonBones 5.5 — ${dbAnimations.length} anim. (${name}_ske.json + ${name}_tex.json)`);
    }, 300);
  }


  // ════════════════════════════════════════════════════════════
  // 6. MF SCENE JSON
  //    Formato nativo del compilador de escenas de RigFlow.
  //    Captura el estado completo de la escena: personajes,
  //    animaciones activas, skins, camara, fondos y metadatos.
  //
  //    Estructura:
  //    {
  //      meta: { format, version, ... },
  //      scene: {
  //        canvas: { w, h },
  //        background: { color, image? },
  //        characters: [{
  //          id, charName, rigFile,
  //          position: { x, y }, scale, flip, zIndex,
  //          activeAnimation: { name, loop, speed },
  //          activeSkin: { slotOverrides },
  //          parts: { partId: { pivot, attach, scale, flip, img } },
  //          layerOrder: [],
  //          animations: [],
  //        }]
  //      }
  //    }
  //
  //    Las imágenes se incluyen como base64 para portabilidad,
  //    o como rutas relativas si el tamaño es prohibitivo.
  //    El flag `embedImages` controla esto.
  // ════════════════════════════════════════════════════════════
  async function exportMFScene({ embedImages = false } = {}) {
    const rfchar = _getNrcharData();
    if (!rfchar) { UI.toast('⚠ No hay personaje cargado'); return; }

    const ts = RigState.get('torso');
    if (!ts.img) { UI.toast('⚠ Cargá al menos el torso para exportar la escena'); return; }

    UI.toast('⏳ Preparando MF Scene JSON...');

    const layout = FKEngine.computeAssembledLayout();
    const CW = FKEngine.CW, CH = FKEngine.CH;
    const name = _charName().replace(/\s+/g, '_');

    // ── Helper: imagen → base64 data URL ──────────────────────
    async function _imgToBase64(img) {
      if (!img?.src) return null;
      // Si ya es base64 la devolvemos directamente
      if (img.src.startsWith('data:')) return img.src;
      // Si es blob URL la convertimos via canvas
      const c = document.createElement('canvas');
      c.width  = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      return c.toDataURL('image/png');
    }

    // ── Partes del personaje activo ────────────────────────────
    const partsData = {};
    for (const partId of RigDefs.FK_ORDER) {
      const sp  = RigState.get(partId);
      const def = RigDefs.getPart(partId);
      if (!sp.img) continue;

      const partEntry = {
        label:  def.label,
        size:   { w: sp.w, h: sp.h },
        scale:  sp.scale ?? 1,
        flip:   sp.flip  ?? false,
        pivot:  sp.pivot  ? { x: sp.pivot.x,  y: sp.pivot.y  } : null,
        attach: sp.attach ? { x: sp.attach.x, y: sp.attach.y } : null,
        // Posición en canvas en pose de reposo (útil para renderers externos)
        restPose: layout?.[partId] ? {
          pivCX: Math.round(layout[partId].pivCX * 100) / 100,
          pivCY: Math.round(layout[partId].pivCY * 100) / 100,
          ox:    Math.round(layout[partId].ox    * 100) / 100,
          oy:    Math.round(layout[partId].oy    * 100) / 100,
          dw:    Math.round(layout[partId].dw    * 100) / 100,
          dh:    Math.round(layout[partId].dh    * 100) / 100,
        } : null,
      };

      if (embedImages) {
        partEntry.img = await _imgToBase64(sp.img);
      } else {
        partEntry.imgPath = `parts/${partId}.png`;
      }

      // Variantes de skin
      if (sp.variants?.length) {
        partEntry.variants = [];
        for (let i = 0; i < sp.variants.length; i++) {
          const v = sp.variants[i];
          if (!v?.img) continue;
          const vEntry = { index: i };
          if (embedImages) vEntry.img = await _imgToBase64(v.img);
          else             vEntry.imgPath = `parts/${partId}_v${i}.png`;
          partEntry.variants.push(vEntry);
        }
      }

      partsData[partId] = partEntry;
    }

    // ── Animaciones ───────────────────────────────────────────
    const animsData = (rfchar.animations || []).map(anim => ({
      name:      anim.name,
      preset:    anim.preset ?? null,
      params:    anim.params ?? {},
      keyframes: (anim.keyframes || []).map(kf => ({ ...kf })),
    }));

    // Animacion activa detectada desde el KeyframeSystem (si existe)
    let activeAnimName = null;
    try { activeAnimName = (typeof KeyframeSystem !== 'undefined') ? KeyframeSystem.getCurrent() : null; } catch(_) {}

    // ── Construccion del personaje para la escena ──────────────
    const characterEntry = {
      id:         `char_${name}`,
      charName:   _charName(),
      // Posición en la escena (centro del canvas por defecto)
      position:   { x: CW / 2, y: CH * 0.48 },
      scale:      1.0,
      flip:       false,
      zIndex:     0,
      // Animacion activa al momento de exportar
      activeAnimation: activeAnimName ? {
        name:  activeAnimName,
        loop:  true,
        speed: 1.0,
      } : null,
      // Skin activo (variante 0 de todas las partes = default)
      activeSkin: {
        name:         'default',
        slotOverrides: {},    // { partId: variantIndex }
      },
      layerOrder: (typeof LayerSystem !== 'undefined') ? LayerSystem.getOrder() : RigDefs.FK_ORDER,
      rig: {
        // Dimensiones de referencia del canvas en el que se configuró el rig
        canvasSize:      { w: CW, h: CH },
        referenceHeight: Math.round(CH * 0.38),
        parts:           partsData,
        animations:      animsData,
      },
    };

    // ── Escena completa ────────────────────────────────────────
    const sceneData = {
      meta: {
        format:      'rigflow_scene',
        version:     '1.0',
        generator:   'RigFlow',
        exportedAt:  new Date().toISOString(),
        embedImages,
        // Instruccion para renderers externos
        usage: embedImages
          ? 'Standalone: todas las imagenes estan embebidas en base64.'
          : `Externo: los PNG deben estar en la carpeta parts/ junto a este archivo.`,
      },
      scene: {
        canvas:     { w: CW, h: CH },
        background: { color: '#0a0a14', image: null },
        // Array de personajes — extensible para multi-char
        characters: [ characterEntry ],
        // Camara (identidad por defecto — el compilador puede sobreescribir esto)
        camera: {
          x: 0, y: 0,
          zoom: 1.0,
          rotation: 0,
        },
      },
    };

    const json = JSON.stringify(sceneData, null, 2);
    const filename = `${name}_scene.mfscene`;
    _downloadText(json, filename, 'application/json');

    const parts = Object.keys(partsData).length;
    const anims = animsData.length;
    UI.toast(`✓ MF Scene exportada — ${parts} partes · ${anims} anim. · ${embedImages ? 'imágenes embebidas' : 'rutas externas'}`);
  }


  // ── API pública ───────────────────────────────────────────────
  return { exportJSON, exportSpritesheet, exportGIF, exportSpine, exportDragonBones, exportMFScene };

})();

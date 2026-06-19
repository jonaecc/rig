// ═══════════════════════════════════════════════════════════
// RENDER ESCENA
// ═══════════════════════════════════════════════════════════
function renderScene() {
  const cv = sceneCanvas, ctx = sceneCTX;
  const dpr = window.devicePixelRatio || 1;
  // Con setTransform(dpr) activo el contexto trabaja en CSS pixels
  const W = cv.width / dpr, H = cv.height / dpr;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // Bug fix: el clearRect ya NO se hace aquí incondicionalmente.
  // Antes borraba todo el canvas siempre, incluso cuando el fondo de video
  // no tenía un frame nuevo listo (readyState<2 transitorio) — dejando el
  // canvas en blanco/gris por un frame y causando el parpadeo reportado.
  // Ahora cada rama de fondo decide si necesita limpiar antes de redibujar.

  // Fondo — dibujar a dimensión de canvas CSS (destino correcto)
  // Bug fix: bgVideo.readyState puede oscilar momentáneamente por debajo de 2
  // incluso en un video pausado y funcionando (el navegador gestiona buffers
  // de decodificación internamente). Antes, cualquier caída transitoria hacía
  // que el código cayera al fondo gris de "sin contenido", causando el parpadeo
  // reportado cada vez que el readyState fluctuaba.
  // Fix: cachear el último frame válido del video en un canvas offscreen y
  // reutilizar esa copia cuando el <video> en vivo no tiene un frame listo.
  // Esto permite seguir haciendo clearRect normal cada frame (necesario para
  // que personajes y media se redibujen bien en sus posiciones nuevas) sin
  // nunca exponer el fondo gris de "sin contenido" una vez que el video cargó.
  ctx.clearRect(0, 0, W, H);
  if (bgVideo && bgVideo.readyState >= 2) {
    if (!bgVideo._frameCache) bgVideo._frameCache = document.createElement('canvas');
    const fc = bgVideo._frameCache;
    if (fc.width !== bgVideo.videoWidth || fc.height !== bgVideo.videoHeight) {
      fc.width  = bgVideo.videoWidth  || 1;
      fc.height = bgVideo.videoHeight || 1;
    }
    fc.getContext('2d').drawImage(bgVideo, 0, 0, fc.width, fc.height);
    ctx.drawImage(bgVideo, 0, 0, W, H);
  } else if (bgVideo && bgVideo._frameCache) {
    // Frame en vivo momentáneamente no disponible — usar la última copia
    // válida en vez del fondo gris, evitando el flash.
    ctx.drawImage(bgVideo._frameCache, 0, 0, W, H);
  } else if (bgImage) {
    ctx.drawImage(bgImage, 0, 0, W, H);
  } else {
    ctx.fillStyle = '#141414';
    ctx.fillRect(0, 0, W, H);
    // Grid — skip during playback for performance
    if (!playing) {
      ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < W; x += 40) { ctx.moveTo(x,0); ctx.lineTo(x,H); }
      for (let y = 0; y < H; y += 40) { ctx.moveTo(0,y); ctx.lineTo(W,y); }
      ctx.stroke();
    }
  }

  // Video de pista (timeline) activo en el playhead actual — se dibuja
  // SIEMPRE como fondo completo, tapando al fondo de escena (bgVideo/bgImage)
  // mientras su bloque esté activo. A diferencia del fondo de escena, este
  // se elige por bloque/tiempo, no es estático para toda la duración.
  _drawActiveVideoTrackBackground(ctx, W, H);

  // Render en orden de capas (layerStack define el z-order)
  // Si layerStack está vacío usamos el orden legacy (chars → media)
  const stack = layerStack.length
    ? layerStack
    : [
        ...characters.map((_,i) => ({ type:'char',  idx:i })),
        ...mediaTracks.map((_,i) => ({ type:'media', idx:i })),
      ];

  stack.forEach(entry => {
    if (entry.type === 'char') {
      const c = characters[entry.idx];
      if (!c || !c.visible) return;
      drawCharacter(ctx, c, entry.idx, entry.idx === selectedChar);
    } else if (entry.type === 'media') {
      const track = mediaTracks[entry.idx];
      if (!track || track.type !== 'image') return;
      _renderOneMediaTrack(ctx, track, entry.idx);
    }
  });

  // Destinos de los bloques activos al tiempo actual
  if (!_isRendering) {
    characters.forEach((ch, ci) => {
      const track = tlTracks[ci];
      if (!track) return;
      track.blocks.forEach(bl => {
        if (playhead >= bl.start && playhead < bl.start + bl.dur) {
          if (bl.destX != null && bl.destY != null) {
            ctx.save();
            ctx.strokeStyle = ch.color; ctx.lineWidth = 1; ctx.setLineDash([4,4]);
            ctx.beginPath(); ctx.moveTo(ch.x, ch.y); ctx.lineTo(bl.destX, bl.destY); ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath(); ctx.arc(bl.destX, bl.destY, 6, 0, Math.PI*2);
            ctx.strokeStyle = ch.color; ctx.stroke();
            ctx.restore();
          }
        }
      });
    });
  }

  // NOTE: audio sync is handled by animLoop only (not here)
}


// ─────────────────────────────────────────────────────────────
// normalizeKFs — asegura que los t de los keyframes estén en 0..1
// El rig CustomAnim usa t=0,1,2,3... mientras que KS usa 0..1
// ─────────────────────────────────────────────────────────────
function normalizeKFs(kfs) {
  if (!kfs || !kfs.length) return kfs;
  const sorted = [...kfs].sort((a, b) => a.t - b.t);
  const tMin = sorted[0].t, tMax = sorted[sorted.length - 1].t;
  const range = tMax - tMin;
  if (range <= 1.0) return sorted; // ya están normalizados
  return sorted.map(kf => ({ ...kf, t: (kf.t - tMin) / range }));
}

// ─────────────────────────────────────────────────────────────
// evalAnimAt — interpola keyframes de animación custom con
// Catmull-Rom (C1 continuo) para ángulos/posición y smoothstep
// para parámetros de movimiento (speed, bob, tilt).
// Idéntico al algoritmo de KeyframeSystem.evalAt del rig.
//
// MODO LOOP vs NO-LOOP:
//   Si primer y último KF son prácticamente iguales (diff < 1.5°/px)
//   → se tratan como ciclo cerrado (walk, run, idle): wrap para
//     tangentes suaves en los extremos.
//   Si los extremos difieren → animación de A→B (jump, etc.):
//     tangentes clamped en bordes para evitar el "vaivén" inicial
//     y final.
//
// kfs: array de { t, uarm_r, farm_r, thigh_r, shin_r, ... }
// tNorm: valor normalizado 0..1 dentro del ciclo
// ─────────────────────────────────────────────────────────────

// Catmull-Rom hermite cúbico con parametrización no uniforme.
// Interpola entre p1 y p2 usando tangentes calculadas desde los
// vecinos p0 y p3. h ∈ [0,1] es el parámetro local en el segmento.
function _crVal(p0, p1, p2, p3, h, dt01, dt12, dt23) {
  const m1 = dt12 * (p2 - p0) / Math.max(dt01 + dt12, 0.0001);
  const m2 = dt12 * (p3 - p1) / Math.max(dt12 + dt23, 0.0001);
  const h2 = h * h, h3 = h2 * h;
  return (2*h3 - 3*h2 + 1)*p1 + (h3 - 2*h2 + h)*m1 + (-2*h3 + 3*h2)*p2 + (h3 - h2)*m2;
}

// Campos interpolados con Catmull-Rom (posición y ángulos)
const _EA_CR = ['uarm_r','uarm_l','farm_r','farm_l','thigh_r','thigh_l',
                'shin_r','shin_l','torso','head','px','py','rot'];
// Campos interpolados con smoothstep (parámetros de movimiento)
const _EA_SS = ['speed','bob','tilt'];

function evalAnimAt(kfs, tNorm) {
  if (!kfs || !kfs.length) return null;
  if (kfs.length === 1) return { ...kfs[0] };

  const sorted = [...kfs].sort((a, b) => a.t - b.t);
  const first  = sorted[0];
  const last   = sorted[sorted.length - 1];

  // Detectar si la animación es un loop real comparando primer y último KF.
  // Si la diferencia máxima en cualquier campo CR es < umbral → es loop.
  const LOOP_THRESHOLD = 1.5; // grados / px
  let maxDiff = 0;
  for (const key of _EA_CR) {
    const d = Math.abs((first[key] ?? 0) - (last[key] ?? 0));
    if (d > maxDiff) maxDiff = d;
  }
  const isLoop = maxDiff < LOOP_THRESHOLD;

  // Clamping en extremos
  if (tNorm <= first.t) return { ...first };
  if (!isLoop && tNorm >= last.t) return { ...last };

  // Localizar segmento activo [segI, segI+1]
  let segI = sorted.length - 1; // segmento de cierre (solo en modo loop)
  for (let i = 0; i < sorted.length - 1; i++) {
    if (tNorm >= sorted[i].t && tNorm <= sorted[i + 1].t) { segI = i; break; }
  }

  const kA = sorted[segI];
  const kB = isLoop
    ? (segI + 1 < sorted.length ? sorted[segI + 1] : first)
    : sorted[Math.min(segI + 1, sorted.length - 1)];

  // Vecinos para tangentes: wrap en loop, clamp en no-loop
  const kPrev = segI > 0
    ? sorted[segI - 1]
    : (isLoop ? last : kA);          // clamp → tangente inicial = 0

  const kNextIdx = segI + 2;
  const kNext = kNextIdx < sorted.length
    ? sorted[kNextIdx]
    : (isLoop
        ? (segI + 1 < sorted.length ? first : sorted[0])
        : kB);                        // clamp → tangente final = 0

  // Duraciones de segmentos (para tangentes no uniformes)
  const tB     = isLoop ? (segI + 1 < sorted.length ? kB.t : 1.0) : kB.t;
  const tPrev  = segI > 0
    ? kA.t - kPrev.t
    : (isLoop ? kA.t - (last.t - 1.0) : 0.0001);
  const dt01   = Math.max(tPrev, 0.0001);
  const dt12   = Math.max(tB - kA.t, 0.0001);
  const tNextT = kNextIdx < sorted.length
    ? kNext.t
    : (isLoop ? first.t + 1.0 : tB + dt12);
  const dt23   = Math.max(tNextT - tB, 0.0001);

  // Parámetro local h ∈ [0,1] dentro del segmento
  const h   = (tNorm - kA.t) / dt12;
  const hss = h * h * (3 - 2 * h); // smoothstep para campos SS

  const lerpSS = (key, def = 0) => {
    const va = kA[key] ?? def, vb = kB[key] ?? def;
    return va + (vb - va) * hss;
  };
  const lerpCR = (key, def = 0) => _crVal(
    kPrev[key] ?? def, kA[key] ?? def, kB[key] ?? def, kNext[key] ?? def,
    h, dt01, dt12, dt23
  );

  const out = {};
  _EA_SS.forEach(k => { out[k] = lerpSS(k, k === 'speed' ? 2.2 : 0); });
  _EA_CR.forEach(k => { out[k] = lerpCR(k, 0); });
  return out;
}

function calcRootMotion(ch, active, prog, sx, sy) {
  const endX = active.destX ?? sx;
  const endY = active.destY ?? sy;

  if (ch.animState && ch.animState.keyframes && ch.animState.keyframes.length >= 2) {
    const kfs = ch.animState.keyframes;
    const sorted = [...kfs].sort((a, b) => a.t - b.t);
    const hasPxPy = sorted.some(k => k.px != null);

    if (hasPxPy) {
      // Conversion de escala rig -> escena:
      // px/py fueron grabados en el canvas del rig (CH=640, baseH = 640*0.38 = 243.2px).
      // La escena dibuja el personaje con baseH=80px (hardcoded en drawCharacter).
      // El factor correcto es (SCENE_BASE_H * offsetScale) / RIG_BASE_H,
      // el mismo ratio que hay entre tScale_scene y tScale_rig.
      //
      // FIX: usar active._offsetScale (la escala del personaje CONGELADA en el
      // momento de crear el bloque) en lugar de ch.scale (la escala ACTUAL).
      // Sin esto, cambiar el tamaño del personaje después de configurar la
      // trayectoria desincroniza el offset de animación de la distancia
      // start→destino marcada en el canvas (que es fija en píxeles de pantalla):
      // personaje agrandado después → offset crece y domina sobre la trayectoria
      // fija (el personaje "no se desplaza", solo tiembla en el offset);
      // personaje achicado después → offset se reduce más que el cuerpo visual,
      // percibiéndose como saltos erráticos relativos a su tamaño.
      // Bloques viejos (sin _offsetScale guardado) caen en ch.scale como antes.
      const baseScale    = active._offsetScale ?? (ch.scale || 1.0);
      const RIG_BASE_H   = 640 * 0.38;   // 243.2px - FKEngine en engine.js
      const SCENE_BASE_H = 80;            // drawCharacter en render.js
      const pxScale = (SCENE_BASE_H * baseScale) / RIG_BASE_H;

      // Ancla en el primer keyframe (t=0): referencia cero del offset.
      const anchorPx = sorted[0].px ?? 0;
      const anchorPy = sorted[0].py ?? 0;

      const p = ch.animState.params || {};
      let speed;
      if (active.animMode === 'reps') {
        speed = (active.animReps ?? 1.0) / (active.dur ?? 1.0);
      } else {
        speed = active.animSpeed ?? p.speed ?? 2.2;
      }
      const tNorm = (ch.animState.t * speed) % 1.0;
      const curKf = evalAnimAt(sorted, tNorm);

      if (curKf && curKf.px != null) {
        const trajX = sx + (endX - sx) * prog;
        const trajY = sy + (endY - sy) * prog;

        // Offset relativo al ancla, escalado al tamano del personaje en escena
        const offX = (curKf.px - anchorPx) * pxScale;
        const offY = (curKf.py - anchorPy) * pxScale;

        return { rx: trajX + offX, ry: trajY + offY };
      }
    }
  }

  // Fallback: interpolacion lineal pura (sin keyframes px/py)
  return { rx: sx + (endX - sx) * prog, ry: sy + (endY - sy) * prog };
}



// ════════════════════════════════════════════════════════════════
// FIN engine.js — inicio de NANO SCENE
// ════════════════════════════════════════════════════════════════

// WebGL habilitado por defecto — usar el botón en la UI para cambiar.



// ─────────────────────────────────────────────────────────────
// updateBlockProps — sincroniza el panel con el bloque seleccionado.
// SOLO lee del bloque y escribe al DOM (bloque → panel).
// NO llama a updateSelectedBlock(): esa función hace lo inverso
// (panel → bloque) y causaría que valores residuales del bloque
// anterior contaminen un bloque recién creado con startX/startY
// incorrectos.
// ─────────────────────────────────────────────────────────────
function updateBlockProps() {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  if (!bl) return;

  const modeSelect  = document.getElementById('prop-anim-mode');
  const repsInput   = document.getElementById('prop-anim-reps');
  const speedSlider = document.getElementById('prop-anim-speed');
  const repsRow     = document.getElementById('prop-anim-reps-row');
  const speedRow    = document.getElementById('prop-anim-speed-row');
  const speedVal    = document.getElementById('prop-anim-speed-val');

  const isReps = (bl.animMode ?? 'loop') === 'reps';
  if (modeSelect)  modeSelect.value = bl.animMode ?? 'loop';
  if (repsRow)     repsRow.style.display  = isReps ? '' : 'none';
  if (speedRow)    speedRow.style.display = isReps ? 'none' : '';
  if (repsInput)   repsInput.value = bl.animReps ?? 1.0;
  if (speedSlider) {
    const pct = Math.round((bl.animSpeed ?? 2.2) * 100);
    speedSlider.value = pct;
    if (speedVal) speedVal.textContent = (pct / 100).toFixed(1) + 'x';
  }
  drawTracks();
}

// ─────────────────────────────────────────────────────────────
// getPartImg — resuelve la imagen activa de una parte (respeta variante)
// ─────────────────────────────────────────────────────────────
function getPartImg(sp) {
  if (!sp) return null;
  const av = sp.activeVariant ?? 0;
  if (av > 0) {
    const v = sp.variants?.[av - 1];
    if (v?.img) return v.img;
  }
  return sp.img ?? null;
}

// ─────────────────────────────────────────────────────────────
// getHeadFrameImage — obtiene el Image del sprite de cabeza
// según el mood actual, el tiempo y si está hablando
// ─────────────────────────────────────────────────────────────
function getHeadFrameImage(char, t) {
  const ha = char.headAnim;
  if (!ha?.sprites) return null;
  const mood = char.currentMood || 'normal';
  const slots = ha.sprites[mood];
  if (!slots) return null;
  const hasAny = slots.some(s => s !== null);
  if (!hasAny) return null;

  if (!char.mouthTalking && !ha.talking) {
    return slots[0]?.img ?? null;
  }

  // Talking: ciclar 4 slots a la velocidad configurada
  const speed = ha.speed ?? 0.6;
  const frameIdx = Math.floor(t * speed * 4) % 4;
  return slots[frameIdx]?.img ?? slots[0]?.img ?? null;
}

// ── Helper: resuelve la cantidad de bob para un personaje en el frame actual ──
// Prioridad: bloque activo (null=AUTO→char, true=ON, false=OFF) → personaje → default.
function _resolveBob(char, activeBlk, defaultBob) {
  const blState  = activeBlk?.bobEnabled;   // null | true | false
  const blHeight = activeBlk?.bobHeight;
  if (blState === false) return 0;           // bloque fuerza OFF
  if (blState === true)  return blHeight != null ? blHeight : defaultBob;  // bloque fuerza ON
  // AUTO (null/undefined): usa configuración del personaje
  if (char.bobEnabled === false) return 0;
  return char.bobHeight != null ? char.bobHeight : defaultBob;
}

function drawCharacter(ctx, char, ci, selected) {

  try {
    const torso = char.parts?.torso;
    if (!torso || !torso.img) {
      ctx.save();
      ctx.strokeStyle = char.color;
      ctx.lineWidth = 1;
      if (!_isRendering) {
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(char.x - 20, char.y - 40, 40, 80);
        ctx.setLineDash([]);
      }
      ctx.fillStyle = char.color;
      ctx.font = '10px JetBrains Mono';
      ctx.textAlign = 'center';
      ctx.fillText(char.name, char.x, char.y + 50);
      ctx.restore();
      return;
    }

    const as = char.animState || { preset: 'idle', t: 0, params: PRESETS.idle };
    const p  = as.params || PRESETS[as.basePreset || as.preset || 'idle'] || PRESETS.idle;
    const t  = as.t || 0;

    // FIX #6: si la animación tiene keyframes[], usar interpolación real
    // en lugar del cálculo procedural de senos (que ignoraba los ángulos custom)
    const kfs = as.keyframes;
    let angles, bobOffset;

    if (kfs && kfs.length >= 2) {
      // Animación custom con keyframes: interpolar igual que el rig
      // Obtener velocidad: primero por bloque (si existe), sino global del personaje
      let speed = p.speed ?? 2.2;
      let activeBlk = null;   // hoisted — accesible fuera del if para _resolveBob
      if (ci >= 0) {
        const track = tlTracks[ci];
        if (track) {
          activeBlk = track.blocks.find(b => playhead >= b.start && playhead < b.start + b.dur);
          if (activeBlk) {
            if (activeBlk.animMode === 'reps') {
              speed = (activeBlk.animReps ?? 1.0) / (activeBlk.dur ?? 1.0);
            } else {
              speed = activeBlk.animSpeed ?? speed;
            }
          }
        }
      }
      const sorted = [...kfs].sort((a, b) => a.t - b.t);
      const tNorm = (t * speed) % 1.0;
      const kf = evalAnimAt(sorted, tNorm);

      // Bob: bloque activo tiene prioridad; null=AUTO usa config del personaje.
      // kf.bob=0 significa sin bob en esa pose → se respeta en modo AUTO.
      const kfBob = kf.bob ?? 0;
      const bobAmt = _resolveBob(char, activeBlk, kfBob);
      const phase = t * (kf.speed ?? speed) * 2 * Math.PI;
      bobOffset = -((1 - Math.cos(phase)) / 2) * bobAmt;

      angles = {
        torso:   kf.torso   ?? 0,
        head:    kf.head    ?? 0,
        uarm_r:  kf.uarm_r  ?? 0,
        uarm_l:  kf.uarm_l  ?? 0,
        farm_r:  kf.farm_r  ?? 0,
        farm_l:  kf.farm_l  ?? 0,
        thigh_r: kf.thigh_r ?? 0,
        thigh_l: kf.thigh_l ?? 0,
        shin_r:  kf.shin_r  ?? 0,
        shin_l:  kf.shin_l  ?? 0,
        arm_r: kf.uarm_r ?? 0, arm_l: kf.uarm_l ?? 0,
        leg_r: kf.thigh_r ?? 0, leg_l: kf.thigh_l ?? 0,
      };
    } else {
      // Animación built-in o sin keyframes: cálculo procedural original
      let procSpeed = p.speed ?? 1;
      let activeBlk = null;   // accesible fuera del if para _resolveBob
      if (ci >= 0) {
        const track = tlTracks[ci];
        if (track) {
          activeBlk = track.blocks.find(b => playhead >= b.start && playhead < b.start + b.dur);
          if (activeBlk) {
            if (activeBlk.animMode === 'reps') {
              procSpeed = (activeBlk.animReps ?? 1.0) / (activeBlk.dur ?? 1.0);
            } else {
              procSpeed = activeBlk.animSpeed ?? procSpeed;
            }
          }
        }
      }
      const phase = t * procSpeed * 2 * Math.PI;
      let tiltAng = 0, armR = 0, armL = 0, legR = 0, legL = 0, headAng = 0;
      const preset = as.basePreset || as.preset;

      if (preset === 'jump') {
        tiltAng = Math.sin(phase * .5) * (p.tilt ?? 0);
        armR    = Math.sin(phase) * (p.arm ?? 0);
        armL    = -armR;
        legR    = Math.sin(phase) * (p.leg ?? 0);
        legL    = -legR;
        headAng = Math.sin(phase * .5) * (p.head ?? 0);
      } else if (preset === 'fight') {
        tiltAng = Math.sin(phase * 2) * (p.tilt ?? 0);
        armR    = Math.sin(phase) * (p.arm ?? 0);
        armL    = Math.sin(phase + Math.PI * .6) * (p.arm ?? 0);
        legR    = Math.sin(phase * .5) * (p.leg ?? 0) * .4;
        legL    = -legR;
        headAng = Math.sin(phase * 2) * (p.head ?? 0) * .5;
      } else if (preset === 'dance') {
        tiltAng = Math.sin(phase) * (p.tilt ?? 0);
        armR    = Math.sin(phase) * (p.arm ?? 0);
        armL    = Math.sin(phase + Math.PI) * (p.arm ?? 0);
        legR    = Math.sin(phase + Math.PI * .25) * (p.leg ?? 0);
        legL    = Math.sin(phase - Math.PI * .25) * (p.leg ?? 0);
        headAng = Math.sin(phase * 2) * (p.head ?? 0);
      } else {
        tiltAng = Math.sin(phase) * (p.tilt ?? 0);
        armR    = Math.sin(phase) * (p.arm ?? 0);
        armL    = -armR;
        legR    = Math.sin(phase) * (p.leg ?? 0);
        legL    = -legR;
        headAng = Math.sin(phase * .5) * (p.head ?? 0);
      }

      // Bob: bloque activo tiene prioridad sobre configuración del personaje.
      const bobAmt = _resolveBob(char, activeBlk, p.bob ?? 0);
      bobOffset = -((1 - Math.cos(phase)) / 2) * bobAmt;

      const hasParts = p.uarm_r != null;
      const sin1 = Math.sin(phase);
      const sin2 = Math.sin(phase + Math.PI);

      angles = {
        torso:   tiltAng,
        head:    headAng,
        arm_r:   armR,  arm_l:   armL,
        leg_r:   legR,  leg_l:   legL,
        uarm_r:  hasParts ? (p.uarm_r  * sin1) : armR,
        farm_r:  hasParts ? (p.farm_r  * Math.abs(sin1)) : armR * 0.6,
        uarm_l:  hasParts ? (p.uarm_l  * sin2) : armL,
        farm_l:  hasParts ? (p.farm_l  * Math.abs(sin2)) : armL * 0.6,
        thigh_r: hasParts ? (p.thigh_r * sin1) : legR,
        shin_r:  hasParts ? (p.shin_r  * Math.abs(sin1)) : Math.max(0, -legR * 0.5),
        thigh_l: hasParts ? (p.thigh_l * sin2) : legL,
        shin_l:  hasParts ? (p.shin_l  * Math.abs(sin2)) : Math.max(0, -legL * 0.5),
      };
    }

    let baseScale = char.scale || 1;
    if (ci >= 0) {
      const chTrack2 = tlTracks[ci];
      if (chTrack2) {
        const activeBlk2 = chTrack2.blocks.find(b => playhead >= b.start && playhead < b.start + b.dur);
        if (activeBlk2 && (activeBlk2.scaleStart != null || activeBlk2.scaleEnd != null)) {
          const prog2    = Math.min((playhead - activeBlk2.start) / activeBlk2.dur, 1);
          const startSc  = activeBlk2.scaleStart != null ? activeBlk2.scaleStart : baseScale;
          const endSc    = activeBlk2.scaleEnd   != null ? activeBlk2.scaleEnd   : startSc;
          baseScale = startSc + (endSc - startSc) * prog2;
        }
      }
    }
    const layerOrder = char.layerOrder || Object.keys(char.parts || {});

    let charAlpha = (char.opacity != null ? char.opacity : 1.0);
    if (ci >= 0) {
      const chTrack = tlTracks[ci];
      if (chTrack) {
        const activeBlk = chTrack.blocks.find(b => playhead >= b.start && playhead < b.start + b.dur);
        if (activeBlk && (activeBlk.opacityStart != null || activeBlk.opacityEnd != null)) {
          const prog    = Math.min((playhead - activeBlk.start) / activeBlk.dur, 1);
          const startOp = activeBlk.opacityStart != null ? activeBlk.opacityStart : charAlpha;
          const endOp   = activeBlk.opacityEnd   != null ? activeBlk.opacityEnd   : startOp;
          charAlpha = startOp + (endOp - startOp) * prog;
        }
      }
    }

    ctx.save();
    try {
      ctx.globalAlpha = Math.max(0, Math.min(1, charAlpha));

      if (char.flip) {
        ctx.translate(char.x * 2, 0);
        ctx.scale(-1, 1);
      }

      const cx = char.x;
      const cy = char.y + bobOffset * baseScale;

      const ts = torso;
      const tsc = ts.scale || 1.0;
      const baseH = 80;
      const tScale = (baseH / ts.h) * tsc * baseScale;
      const tdw = ts.w * tScale;
      const tdh = ts.h * tScale;
      const tox = cx - tdw / 2;
      const toy = cy - tdh * 0.52; // FIX #2: alineado con rig (era 0.6)
      const tpivX = ts.pivot ? tox + ts.pivot.x * tScale : cx;
      const tpivY = ts.pivot ? toy + ts.pivot.y * tScale : cy;

      if (_qualityMode !== 'low') {
        ctx.beginPath();
        ctx.ellipse(cx, char.y + 2, tdw * 0.45, tdw * 0.08, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        ctx.fill();
      }

      // Mapa local de jerarquía, sin usar PARTS
      const parentMap = {
        torso: null,
        head: 'torso',
        uarm_r: 'torso',
        farm_r: 'uarm_r',
        uarm_l: 'torso',
        farm_l: 'uarm_l',
        thigh_r: 'torso',
        shin_r: 'thigh_r',
        thigh_l: 'torso',
        shin_l: 'thigh_l',
      };

      // FIX: usar el layerOrder del personaje (definido en el rig),
      // con fallback al orden hardcodeado solo si no está disponible.
      const defaultOrder = ['torso','head','uarm_r','farm_r','uarm_l','farm_l','thigh_r','shin_r','thigh_l','shin_l'];
      const drawOrder = (layerOrder && layerOrder.length)
        ? layerOrder.filter(pid => !!getPartImg(char.parts[pid]))  // respeta variante activa
        : defaultOrder;
      const joints = {};

      function getJoint(pid) {
        if (joints[pid]) return joints[pid];
        const sp = char.parts[pid];
        if (!sp || !getPartImg(sp)) return null;

        const sc = sp.scale || 1.0;
        // Usar dimensiones de la variante activa si corresponde
        const activeV   = (sp.activeVariant ?? 0) > 0 ? sp.variants?.[(sp.activeVariant)-1] : null;
        const partW     = activeV?.w ?? sp.w;
        const partH     = activeV?.h ?? sp.h;
        const pw  = partW * tScale * sc / tsc;
        const ph  = partH * tScale * sc / tsc;
        const ppx = sp.pivot ? sp.pivot.x * tScale * sc / tsc : pw / 2;
        const ppy = sp.pivot ? sp.pivot.y * tScale * sc / tsc : ph / 2;

        if (pid === 'torso') {
          const worldAngle = angles.torso || 0;
          const rad = worldAngle * Math.PI / 180;
          // torso usa su propia escala (tScale ya incluye tsc), sin dividir
          const tpw  = ts.w * tScale;
          const tph  = ts.h * tScale;
          const tppx = ts.pivot ? ts.pivot.x * tScale : tpw / 2;
          const tppy = ts.pivot ? ts.pivot.y * tScale : tph / 2;
          return (joints[pid] = {
            ax: tpivX, ay: tpivY,
            worldAngle, rad,
            pw: tpw, ph: tph, ppx: tppx, ppy: tppy,
            ox: tpivX - tppx, oy: tpivY - tppy,
            parent: null,
          });
        }

        const parentId = parentMap[pid];
        const parent = getJoint(parentId);
        if (!parent) return null;

        // FIX #4: attachX usa tScale/tsc igual que el rig
        // rawAx = tox + sp.attach.x * tScale / tsc (para hijos del torso)
        // Para hijos de otros padres el attach se expresa en coords del padre,
        // por eso usamos el mismo factor sc/tsc de la parte hija
        const attach = sp.attach || { x: 0, y: 0 };
        const attachX = attach.x * tScale / tsc;
        const attachY = attach.y * tScale / tsc;

        const localDX = attachX - parent.ppx;
        const localDY = attachY - parent.ppy;

        const pr = parent.rad;
        const ax = parent.ax + localDX * Math.cos(pr) - localDY * Math.sin(pr);
        const ay = parent.ay + localDX * Math.sin(pr) + localDY * Math.cos(pr);

        const worldAngle = (parent.worldAngle || 0) + (angles[pid] || 0);
        const rad = worldAngle * Math.PI / 180;

        return (joints[pid] = {
          ax, ay, worldAngle, rad,
          pw, ph, ppx, ppy,
          ox: ax - ppx, oy: ay - ppy,
          parent: parentId,
        });
      }

      function drawJoint(pid) {
        const sp = char.parts[pid];
        const j  = getJoint(pid);
        if (!sp || !j) return;

        let imgToDraw;
        if (pid === 'head') {
          imgToDraw = getHeadFrameImage(char, t) || getPartImg(sp);
        } else {
          imgToDraw = getPartImg(sp);
        }
        if (!imgToDraw) return;

        // FFD: isEnabledForPart combina el toggle global con el por parte
        if (typeof FFDRenderer !== 'undefined' && FFDRenderer.isEnabledForPart(pid)) {
          const alpha = ctx.globalAlpha;
          if (alpha < 1) {
            // Opacidad < 1: dibujar FFD en offscreen canvas y componer con globalAlpha
            // (ctx.clip + globalAlpha no funciona correctamente en todos los browsers)
            const off = new OffscreenCanvas(ctx.canvas.width, ctx.canvas.height);
            const offCtx = off.getContext('2d');
            FFDRenderer.drawPart(offCtx, pid, j, imgToDraw, sp, joints);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.drawImage(off, 0, 0);
            ctx.restore();
          } else {
            FFDRenderer.drawPart(ctx, pid, j, imgToDraw, sp, joints);
          }
          return;
        }

        // Dibujamos a tamaño NATURAL y escala por transform — nunca via drawImage(w,h).
        // Así imageSmoothingQuality='high' opera sobre los píxeles originales,
        // no sobre una versión pre-reducida perdiendo detalle antes de rotar.
        const natW = imgToDraw.naturalWidth  || imgToDraw.width  || j.pw;
        const natH = imgToDraw.naturalHeight || imgToDraw.height || j.ph;
        const scX = j.pw / natW;
        const scY = j.ph / natH;
        // pivot en espacio de imagen natural (origen de la rotación)
        const pivNatX = j.ppx / scX;
        const pivNatY = j.ppy / scY;
        ctx.save();
        // Forzar calidad en cada save() — algunos browsers resetean al restaurar el estado
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.translate(j.ax, j.ay);
        ctx.rotate(j.rad);
        ctx.scale(scX, scY);
        ctx.drawImage(imgToDraw, -pivNatX, -pivNatY, natW, natH);
        ctx.restore();
      }

      drawOrder.forEach(pid => drawJoint(pid));

      // Boca ellipse legacy — solo si no hay headAnim sprites Y hay pos marcada
      if (char.mouth?.pos && char.parts['head']?.img && !getHeadFrameImage(char, t)) {
        const hj = getJoint('head');
        if (hj) {
          const sh = char.parts['head'];
          const sX = hj.pw / sh.w;
          const sY = hj.ph / sh.h;
          const mW = (char.mouth.w || 18) * sX;
          const mH = (char.mouth.h || 10) * sY;
          const isTalking = char.mouthTalking;
          let rX = mW / 2, rY = 1.5;
          if (isTalking) {
            const mPhase  = t * (char.mouth.speed || 8) * 2 * Math.PI;
            const openR   = Math.abs(Math.sin(mPhase))*0.7 + Math.abs(Math.sin(mPhase*1.3+0.7))*0.3;
            const axisOsc = Math.sin(t * (char.mouth.speed || 8) * 2 * Math.PI * 0.37 + 1.1);
            const baseH2  = Math.max(1.5, mH * openR);
            if (axisOsc >= 0) { rX = mW/2; rY = baseH2; }
            else { rX = (mW/2)*(1-Math.abs(axisOsc)*0.25); rY = baseH2*(1+Math.abs(axisOsc)*0.2); }
          }
          const mLocalX = char.mouth.pos.x * sX - hj.ppx;
          const mLocalY = char.mouth.pos.y * sY - hj.ppy;
          const mRX = hj.ax + mLocalX*Math.cos(hj.rad) - mLocalY*Math.sin(hj.rad);
          const mRY = hj.ay + mLocalX*Math.sin(hj.rad) + mLocalY*Math.cos(hj.rad);
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(mRX, mRY, Math.max(1.5,rX), Math.max(1.5,rY), hj.rad, 0, Math.PI*2);
          ctx.fillStyle = 'rgba(14,6,6,0.95)'; ctx.fill();
          ctx.restore();
        }
      }

      if (selected && !_isRendering) {
        ctx.save();
        ctx.strokeStyle = char.color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(char.x - tdw * 0.6, char.y - tdh * 0.8, tdw * 1.2, tdh * 1.0);
        ctx.setLineDash([]);
        ctx.fillStyle = char.color;
        ctx.font = '9px JetBrains Mono';
        ctx.textAlign = 'center';
        ctx.fillText(char.name, char.x, char.y - tdh * 0.82);
        ctx.restore();
      }
    } finally {
      ctx.restore();
    }
  } catch (err) {
    // error silencioso — evita romper el loop de render
  }
}

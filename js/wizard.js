// ═══════════════════════════════════════════════════════════
// WIZARD — GUIDED ANIMATION SETUP
// Flujo real: cada paso requiere una acción física antes de avanzar.
//
//  Paso 0 → idle
//  Paso 1 → usuario hizo click en personaje → dialog "¿Comenzar animación?"
//            Al confirmar: desaparece dialog, aparece BANNER instrucción
//            y se queda esperando que el usuario presione el botón físico POSICIONAR.
//  Paso 2 → usuario presionó POSICIONAR → captura coordenadas reales del personaje
//            → dialog confirma posición capturada con coords reales → OK → paso 3
//  Paso 3 → dialog modal con select animación + input duración → OK → paso 4
//  Paso 4 → BANNER "hacé clic en el canvas para marcar el destino"
//            El CLIC EN EL CANVAS es lo que completa el paso → dialog confirmación final
// ═══════════════════════════════════════════════════════════

// ── Utilidad: crear dialog modal ──
function showWizardDialog(title, message, buttons, customHTML) {
  document.getElementById('wizard-dialog')?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'wizard-dialog';
  overlay.style.cssText = `
    position:fixed;inset:0;z-index:9000;
    display:flex;align-items:center;justify-content:center;
    background:rgba(0,0,0,.7);`;

  const box = document.createElement('div');
  box.style.cssText = `
    background:var(--panel);border:1px solid var(--acc3);border-radius:2px;
    padding:20px 24px;min-width:340px;max-width:460px;
    box-shadow:0 12px 40px rgba(0,0,0,.8);font-family:'JetBrains Mono',monospace;`;

  const ttl = document.createElement('div');
  ttl.style.cssText = 'font-size:.65rem;color:var(--acc3);letter-spacing:2px;margin-bottom:12px;border-bottom:1px solid var(--border2);padding-bottom:8px;';
  ttl.textContent = title;
  box.appendChild(ttl);

  if (customHTML) {
    const wrap = document.createElement('div');
    wrap.innerHTML = customHTML;
    box.appendChild(wrap);
  } else {
    const msg = document.createElement('div');
    msg.style.cssText = 'font-size:.57rem;color:var(--text);line-height:1.8;white-space:pre-line;margin-bottom:16px;';
    msg.textContent = message;
    box.appendChild(msg);
  }

  const btns = document.createElement('div');
  btns.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:16px;';
  buttons.forEach(b => {
    const btn = document.createElement('button');
    btn.className = 'tb-btn' + (b.accent ? ' accent' : '') + (b.danger ? ' danger' : '');
    btn.style.cssText = 'font-size:.57rem;padding:6px 16px;';
    btn.textContent = b.label;
    btn.onclick = () => { overlay.remove(); if (b.action) b.action(); };
    btns.appendChild(btn);
  });
  box.appendChild(btns);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  return overlay;
}

// ── Banner no-bloqueante de instrucción activa ──
function wizardShowBanner(text) {
  const banner = document.getElementById('wizard-banner');
  document.getElementById('wizard-banner-text').textContent = text;
  banner.style.display = 'flex';
  updateWizardButtonState();
}
function wizardHideBanner() {
  document.getElementById('wizard-banner').style.display = 'none';
  updateWizardButtonState();
}

// ── Cancel en cualquier paso ──
function wizardCancel() {
  wizardHideBanner();
  document.getElementById('wizard-dialog')?.remove();
  // Si se creó un bloque provisional en paso 4, removerlo
  if (wizardStep === 4 && wizardCharIdx >= 0) {
    const track = tlTracks[wizardCharIdx];
    if (track && track.blocks.length > 0) {
      const last = track.blocks[track.blocks.length - 1];
      if (last.destX == null) track.blocks.pop();
    }
    drawTracks();
  }
  wizardStep = 0;
  wizardCharIdx = -1;
  wizardStartPos = null;
  selectedBlock = null;
  setCanvasMode('position');
  toast('Configuración de animación cancelada');
}

// ── Preguntar si agregar animación en cadena (personaje ya tiene bloques) ──
function wizardAskChain(ci) {
  const ch = characters[ci];
  const track = tlTracks[ci];
  const blockCount = track ? track.blocks.length : 0;

  // Calcular el tiempo en que termina el último bloque
  let chainStart = 0;
  if (track) track.blocks.forEach(b => { chainStart = Math.max(chainStart, b.start + b.dur); });

  showWizardDialog(
    '🔗 ANIMACIÓN EN CADENA',
    `"${ch.name}" ya tiene ${blockCount} animación(es) en el timeline.\n\n¿Qué querés hacer?`,
    [
      { label: 'Cancelar', danger: true, action: () => { wizardStep = 0; wizardCharIdx = -1; } },
      { label: '✏ Nueva secuencia', action: () => {
        // Inicia el wizard desde cero (reposiciona y crea una nueva secuencia)
        wizardStep1(ci);
      }},
      { label: `⛓ Agregar en cadena (desde ${chainStart.toFixed(1)}s)`, accent: true, action: () => {
        // Saltear los pasos de posicionamiento: ir directo a elegir animación+duración
        wizardStep = 3;
        wizardStep3();
      }}
    ]
  );
}

// ── PASO 1: Usuario hizo clic en personaje (sin arrastrar) ──
function wizardStep1(ci) {
  wizardStep = 1;
  wizardCharIdx = ci;
  // Snapshot position at step 1 so each character's start is captured independently
  // This prevents the bug where all characters share the same startX/startY
  wizardStartPos = { x: characters[ci].x, y: characters[ci].y };
  showWizardDialog(
    '🎬 PASO 1 / 4 — Comenzar animación',
    `Personaje seleccionado: "${characters[ci].name}"\n\nPresioná "Comenzar" para configurar una animación.\nPodrás posicionar al personaje en su punto de partida en el siguiente paso.`,
    [
      { label: 'Cancelar', danger: true, action: () => { wizardStep = 0; wizardCharIdx = -1; } },
      { label: 'Comenzar →', accent: true, action: () => {
        // Avanzar al paso 2: mostrar banner y esperar que el usuario presione POSICIONAR
        wizardStep = 2;
        wizardShowBanner(`PASO 2/4 — Mové al personaje "${characters[wizardCharIdx].name}" a su posición de INICIO y luego presioná el botón POSICIONAR ↓`);
      }}
    ]
  );
}

// ── PASO 2: El usuario presiona el botón físico POSICIONAR ──
// (interceptado en onPosicionar())
function wizardCompleteStep2() {
  const ch = characters[wizardCharIdx];
  // Guardar la posición exacta en este instante — independiente de otros personajes
  wizardStartPos = { x: ch.x, y: ch.y };
  wizardHideBanner();
  const cx = Math.round(ch.x), cy = Math.round(ch.y);
  showWizardDialog(
    '✅ PASO 2 / 4 — Posición de inicio registrada',
    `Posición capturada:\nX: ${cx}   Y: ${cy}\n\nEsta será la posición de partida del personaje.\nPresioná OK para elegir la animación y duración.`,
    [
      { label: 'Cancelar', danger: true, action: wizardCancel },
      { label: 'OK →', accent: true, action: () => wizardStep3() }
    ]
  );
}

// ── PASO 3: Elegir animación y duración ──
function wizardStep3() {
  wizardStep = 3;
  const ch = characters[wizardCharIdx];
  let animOptions = BUILTIN_PRESETS.map(p =>
    `<option value="${p}">${BUILTIN_LABELS[p]}</option>`
  ).join('');
  if (ch?.animations) ch.animations.forEach(a => {
    animOptions += `<option value="${a.name}">🎞 ${a.name}</option>`;
  });

  const html = `
    <div style="font-size:.54rem;color:var(--muted);margin-bottom:14px;line-height:1.7;">
      Elegí la animación que ejecutará el personaje durante el movimiento,<br>y la duración total en segundos.
    </div>
    <div style="margin-bottom:12px;">
      <div style="font-size:.48rem;color:var(--muted);letter-spacing:2px;margin-bottom:5px;">ANIMACIÓN</div>
      <select id="wiz-anim-sel" style="background:var(--card);border:1px solid var(--border2);color:var(--text);
        font-family:'JetBrains Mono',monospace;font-size:.57rem;padding:6px 8px;width:100%;border-radius:2px;">
        ${animOptions}
      </select>
    </div>
    <div>
      <div style="font-size:.48rem;color:var(--muted);letter-spacing:2px;margin-bottom:5px;">DURACIÓN (segundos)</div>
      <input id="wiz-dur-inp" type="number" value="3" min="0.5" max="120" step="0.5"
        style="background:var(--card);border:1px solid var(--border2);color:var(--text);
        font-family:'JetBrains Mono',monospace;font-size:.62rem;padding:6px 8px;width:100%;border-radius:2px;">
      <div style="font-size:.48rem;color:var(--muted);margin-top:4px;">El bloque se agrega al final del último bloque del personaje.</div>
    </div>`;

  const overlay = showWizardDialog('🎭 PASO 3 / 4 — Acción y Duración', null, [], html);

  // Agregar botones manualmente para acceder a los inputs
  const btns = document.createElement('div');
  btns.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:16px;';

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'tb-btn danger';
  cancelBtn.style.cssText = 'font-size:.57rem;padding:6px 16px;';
  cancelBtn.textContent = 'Cancelar';
  cancelBtn.onclick = () => { overlay.remove(); wizardCancel(); };

  const okBtn = document.createElement('button');
  okBtn.className = 'tb-btn accent';
  okBtn.style.cssText = 'font-size:.57rem;padding:6px 16px;';
  okBtn.textContent = 'OK — Marcar destino →';
  okBtn.onclick = () => {
    const animName = document.getElementById('wiz-anim-sel')?.value;
    const dur = parseFloat(document.getElementById('wiz-dur-inp')?.value) || 3;
    if (!animName) { toast('⚠ Seleccioná una animación'); return; }
    overlay.remove();
    wizardStep4(animName, dur);
  };

  btns.appendChild(cancelBtn);
  btns.appendChild(okBtn);
  overlay.querySelector('div:last-child').appendChild(btns);
}

// ── PASO 4: Crear bloque y esperar clic en canvas ──
function wizardStep4(animName, dur) {
  wizardStep = 4;

  const track = tlTracks[wizardCharIdx];
  if (!track) { wizardCancel(); return; }

  let startAt = 0;
  track.blocks.forEach(b => { startAt = Math.max(startAt, b.start + b.dur); });

  // Usar la posición capturada en el paso 2 (wizardStartPos) si existe;
  // de lo contrario, caer en la posición actual del personaje como fallback.
  const capturedX = wizardStartPos?.x ?? characters[wizardCharIdx].x;
  const capturedY = wizardStartPos?.y ?? characters[wizardCharIdx].y;

  const block = {
    id:      'bl_' + (++blockCounter),
    start:   startAt,
    dur:     dur,
    anim:    animName,
    destX:   null, destY: null,
    opacityStart: null,
    opacityEnd:   null,
    scaleStart:   null,
    scaleEnd:     null,
    flip:    null,
    talking: null,
    startX:  capturedX,
    startY:  capturedY,
    _startX: null, _startY: null,
    _startFlip: null,
    // NUEVAS PROPIEDADES DE ANIMACIÓN
    animMode:  'loop',
    animSpeed: 2.2,
    animReps:  1.0,
    // Bob por bloque: null = AUTO (usa valor del keyframe/preset del personaje)
    bobEnabled: null,
    bobHeight:  null,
    // FIX: congelar la escala del personaje en el momento de configurar la
    // trayectoria. El offset de animación (px/py de los keyframes) se calcula
    // en base a ESTA escala, no a ch.scale en tiempo de reproducción — así,
    // si el usuario cambia el tamaño del personaje DESPUÉS de armar el bloque,
    // la proporción entre la trayectoria (start→destino, fija en pantalla) y
    // el offset de animación se mantiene como cuando se configuró, en lugar
    // de des-escalarse y producir saltos exagerados o movimiento casi nulo.
    _offsetScale: characters[wizardCharIdx].scale || 1.0,
  };
  track.blocks.push(block);
  invalidateBlockCache();
  wakeIdleLoop();
  selectedBlock = { trackIdx: wizardCharIdx, blockIdx: track.blocks.length - 1 };
  // Heredar posición final del bloque anterior SOLO en flujo de encadenado
  // (wizardStartPos === null → el usuario eligió "Agregar en cadena", saltó el paso 2).
  // Si wizardStartPos tiene valor → posición capturada explícitamente en paso 2 → no tocar.
  if (!wizardStartPos) {
    const prevBlock = track.blocks[track.blocks.length - 2];
    if (prevBlock) {
      // Orden de prioridad para resolver la posición final del bloque anterior:
      //
      //   1. _liveEndX/Y — posición REAL capturada por el motor en el último frame
      //      del bloque anterior durante playback. Es la fuente de verdad absoluta.
      //
      //   2. destX/destY — destino explícito marcado en el canvas. Buena aproximación
      //      cuando el usuario aún no reprodujo la animación anterior.
      //
      //   3. startX/startY del bloque anterior — último recurso.
      if (prevBlock._liveEndX != null) {
        block.startX = prevBlock._liveEndX;
        block.startY = prevBlock._liveEndY;
      } else if (prevBlock.destX != null && prevBlock.destY != null) {
        block.startX = prevBlock.destX;
        block.startY = prevBlock.destY;
      } else if (prevBlock.startX != null) {
        block.startX = prevBlock.startX;
        block.startY = prevBlock.startY;
      }
    }
  }

  if (block.start + block.dur > tlDuration * 0.85) {
    tlDuration = (block.start + block.dur) * 1.3;
    tlZoom = document.getElementById('tl-tracks-wrap').clientWidth / tlDuration;
    updateTrackCanvas();
    document.getElementById('tl-duration-lbl').textContent = Math.ceil(tlDuration) + 's';
  }
  updateBlockProps();
  rebuildAnimSelectList();
  drawTracks();
  drawRuler();
  setCanvasMode('mark');

  // Mostrar banner — el CLIC en el canvas es lo que completa este paso
  wizardShowBanner(`PASO 4/4 — Hacé clic en el canvas para marcar el DESTINO del personaje "${characters[wizardCharIdx].name}" (animación: ${animName} · ${dur}s)`);
}

// ── Completar PASO 4: llamado desde onSceneMouseDown cuando wizardStep===4 ──
function wizardCompleteDest(mx, my) {
  const track = tlTracks[wizardCharIdx];
  const block  = track?.blocks[track.blocks.length - 1];
  if (!block) { wizardCancel(); return; }

  block.destX = mx; block.destY = my;
  block._startX = null; block._startY = null;
  document.getElementById('prop-dest-x').value = Math.round(mx);
  document.getElementById('prop-dest-y').value = Math.round(my);
  // Actualizar también el display de posición inicial
  const sxEl = document.getElementById('prop-startpos-x');
  const syEl = document.getElementById('prop-startpos-y');
  if (sxEl) sxEl.value = block.startX != null ? Math.round(block.startX) : '';
  if (syEl) syEl.value = block.startY != null ? Math.round(block.startY) : '';
  drawTracks();
  setCanvasMode('position');
  wizardHideBanner();
  wizardStep = 0;
  wizardStartPos = null;  // limpiar posición capturada en paso 2

  const savedCharIdx = wizardCharIdx;
  wizardCharIdx = -1;

  showWizardDialog(
    '✅ ¡Animación configurada!',
    `Resumen del movimiento:\n• Animación: ${block.anim}\n• Duración: ${block.dur}s\n• Inicio: (${Math.round(block.startX)}, ${Math.round(block.startY)})\n• Destino: (${Math.round(mx)}, ${Math.round(my)})\n\nEl bloque fue agregado a la timeline.`,
    [
      { label: 'OK', accent: false, action: null },
      { label: '⛓ Agregar otra en cadena', accent: true, action: () => {
        // Reactivar wizard para este personaje y saltar directo al paso 3
        wizardCharIdx = savedCharIdx;
        selectedChar  = savedCharIdx;
        wizardStep = 3;
        wizardStep3();
      }}
    ]
  );
}

// CHAR UTILS
// ═══════════════════════════════════════════════════════════
function toggleCharVisible(i) {
  characters[i].visible = !characters[i].visible;
  rebuildCharList();
  renderScene();
}

function flipChar(i) {
  characters[i].flip = !characters[i].flip;
  renderScene();
}

function toggleCharTalking(i) {
  if (!characters[i]?.mouth?.pos) return;
  characters[i].mouthTalking = !characters[i].mouthTalking;
  rebuildCharList();
  refreshRightPanel();
  wakeIdleLoop();   // ensure loop runs to animate mouth
  sceneDirty = true;
  renderScene();
}

function wakeIdleLoop() {
  if (!playing && !idleRAF) {
    idleLastTS = 0;
    idleRAF = requestAnimationFrame(idleLoop);
  }
}

function toggleCharBob() {
  if (selectedChar < 0 || !characters[selectedChar]) return;
  const ch = characters[selectedChar];
  ch.bobEnabled = !(ch.bobEnabled !== false);
  refreshRightPanel();
  sceneDirty = true;
  renderScene();
}

function onCharBobInput(val) {
  if (selectedChar < 0 || !characters[selectedChar]) return;
  characters[selectedChar].bobHeight = +val;
  const lbl = document.getElementById('char-bob-val');
  if (lbl) lbl.textContent = val + 'px';
  sceneDirty = true;
  renderScene();
}

// Cambia la variante activa de una parte del personaje seleccionado
function setCharPartVariant(partId, variantIdx) {
  if (selectedChar < 0 || !characters[selectedChar]) return;
  const sp = characters[selectedChar].parts[partId];
  if (!sp) return;
  sp.activeVariant = variantIdx;
  _syncVariantsPanel(characters[selectedChar]);
  sceneDirty = true;
  renderScene();
}

// Construye el panel de variantes para el personaje seleccionado
function _syncVariantsPanel(ch) {
  const section = document.getElementById('prop-char-variants-section');
  const list    = document.getElementById('prop-char-variants-list');
  if (!section || !list) return;

  // Solo mostrar si alguna parte tiene variantes cargadas
  const partsWithVariants = Object.entries(ch.parts || {}).filter(([pid, sp]) =>
    sp && pid !== 'head' && sp.variants?.some(v => v)
  );

  section.style.display = partsWithVariants.length ? '' : 'none';
  list.innerHTML = '';

  const PART_LABELS = {
    torso:'Torso', uarm_r:'Brazo R', farm_r:'Antebr R',
    uarm_l:'Brazo L', farm_l:'Antebr L',
    thigh_r:'Muslo R', shin_r:'Tibia R',
    thigh_l:'Muslo L', shin_l:'Tibia L',
  };
  const SLOT_LABELS = ['Base','Var.1','Var.2','Var.3'];

  partsWithVariants.forEach(([pid, sp]) => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-direction:column;gap:3px';

    const label = document.createElement('div');
    label.style.cssText = 'font-size:.46rem;color:var(--muted);letter-spacing:1px';
    label.textContent = PART_LABELS[pid] || pid.toUpperCase();
    row.appendChild(label);

    const btns = document.createElement('div');
    btns.style.cssText = 'display:flex;gap:3px;flex-wrap:wrap';

    const activeVar = sp.activeVariant ?? 0;

    // Slot 0 = base (siempre existe si hay img)
    if (sp.img) {
      const btn = _variantBtn(SLOT_LABELS[0], activeVar === 0, () => setCharPartVariant(pid, 0));
      btns.appendChild(btn);
    }
    // Slots 1-3 = variantes
    (sp.variants || []).forEach((v, i) => {
      if (!v?.img) return;
      const idx = i + 1;
      const btn = _variantBtn(SLOT_LABELS[idx], activeVar === idx, () => setCharPartVariant(pid, idx));
      btns.appendChild(btn);
    });

    row.appendChild(btns);
    list.appendChild(row);
  });
}

function _variantBtn(label, active, onClick) {
  const btn = document.createElement('button');
  btn.textContent = label;
  btn.style.cssText = `font-size:.44rem;padding:3px 8px;border-radius:2px;cursor:pointer;font-family:inherit;border:1px solid ${active?'var(--acc2)':'var(--border2)'};background:${active?'rgba(251,113,133,.12)':'var(--card)'};color:${active?'var(--acc2)':'var(--muted)'};transition:all .12s`;
  btn.onclick = onClick;
  return btn;
}




function setCharMood(mood) {
  if (selectedChar < 0 || !characters[selectedChar]) return;
  const ch = characters[selectedChar];
  ch.currentMood = mood;
  _syncCharTalkMoodPanel(ch);
  sceneDirty = true;
  renderScene();
}

function _syncCharTalkMoodPanel(ch) {
  const noChar   = document.getElementById('head-no-char');
  const controls = document.getElementById('head-controls');
  const noSprites= document.getElementById('head-no-sprites');

  if (!ch) {
    if (noChar)   noChar.style.display   = '';
    if (controls) controls.style.display = 'none';
    return;
  }
  if (noChar)   noChar.style.display   = 'none';
  if (controls) controls.style.display = '';

  const hasMoods = ch?.headAnim?.sprites &&
    Object.values(ch.headAnim.sprites).some(slots => slots.some(s => s));

  // Abrir el acordeón de cabeza automáticamente si el personaje tiene sprites
  if (hasMoods) {
    const headAccHeader = document.querySelector('#acc-head .acc-header');
    if (headAccHeader) {
      // Simular click si está cerrado (respeta la lógica de accToggle)
      const headAccBody = headAccHeader.nextElementSibling;
      if (headAccBody && headAccBody.style.display === 'none') {
        accToggle(headAccHeader);
      }
    }
  }

  if (noSprites) noSprites.style.display = hasMoods ? 'none' : '';


  // Mood buttons highlight
  const MOODS = ['normal','happy','sad','angry','crying'];
  MOODS.forEach(m => {
    const btn = document.getElementById('cmood-' + m);
    if (!btn) return;
    btn.disabled = !hasMoods;
    btn.style.opacity = hasMoods ? '1' : '0.35';
    const active = hasMoods && (ch.currentMood ?? 'normal') === m;
    btn.style.borderColor = active ? 'var(--acc2)' : 'var(--border2)';
    btn.style.color       = active ? 'var(--acc2)' : 'var(--muted)';
    btn.style.background  = active ? 'rgba(251,113,133,.12)' : 'var(--card)';
  });
}

function onCharMouthSpeedInput(val) {
  if (selectedChar < 0 || !characters[selectedChar]) return;
  const ch = characters[selectedChar];
  if (!ch.mouth) return;
  ch.mouth.speed = +val / 10;
  const lbl = document.getElementById('char-mouthspeed-val');
  if (lbl) lbl.textContent = ch.mouth.speed.toFixed(1) + '/s';
}

function removeChar(i) {
  if (!confirm(`¿Eliminar "${characters[i].name}" de la escena?`)) return;
  // Remove from layerStack first
  layerStack = layerStack.filter(e => !(e.type === 'char' && e.idx === i));
  layerStack.forEach(e => { if (e.type === 'char' && e.idx > i) e.idx--; });
  characters.splice(i, 1);
  tlTracks.splice(i, 1);
  selectedChar = Math.min(selectedChar, characters.length - 1);
  selectedBlock = null;
  selectedMedia = null;
  wizardStep = 0;
  rebuildCharList();
  refreshRightPanel();
  syncLayerStack();
  updateTrackCanvas();
  drawTracks();
  sceneDirty = true;
  renderScene();
}

// ── BOB POR BLOQUE ─────────────────────────────────────────────────────────
// El bob ya no es global al personaje; cada bloque del timeline tiene su propio
// estado: null = AUTO (usa el valor del keyframe/preset), true = forzado ON,
// false = forzado OFF.

function toggleBlockBob() {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  if (!bl) return;
  // Ciclo: null (AUTO) → true (ON) → false (OFF) → null (AUTO)
  if (bl.bobEnabled == null) {
    bl.bobEnabled = true;
  } else if (bl.bobEnabled === true) {
    bl.bobEnabled = false;
  } else {
    bl.bobEnabled = null;
  }
  _updateBlockBobUI(bl);
  sceneDirty = true;
  renderScene();
}

function onBlockBobInput(val) {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  if (!bl) return;
  bl.bobHeight = +val;
  const lbl = document.getElementById('block-bob-val');
  if (lbl) lbl.textContent = val + 'px';
  sceneDirty = true;
  renderScene();
}

// Actualiza visualmente los controles de bob del bloque seleccionado.
// Se llama desde toggleBlockBob() y desde refreshRightPanel().
function _updateBlockBobUI(bl) {
  const btn = document.getElementById('prop-block-bob-btn');
  const row = document.getElementById('prop-block-bob-row');
  const rng = document.getElementById('block-bob-range');
  const lbl = document.getElementById('block-bob-val');
  if (!btn) return;

  const state = bl?.bobEnabled;   // null=AUTO, true=ON, false=OFF
  const h     = bl?.bobHeight != null ? bl.bobHeight : 18;

  if (state === true) {
    btn.textContent    = 'ON';
    btn.style.background   = 'rgba(255,120,50,.1)';
    btn.style.color        = 'var(--acc)';
    btn.style.borderColor  = 'var(--acc)';
  } else if (state === false) {
    btn.textContent    = 'OFF';
    btn.style.background   = 'transparent';
    btn.style.color        = 'var(--muted)';
    btn.style.borderColor  = 'var(--border2)';
  } else {
    btn.textContent    = 'AUTO';
    btn.style.background   = 'transparent';
    btn.style.color        = 'rgba(232,230,224,.35)';
    btn.style.borderColor  = 'var(--border2)';
  }

  if (row) row.style.opacity = (state === true) ? '1' : '0.4';
  if (rng) rng.value = h;
  if (lbl) lbl.textContent = h + 'px';
}

function setSelectedCharScale(v) {
  onScaleSliderInput(Math.round(v * 100));
}


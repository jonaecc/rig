// RigFlow — char.js
// RigState · LayerSystem · HeadAnimSystem · MouthSystem

// ════════════════════════════════════════════════════════════════
// MODULE: RigState
// Estado mutable: imágenes, pivots, attachs, escala por parte
// ════════════════════════════════════════════════════════════════
const RigState = (() => {
  const _state = {};
  RigDefs.PARTS.forEach(p => {
    // variants[0..2] = 3 variantes extra (la base es img/src/w/h)
    // activeVariant: 0 = imagen base, 1-3 = variantes
    _state[p.id] = { img:null, src:null, w:0, h:0, pivot:null, attach:null, scale:1.0,
                     variants:[null,null,null], activeVariant:0,
                     flipH:false, flipV:false,
                     editOffsetX:0, editOffsetY:0, editRot:0 };
  });

  function get(id) { return _state[id]; }

  function setImage(partId, img, src) {
    const s = _state[partId];
    if (s.src && s.src !== src && typeof FFDRenderer !== 'undefined') {
      FFDRenderer.invalidateTexCache(s.src);
    }
    s.img   = img;
    s.src   = src;
    s.w     = img.naturalWidth;
    s.h     = img.naturalHeight;
    s.pivot  = null;
    s.attach = null;
    // No reseteamos variants al cambiar la imagen base
  }

  // Cargar una variante (slot 1-3)
  function setVariant(partId, slot, img, src) {
    const s = _state[partId];
    if (!s.variants) s.variants = [null, null, null];
    if (slot < 1 || slot > 3) return;
    // Invalidar WebGL cache de la variante anterior
    const prev = s.variants[slot - 1];
    if (prev?.src && prev.src !== src && typeof FFDRenderer !== 'undefined') {
      FFDRenderer.invalidateTexCache(prev.src);
    }
    s.variants[slot - 1] = img ? { img, src, w: img.naturalWidth, h: img.naturalHeight } : null;
  }

  function clearVariant(partId, slot) { setVariant(partId, slot, null, null); }

  function setActiveVariant(partId, v) {
    const s = _state[partId];
    s.activeVariant = Math.max(0, Math.min(3, v));
  }

  // Devuelve la imagen activa según activeVariant
  function getActiveImg(partId) {
    const s = _state[partId];
    if (!s) return null;
    if (!s.activeVariant || s.activeVariant === 0) return s.img;
    const v = s.variants?.[s.activeVariant - 1];
    return (v?.img) ?? s.img;  // fallback a base si variante no cargada
  }

  // Devuelve dimensiones de la imagen activa
  function getActiveSize(partId) {
    const s = _state[partId];
    if (!s) return { w:0, h:0 };
    if (!s.activeVariant || s.activeVariant === 0) return { w:s.w, h:s.h };
    const v = s.variants?.[s.activeVariant - 1];
    return v ? { w:v.w, h:v.h } : { w:s.w, h:s.h };
  }

  function setPivot(partId, x, y)  { _state[partId].pivot  = { x, y }; }
  function setAttach(partId, x, y) { _state[partId].attach = { x, y }; }
  function setScale(partId, s)     { _state[partId].scale  = s; }
  function setFlipH(partId, v)    { _state[partId].flipH  = !!v; }
  function setFlipV(partId, v)    { _state[partId].flipV  = !!v; }
  function setEditOffset(partId, dx, dy) { _state[partId].editOffsetX = dx; _state[partId].editOffsetY = dy; }
  function setEditRot(partId, r)  { _state[partId].editRot = r; }
  function clearEditTransform(partId) {
    const s = _state[partId];
    s.flipH = false; s.flipV = false;
    s.editOffsetX = 0; s.editOffsetY = 0; s.editRot = 0;
  }

  function reset() {
    RigDefs.PARTS.forEach(p => {
      _state[p.id] = { img:null, src:null, w:0, h:0, pivot:null, attach:null, scale:1.0,
                       variants:[null,null,null], activeVariant:0 };
    });
  }

  function isReady() {
    return RigDefs.PARTS.some(p => _state[p.id].img && _state[p.id].pivot);
  }

  return { get, setImage, setVariant, clearVariant, setActiveVariant,
           getActiveImg, getActiveSize, setPivot, setAttach, setScale, reset, isReady,
           setFlipH, setFlipV, setEditOffset, setEditRot, clearEditTransform };
})();


// ════════════════════════════════════════════════════════════════
// MODULE: LayerSystem
// Orden de capas — cómo se apilan las partes al renderizar
// ════════════════════════════════════════════════════════════════
const LayerSystem = (() => {
  let _order = ['thigh_r','shin_r','thigh_l','shin_l','uarm_r','farm_r','torso','uarm_l','farm_l','head'];

  function getOrder()  { return [..._order]; }
  function setOrder(o) { _order = o; }

  function move(id, dir) {
    const idx = _order.indexOf(id);
    const newIdx = idx + dir;
    if (newIdx < 0 || newIdx >= _order.length) return false;
    _order.splice(idx, 1);
    _order.splice(newIdx, 0, id);
    return true;
  }

  function drop(fromId, toId) {
    if (fromId === toId) return;
    const fi = _order.indexOf(fromId), ti = _order.indexOf(toId);
    _order.splice(fi, 1);
    _order.splice(ti, 0, fromId);
  }

  function buildUI() {
    const el = document.getElementById('layer-list');
    if (!el) return;
    el.innerHTML = '';
    _order.forEach((id, idx) => {
      const p = RigDefs.getPart(id);
      if (!p) return;
      const item = document.createElement('div');
      item.className = 'layer-item';
      item.draggable = true;
      item.dataset.id = id;
      item.innerHTML = `
        <span class="layer-num">${idx+1}</span>
        <span class="layer-dot" style="background:${p.color}"></span>
        <span class="layer-name">${p.label}</span>
        <span class="layer-btns">
          <button title="Subir" onclick="LayerSystem.move('${id}',-1);LayerSystem.buildUI();EditorRenderer.redraw();if(App.mode==='preview')AnimRenderer.drawFrozenFrame();">▲</button>
          <button title="Bajar" onclick="LayerSystem.move('${id}',+1);LayerSystem.buildUI();EditorRenderer.redraw();if(App.mode==='preview')AnimRenderer.drawFrozenFrame();">▼</button>
        </span>`;
      item.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', id); item.classList.add('dragging'); });
      item.addEventListener('dragend',   () => item.classList.remove('dragging'));
      item.addEventListener('dragover',  e => { e.preventDefault(); item.classList.add('drag-over'); });
      item.addEventListener('dragleave', () => item.classList.remove('drag-over'));
      item.addEventListener('drop', e => {
        e.preventDefault(); item.classList.remove('drag-over');
        const fromId = e.dataTransfer.getData('text/plain');
        LayerSystem.drop(fromId, id);
        buildUI(); EditorRenderer.redraw();
        if (App.mode === 'preview') AnimRenderer.drawFrozenFrame();
      });
      el.appendChild(item);
    });
  }

  return { getOrder, setOrder, move, drop, buildUI };
})();


// ════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════
// MODULE: HeadAnimSystem
// Maneja sprites de cabeza por estado de ánimo (5 moods × 4 sprites)
// Slot 0 = boca cerrada, slots 1-3 = posiciones de habla
// ════════════════════════════════════════════════════════════════
const HeadAnimSystem = (() => {
  const MOODS = ['normal','happy','sad','angry','crying'];
  const MOOD_LABELS = { normal:'😐 NORMAL', happy:'😄 FELIZ', sad:'😢 TRISTE', angry:'😡 ENOJADO', crying:'😭 LLORA' };
  const SLOT_LABELS = ['🤐 CERRADA','💬 HABLA 1','💬 HABLA 2','💬 HABLA 3'];

  // _sprites[mood][slot] = { img, src, w, h } | null
  const _sprites = {};
  MOODS.forEach(m => { _sprites[m] = [null, null, null, null]; });

  let _currentMood  = 'normal';
  let _talking      = false;
  let _speed        = 0.6;   // ciclos por segundo entre frames de habla
  let _previewRAF   = null;
  let _previewT     = 0;
  let _previewLast  = null;

  // ── Getters ──
  const getCurrentMood = () => _currentMood;
  const isTalking      = () => _talking;
  const getSpeed       = () => _speed;
  const getSprites     = () => _sprites;

  // ── Seleccionar mood en el editor ──
  function selectMood(mood) {
    if (!MOODS.includes(mood)) return;
    _currentMood = mood;
    buildSlotsUI();
    // Actualizar botones
    MOODS.forEach(m => {
      const btn = document.getElementById('hmood-' + m);
      if (btn) btn.classList.toggle('active', m === mood);
    });
    const lbl = document.getElementById('ha-mood-label');
    if (lbl) lbl.textContent = MOOD_LABELS[mood].replace(/./u,'').trim();
    updateActiveMoodDisplay();
  }

  // ── Activar mood en la animación (no solo en editor) ──
  function setActiveMood(mood) {
    if (!MOODS.includes(mood)) return;
    _currentMood = mood;
    updateActiveMoodDisplay();
    selectMood(mood);
  }

  function updateActiveMoodDisplay() {
    const el = document.getElementById('ha-active-mood-display');
    if (el) el.textContent = MOOD_LABELS[_currentMood] || _currentMood;
  }

  // ── Upload de imagen para un slot ──
  function uploadSlot(mood, slot) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = e => {
      const file = e.target.files[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        const src = ev.target.result;
        const img = new Image();
        img.onload = () => {
          _sprites[mood][slot] = { img, src, w: img.naturalWidth, h: img.naturalHeight };
          buildSlotsUI();
          startPreview();
          UI.toast(`✓ ${MOOD_LABELS[mood]} · ${SLOT_LABELS[slot]}`);
        };
        img.src = src;
      };
      reader.readAsDataURL(file);
    };
    inp.click();
  }

  function clearSlot(mood, slot, e) {
    e.stopPropagation();
    _sprites[mood][slot] = null;
    buildSlotsUI();
  }

  // ── Construir UI de slots para el mood activo ──
  function buildSlotsUI() {
    const container = document.getElementById('ha-slots');
    if (!container) return;
    const mood = _currentMood;
    container.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const sp = _sprites[mood][i];
      const slot = document.createElement('div');
      slot.className = 'ha-slot' + (sp ? ' loaded' : '');
      slot.title = SLOT_LABELS[i];
      slot.onclick = () => uploadSlot(mood, i);
      if (sp) {
        const img = document.createElement('img');
        img.src = sp.src;
        slot.appendChild(img);
        const del = document.createElement('button');
        del.className = 'ha-slot-del'; del.textContent = '✕';
        del.onclick = ev => clearSlot(mood, i, ev);
        slot.appendChild(del);
      } else {
        slot.innerHTML = `<span style="font-size:1.2rem;opacity:.4">＋</span>`;
      }
      const lbl = document.createElement('div');
      lbl.className = 'ha-slot-label';
      lbl.textContent = SLOT_LABELS[i];
      slot.appendChild(lbl);
      container.appendChild(slot);
    }
  }

  // ── Velocidad ──
  function setSpeed(v) { _speed = parseFloat(v); }

  // ── Toggle hablar ──
  function toggleTalking() {
    _talking = !_talking;
    const btn = document.getElementById('ha-talk-btn');
    if (btn) {
      btn.textContent       = _talking ? 'ON' : 'OFF';
      btn.style.background  = _talking ? '#ff6060'   : '#ff606033';
      btn.style.color       = _talking ? '#000'       : '#ff9999';
      btn.style.borderColor = _talking ? '#ff6060'    : '#ff606066';
    }
  }

  // ── Obtener imagen del frame actual dado el tiempo ──
  // Devuelve el Image a dibujar, o null si no hay sprites para el mood
  function getFrameImage(t) {
    const slots = _sprites[_currentMood];
    const hasAny = slots.some(s => s !== null);
    if (!hasAny) return null;

    if (!_talking) {
      // Boca cerrada — slot 0 si existe, sino null (usa img base)
      return slots[0]?.img ?? null;
    }

    // Talking: ciclar slots 0→1→2→3→0… a la velocidad configurada
    // Usamos el tiempo para determinar qué slot mostrar
    const totalSlots = 4;
    const frameIdx = Math.floor(t * _speed * totalSlots) % totalSlots;
    // Si el slot del ciclo está vacío, retroceder al 0
    return slots[frameIdx]?.img ?? slots[0]?.img ?? null;
  }

  // ── Preview loop en el panel HEAD ──
  function startPreview() {
    if (_previewRAF) return;
    _previewLast = null;
    _previewLoop();
  }

  function _previewLoop(ts) {
    if (App.mode !== 'head') { _previewRAF = null; return; }
    _previewRAF = requestAnimationFrame(_previewLoop);
    const dt = ts && _previewLast ? Math.min((ts - _previewLast) / 1000, 0.1) : 0;
    _previewLast = ts;
    _previewT += dt;
    _drawPreview();
  }

  function _drawPreview() {
    const cvs = document.getElementById('ha-preview-canvas');
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    ctx.clearRect(0, 0, 160, 160);

    const img = getFrameImage(_previewT);
    const fallback = _sprites[_currentMood][0]?.img ?? RigState.get('head').img;

    const src = img || fallback;
    if (!src) {
      ctx.fillStyle = 'rgba(255,255,255,.05)';
      ctx.fillRect(0, 0, 160, 160);
      ctx.fillStyle = 'var(--muted)';
      ctx.font = '11px Share Tech Mono';
      ctx.textAlign = 'center';
      ctx.fillText('Sin imagen', 80, 88);
      return;
    }

    // Fit con aspect ratio
    const aspect = src.naturalWidth / src.naturalHeight;
    let dw = 140, dh = 140;
    if (aspect > 1) { dh = dw / aspect; } else { dw = dh * aspect; }
    ctx.drawImage(src, (160 - dw) / 2, (160 - dh) / 2, dw, dh);
  }

  // ── Entrada/salida del modo HEAD ──
  function onEnter() {
    buildSlotsUI();
    updateActiveMoodDisplay();
    _previewLast = null;
    _previewT = 0;
    _previewRAF = null;
    _previewLoop();
  }

  function onLeave() {
    if (_previewRAF) { cancelAnimationFrame(_previewRAF); _previewRAF = null; }
  }

  // ── Serialización para .nrchar ──
  function serialize() {
    const out = { mood: _currentMood, speed: _speed, talking: _talking, sprites: {} };
    MOODS.forEach(m => {
      out.sprites[m] = _sprites[m].map(s => s ? { src: s.src, w: s.w, h: s.h } : null);
    });
    return out;
  }

  function loadFromData(d) {
    if (!d) return;
    _currentMood = d.mood ?? 'normal';
    _speed       = d.speed ?? 0.6;
    _talking     = d.talking ?? false;
    if (!d.sprites) return;
    const pending = [];
    MOODS.forEach(m => {
      if (!d.sprites[m]) return;
      d.sprites[m].forEach((s, i) => {
        if (!s?.src) { _sprites[m][i] = null; return; }
        pending.push(new Promise(res => {
          const img = new Image();
          img.onload = () => { _sprites[m][i] = { img, src: s.src, w: s.w, h: s.h }; res(); };
          img.onerror = () => { _sprites[m][i] = null; res(); };
          img.src = s.src;
        }));
      });
    });
    return Promise.all(pending);
  }

  function clear() {
    MOODS.forEach(m => { _sprites[m] = [null, null, null, null]; });
    _currentMood = 'normal'; _talking = false;
  }

  return {
    MOODS, MOOD_LABELS, SLOT_LABELS,
    getCurrentMood, isTalking, getSpeed, getSprites,
    selectMood, setActiveMood, uploadSlot, clearSlot,
    buildSlotsUI, setSpeed, toggleTalking,
    getFrameImage, onEnter, onLeave,
    serialize, loadFromData, clear,
  };
})();


// ════════════════════════════════════════════════════════════════
// MODULE: MouthSystem — stub de compatibilidad
// El sistema de boca fue reemplazado por HeadAnimSystem (sprites por mood).
// Este stub existe únicamente para no romper archivos .nrchar legacy que
// traigan un campo "mouth". No expone UI ni funcionalidad activa.
const MouthSystem = (() => {
  let _data = null;
  function get()            { return { enabled: false, pos: null }; }
  function isSetMode()      { return false; }
  function setFromData(d)   { _data = d; }   // ignorado — HeadAnimSystem lo maneja
  function clear()          { _data = null; }
  function updateAnimSection() {}
  function draw()           {}               // HeadAnimSystem dibuja en AnimRenderer
  function drawMarker()     {}
  return { get, isSetMode, setFromData, clear, updateAnimSection, draw, drawMarker };
})();



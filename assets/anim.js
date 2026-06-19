// RigFlow — anim.js
// KeyframeSystem · PresetPlayer · AnimController

// ════════════════════════════════════════════════════════════════
// MODULE: KeyframeSystem
// Store de keyframes, presets, interpolación
// ════════════════════════════════════════════════════════════════
const KeyframeSystem = (() => {
  const PRESET_KEYFRAMES = {
    walk: [
      { t:0.00,speed:2.2,bob:12,px:0,py:0,rot:0, thigh_r:-30,shin_r: 5,uarm_r: 25,farm_r:20,thigh_l: 20,shin_l:35,uarm_l:-20,farm_l:30,torso: 3,head:-2 },
      { t:0.25,speed:2.2,bob:12,px:0,py:0,rot:0, thigh_r:  0,shin_r: 0,uarm_r:  5,farm_r:25,thigh_l:  5,shin_l:15,uarm_l: -5,farm_l:20,torso:-2,head: 1 },
      { t:0.50,speed:2.2,bob:12,px:0,py:0,rot:0, thigh_r: 22,shin_r:32,uarm_r:-20,farm_r:28,thigh_l:-28,shin_l: 5,uarm_l: 24,farm_l:18,torso:-3,head: 2 },
      { t:0.75,speed:2.2,bob:12,px:0,py:0,rot:0, thigh_r:  5,shin_r:18,uarm_r: -5,farm_r:22,thigh_l:  0,shin_l: 0,uarm_l:  5,farm_l:24,torso: 2,head:-1 },
    ],
    idle: [
      { t:0.00,speed:0.7,bob:3,px:0,py:0,rot:0, thigh_r: 5,shin_r:5,uarm_r:-8, farm_r:15,thigh_l:-5,shin_l:5,uarm_l: 8,farm_l:15,torso:0,head:0 },
      { t:0.50,speed:0.7,bob:3,px:0,py:0,rot:0, thigh_r: 3,shin_r:8,uarm_r:-5, farm_r:18,thigh_l:-3,shin_l:8,uarm_l: 5,farm_l:18,torso:1,head:2 },
    ],
    run: [
      { t:0.00,speed:5.0,bob:22,px:0,py:0,rot:0, thigh_r:-45,shin_r:10,uarm_r: 55,farm_r:50,thigh_l: 35,shin_l:65,uarm_l:-45,farm_l:55,torso: 8,head:-4 },
      { t:0.25,speed:5.0,bob:22,px:0,py:0,rot:0, thigh_r: 10,shin_r: 5,uarm_r: 15,farm_r:60,thigh_l: 10,shin_l:25,uarm_l:-15,farm_l:55,torso:-5,head: 3 },
      { t:0.50,speed:5.0,bob:22,px:0,py:0,rot:0, thigh_r: 38,shin_r:62,uarm_r:-45,farm_r:52,thigh_l:-42,shin_l:10,uarm_l: 52,farm_l:48,torso:-8,head: 4 },
      { t:0.75,speed:5.0,bob:22,px:0,py:0,rot:0, thigh_r: 10,shin_r:28,uarm_r:-15,farm_r:55,thigh_l: 10,shin_l: 5,uarm_l: 15,farm_l:58,torso: 5,head:-3 },
    ],
    fight: [
      { t:0.00,speed:3.0,bob:8,px:0,py:0,rot:0, thigh_r: 15,shin_r:20,uarm_r:-30,farm_r:80,thigh_l:-10,shin_l:20,uarm_l: 50,farm_l:70,torso:-8,head:0 },
      { t:0.50,speed:3.0,bob:8,px:0,py:0,rot:0, thigh_r: 10,shin_r:25,uarm_r: 65,farm_r:75,thigh_l:-15,shin_l:22,uarm_l:-25,farm_l:75,torso: 8,head:0 },
    ],
    jump: [
      { t:0.00,speed:1.2,bob:0,px:0,py: 20,rot:0, thigh_r: 20,shin_r:45,uarm_r:-35,farm_r:20,thigh_l: 20,shin_l:45,uarm_l: 35,farm_l:20,torso:0,head: 0 },
      { t:0.35,speed:1.2,bob:0,px:0,py:-35,rot:0, thigh_r:-20,shin_r: 5,uarm_r: 45,farm_r:10,thigh_l:-20,shin_l: 5,uarm_l:-45,farm_l:10,torso:0,head: 5 },
      { t:0.65,speed:1.2,bob:0,px:0,py:-35,rot:0, thigh_r:-15,shin_r:10,uarm_r: 40,farm_r:15,thigh_l:-15,shin_l:10,uarm_l:-40,farm_l:15,torso:0,head: 5 },
      { t:1.00,speed:1.2,bob:0,px:0,py: 20,rot:0, thigh_r: 18,shin_r:40,uarm_r:-30,farm_r:18,thigh_l: 18,shin_l:40,uarm_l: 30,farm_l:18,torso:0,head:-3 },
    ],
    dance: [
      { t:0.00,speed:2.8,bob:18,px:0,py:0,rot:  0, thigh_r: 25,shin_r:15,uarm_r:-35,farm_r:35,thigh_l:-10,shin_l:10,uarm_l: 50,farm_l:40,torso:-12,head: 8 },
      { t:0.25,speed:2.8,bob:18,px:0,py:0,rot:  5, thigh_r:  5,shin_r:20,uarm_r: 55,farm_r:45,thigh_l: 15,shin_l:25,uarm_l:-10,farm_l:35,torso: 10,head:-6 },
      { t:0.50,speed:2.8,bob:18,px:0,py:0,rot:  0, thigh_r:-10,shin_r:10,uarm_r: 50,farm_r:38,thigh_l: 28,shin_l:12,uarm_l:-38,farm_l:32,torso: 12,head:-8 },
      { t:0.75,speed:2.8,bob:18,px:0,py:0,rot: -5, thigh_r: 15,shin_r:22,uarm_r:-10,farm_r:40,thigh_l:  5,shin_l:18,uarm_l: 55,farm_l:42,torso:-10,head: 6 },
    ],
  };

  // keyframeStore es { presetName → [ {t, angles...} ] }
  // Solo contiene animaciones custom del usuario — los presets se leen
  // directamente de PRESET_KEYFRAMES sin copiarse aquí
  const _store = {};

  let _current = 'walk';
  let _selected = null; // { preset, index }

  // -- Per-part bar config for KF UI
  const KF_PARTS = [
    { key:'arm',  label:'ARM',  color:'#44ffaa', max:80  },
    { key:'leg',  label:'LEG',  color:'#ffaa44', max:80  },
    { key:'tilt', label:'TILT', color:'#5599ff', max:20  },
    { key:'head', label:'HEAD', color:'#ff6060', max:20  },
    { key:'bob',  label:'BOB',  color:'#ff55cc', max:150 },
    { key:'speed',label:'SPD',  color:'#aa55ff', max:8   },
  ];

  function getCurrent()      { return _current; }
  function getStore()        { return _store; }
  function getKeyframes()    { return _store[_current] || []; }
  function setKeyframes(kfs) { _store[_current] = kfs; }

  // ── Catmull-Rom spline helper ────────────────────────────────────────────────
  // Interpola entre p1 y p2 usando las tangentes calculadas desde los vecinos
  // p0 (antes de p1) y p3 (despues de p2).
  // h es el parametro local en [0,1] dentro del segmento [p1, p2].
  // dt01/dt12/dt23: duraciones de los segmentos vecinos (para tangentes no uniformes).
  // El resultado tiene continuidad C1: velocidad continua al atravesar cada keyframe.
  function _catmullRomVal(p0, p1, p2, p3, h, dt01, dt12, dt23) {
    // Tangentes de Catmull-Rom con parametrizacion no uniforme (chord-length):
    // m1 = 0.5 * ((p2-p0) / (dt01+dt12))  * 2   => simplificado como (p2-p0)/(dt01+dt12)
    // m2 = 0.5 * ((p3-p1) / (dt12+dt23))  * 2
    // Escalar al intervalo dt12 para que la velocidad sea en unidades correctas
    const m1 = dt12 * (p2 - p0) / Math.max(dt01 + dt12, 0.0001);
    const m2 = dt12 * (p3 - p1) / Math.max(dt12 + dt23, 0.0001);
    // Polinomio de Hermite cubico en h
    const h2 = h * h, h3 = h2 * h;
    return (2*h3 - 3*h2 + 1)*p1 + (h3 - 2*h2 + h)*m1 + (-2*h3 + 3*h2)*p2 + (h3 - h2)*m2;
  }

  // Campos que se interpolan con Catmull-Rom (posicion y angulos).
  // speed/bob/tilt se interpolan con smoothstep: no queremos que aceleren
  // bruscamente solo porque el keyframe siguiente tiene distinto valor.
  const _CR_FIELDS = ['uarm_r','uarm_l','farm_r','farm_l','thigh_r','thigh_l',
                      'shin_r','shin_l','torso','head','px','py','rot',
                      'arm','elbow','leg','knee'];
  const _SS_FIELDS = ['speed','bob','tilt'];

  // evalAt con interpolacion Catmull-Rom para angulos/posicion y
  // smoothstep para parametros de movimiento (speed, bob, tilt).
  // El resultado es C1-continuo: sin paradas bruscas al pasar por keyframes.
  //
  // MODO LOOP vs NO-LOOP:
  //   Si la animacion es un ciclo real (primer y ultimo KF son practicamente
  //   identicos en todos los campos CR, diferencia < 1 grado/px), se usan
  //   fantasmas con wrap para que el loop sea suave (walk, run, idle, etc.).
  //   Si los extremos son distintos (jump, un movimiento de A→B), se usan
  //   tangentes clamped en los bordes: la tangente del primer KF apunta solo
  //   hacia el segundo, y la del ultimo solo hacia el penultimo. Esto evita
  //   el "vaiven" al inicio y final de animaciones no ciclicas.
  function evalAt(t) {
    const kfs = getKeyframes();
    if (!kfs.length) return {};
    if (kfs.length === 1) return { ...kfs[0] };

    const sorted = [...kfs].sort((a, b) => a.t - b.t);
    const first  = sorted[0];
    const last   = sorted[sorted.length - 1];

    // Detectar si la animacion es un loop real comparando primer y ultimo KF.
    // Si la diferencia maxima en cualquier campo CR es < umbral → es loop.
    const LOOP_THRESHOLD = 1.5; // grados / px
    let maxDiff = 0;
    for (const key of _CR_FIELDS) {
      const va = first[key] ?? 0, vb = last[key] ?? 0;
      const d = Math.abs(va - vb);
      if (d > maxDiff) maxDiff = d;
    }
    const isLoop = maxDiff < LOOP_THRESHOLD;

    // Clamping: antes del primer kf o despues del ultimo
    if (t <= first.t) return { ...first };
    if (!isLoop && t >= last.t) return { ...last };

    // Indice del segmento: encontrar [i, i+1] que contiene t
    // En modo loop, el segmento de cierre [last.t, 1.0] usa i = length-1
    let segI = sorted.length - 1; // segmento de cierre por defecto (loop)
    for (let i = 0; i < sorted.length - 1; i++) {
      if (t >= sorted[i].t && t <= sorted[i + 1].t) { segI = i; break; }
    }

    // Keyframes del segmento activo y sus vecinos para tangentes
    const kA = sorted[segI];
    const kB = isLoop
      ? (segI + 1 < sorted.length ? sorted[segI + 1] : first)
      : sorted[Math.min(segI + 1, sorted.length - 1)];

    // Vecinos para calcular tangentes.
    // En modo loop: wrap alrededor. En modo no-loop: clamp al extremo.
    const kPrev = segI > 0
      ? sorted[segI - 1]
      : (isLoop ? last : kA); // clamp: tangente inicial = 0 en esa direccion

    const kNextIdx = segI + 2;
    const kNext = kNextIdx < sorted.length
      ? sorted[kNextIdx]
      : (isLoop
          ? (segI + 1 < sorted.length ? first : sorted[0])
          : kB); // clamp: tangente final = 0 en esa direccion

    // Duraciones de segmentos para tangentes no uniformes
    const tB   = isLoop
      ? (segI + 1 < sorted.length ? kB.t : 1.0)
      : kB.t;
    const tPrev = segI > 0
      ? kA.t - kPrev.t
      : (isLoop ? kA.t - (last.t - 1.0) : 0.0001);
    const dt01  = Math.max(tPrev, 0.0001);
    const dt12  = Math.max(tB - kA.t, 0.0001);
    const tNextT = kNextIdx < sorted.length
      ? kNext.t
      : (isLoop ? first.t + 1.0 : tB + dt12);
    const dt23  = Math.max(tNextT - tB, 0.0001);

    // Parametro local h en [0, 1] dentro del segmento
    const h = (t - kA.t) / dt12;

    // Smoothstep solo para los campos de control de movimiento
    const hss  = h * h * (3 - 2 * h);
    const lerpSS = (key, def = 0) => {
      const va = kA[key] ?? def, vb = kB[key] ?? def;
      return va + (vb - va) * hss;
    };

    // Catmull-Rom para angulos y posicion
    const lerpCR = (key, def = 0) => _catmullRomVal(
      kPrev[key] ?? def, kA[key] ?? def, kB[key] ?? def, kNext[key] ?? def,
      h, dt01, dt12, dt23
    );

    const defaults = {
      speed:2.2, bob:0, tilt:0, arm:0, elbow:20, leg:0, knee:25, head:0,
      uarm_r:0, uarm_l:0, farm_r:0, farm_l:0, thigh_r:0, thigh_l:0,
      shin_r:0, shin_l:0, torso:0, px:0, py:0, rot:0,
    };

    const out = {};
    _SS_FIELDS.forEach(k => { out[k] = lerpSS(k, defaults[k]); });
    _CR_FIELDS.forEach(k => { out[k] = lerpCR(k, defaults[k]); });
    return out;
  }

  function setPreset(name) {
    _current = name;
    const kfs = _store[name] ?? PRESET_KEYFRAMES[name] ?? [];
    const firstKF = Array.isArray(kfs) ? kfs[0] : kfs;
    const p = firstKF ?? { bob:12, speed:2.2, tilt:3, arm:20, elbow:20, leg:22, knee:25, head:5 };
    AnimController.setParamsFromKF(p);
    _selected = null;
    document.querySelectorAll('.anim-preset-btn').forEach(b => b.classList.remove('active'));
    const btn = document.getElementById('preset-'+name);
    if (btn) btn.classList.add('active');
    buildPresetTabs();
    buildKFList();
  }

  function addKeyframe() {
    const kfs = getKeyframes();
    const base = { ...AnimController.getParams() };
    const lastT = kfs.length ? Math.max(...kfs.map(k => Number(k.t)||0)) : 0;
    const newKF = { t: parseFloat(Math.min(lastT+0.25,1.0).toFixed(2)), ...base };
    kfs.push(newKF);
    setKeyframes(kfs);
    _selected = { preset: _current, index: kfs.length-1 };
    buildKFList();
    UI.toast(`✓ Nuevo frame (t=${newKF.t})`);
  }

  function deleteKF(e, idx) {
    if (e) e.stopPropagation();
    const kfs = getKeyframes();
    if (kfs.length <= 1) { UI.toast('⚠ Debe quedar al menos 1 frame'); return; }
    kfs.splice(idx, 1);
    setKeyframes(kfs);
    if (_selected?.index === idx) _selected = null;
    else if (_selected?.index > idx) _selected.index -= 1;
    buildKFList();
  }

  function duplicateKF(e, idx) {
    if (e) e.stopPropagation();
    const kfs = getKeyframes();
    const copy = { ...kfs[idx], t: parseFloat(Math.min(Number(kfs[idx].t)+0.1,1.0).toFixed(2)) };
    kfs.splice(idx+1, 0, copy);
    setKeyframes(kfs);
    _selected = { preset: _current, index: idx+1 };
    buildKFList();
  }

  function saveKF(idx) {
    const card = document.querySelector(`.kf-card[data-idx="${idx}"]`);
    if (!card) return;
    const kfs = getKeyframes();
    const newVals = {};
    card.querySelectorAll('input[type=range][data-key]').forEach(inp => {
      const key = inp.dataset.key, val = parseFloat(inp.value);
      newVals[key] = key === 'speed' ? val : (key==='t' ? val : Math.round(val));
    });
    kfs[idx] = { ...kfs[idx], ...newVals };
    setKeyframes(kfs);
    _selected = { preset: _current, index: idx };
    buildKFList();
    UI.toast(`✓ Frame #${idx} guardado`);
  }

  function captureCurrentToKF(idx) {
    const kfs = getKeyframes();
    const prev = kfs[idx]?.t ?? 0;
    kfs[idx] = { t: prev, ...AnimController.getParams() };
    setKeyframes(kfs);
    _selected = { preset: _current, index: idx };
    buildKFList();
    UI.toast(`⊙ Frame #${idx} capturado`);
  }

  function sortKeyframes() {
    const kfs = getKeyframes();
    kfs.sort((a,b) => a.t - b.t);
    setKeyframes(kfs);
    _selected = null;
    buildKFList();
    UI.toast('↕ Keyframes ordenados');
  }

  function onKFSlider(input) {
    const idx = parseInt(input.dataset.idx), key = input.dataset.key, val = parseFloat(input.value);
    const valEl = document.getElementById(`kfv-${idx}-${key}`);
    if (valEl) valEl.textContent = key==='speed' ? val.toFixed(1) : (key==='t' ? val.toFixed(2) : Math.round(val));
    const card = document.querySelector(`.kf-card[data-idx="${idx}"]`);
    if (card && key !== 't') {
      const pt = KF_PARTS.find(p => p.key === key);
      if (pt) {
        const pct = Math.min(100, (val/pt.max)*100);
        const fills = card.querySelectorAll('.kf-part-fill');
        const i2 = KF_PARTS.indexOf(pt);
        if (fills[i2]) fills[i2].style.width = pct+'%';
      }
    }
    if (key === 't') { const tEl = card?.querySelector('.kf-card-t'); if (tEl) tEl.textContent = `t=${val.toFixed(2)}`; }
    const kfs = getKeyframes();
    if (idx >= 0 && idx < kfs.length) {
      const stored = key==='speed' ? val : (key==='t' ? val : Math.round(val));
      kfs[idx][key] = stored;
      setKeyframes(kfs);
      AnimController.getParams()[key] = stored;
    }
  }

  function toggleSelectKF(idx) {
    if (_selected?.preset===_current && _selected?.index===idx) _selected = null;
    else _selected = { preset: _current, index: idx };
    document.querySelectorAll('.kf-card').forEach((c, i) => {
      c.classList.toggle('kf-active', _selected && _selected.index === i);
    });
  }

  function buildPresetTabs() {
    const wrap = document.getElementById('kf-preset-tabs');
    if (!wrap) return;
    wrap.innerHTML = '';
    const allNames = [...Object.keys(PRESET_KEYFRAMES), ...Object.keys(_store).filter(n => !PRESET_KEYFRAMES[n])];
    // allNames: presets built-in primero, luego custom del usuario
    allNames.forEach(name => {
      const btn = document.createElement('button');
      btn.className = 'kf-preset-tab' + (name===_current ? ' active' : '');
      btn.textContent = name.toUpperCase();
      btn.onclick = () => setPreset(name);
      wrap.appendChild(btn);
    });
  }

  function buildImportedAnimList() {
    const chips = document.getElementById('imp-anim-chips');
    if (!chips) return;
    chips.innerHTML = '';
    // Solo mostrar animaciones custom — nunca los presets built-in
    const customNames = Object.keys(_store).filter(n => !PRESET_KEYFRAMES[n]);
    if (!customNames.length) {
      chips.innerHTML = '<span style="font-size:.52rem;color:var(--muted);padding:2px 4px">Sin animaciones importadas</span>';
      return;
    }
    customNames.forEach(name => {
      const chip = document.createElement('span');
      chip.className = 'imp-anim-chip';
      chip.textContent = name;
      chip.onclick = () => {
        // Marcar chip activo
        chips.querySelectorAll('.imp-anim-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        // Abrir editor de frames (NO llama setPreset para no contaminar _current)
        ImportedAnimEditor.open(name);
      };
      chips.appendChild(chip);
    });
  }

  function buildKFList() {
    CustomAnim.buildList();
    buildPresetTabs();
    buildImportedAnimList();
    const list = document.getElementById('kf-list');
    if (!list) return;
    const kfs = getKeyframes();
    list.innerHTML = '';
    if (!kfs.length) {
      list.innerHTML = '<div style="padding:12px 10px;font-size:.56rem;color:var(--muted)">Sin frames · usá ⊕ FRAME</div>';
      return;
    }
    kfs.forEach((kf, idx) => {
      const isActive = _selected?.preset===_current && _selected?.index===idx;
      const card = document.createElement('div');
      card.className = 'kf-card' + (isActive ? ' kf-active' : '');
      card.dataset.idx = idx;
      const barsHTML = KF_PARTS.map(pt => {
        const val = pt.key==='speed' ? (kf.speed??2.5) : (kf[pt.key]??0);
        const pct = Math.min(100,(val/pt.max)*100);
        return `<div class="kf-part-seg" title="${pt.label}: ${pt.key==='speed'?val.toFixed(1):Math.round(val)}">
          <div class="kf-part-track"><div class="kf-part-fill" style="width:${pct}%;background:${pt.color}88"></div></div>
          <div class="kf-part-label" style="color:${pt.color}88">${pt.label}</div></div>`;
      }).join('');
      const slidersHTML = KF_PARTS.map(pt => {
        const val = pt.key==='speed' ? (kf.speed??2.5) : (kf[pt.key]??0);
        const step = pt.key==='speed' ? 0.1 : 1;
        const fmtd = pt.key==='speed' ? Number(val).toFixed(1) : Math.round(val);
        const min  = pt.key==='speed' ? 0.5 : 0;
        return `<div class="kf-ed-field">
          <div class="kf-ed-label"><span style="color:${pt.color}">${pt.label}</span><span class="kf-ed-val" id="kfv-${idx}-${pt.key}">${fmtd}</span></div>
          <input type="range" min="${min}" max="${pt.max}" step="${step}" value="${val}" data-idx="${idx}" data-key="${pt.key}" oninput="KeyframeSystem.onKFSlider(this)"></div>`;
      }).join('');
      const tFmt = Number(kf.t??0).toFixed(2);
      card.innerHTML = `
        <div class="kf-card-head" onclick="KeyframeSystem.toggleSelectKF(${idx})">
          <span class="kf-card-idx">#${idx}</span>
          <span class="kf-card-t">t=${tFmt}</span>
          <div class="kf-card-preview"><div class="kf-part-bar-wrap">${barsHTML}</div></div>
          <span class="kf-card-actions">
            <button class="kf-ca-btn dup" onclick="KeyframeSystem.duplicateKF(event,${idx})" title="Duplicar">⎘</button>
            <button class="kf-ca-btn del" onclick="KeyframeSystem.deleteKF(event,${idx})" title="Eliminar">✕</button>
          </span>
        </div>
        <div class="kf-card-editor">
          <div class="kf-ed-row">
            <div class="kf-ed-field full-w">
              <div class="kf-ed-label"><span style="color:var(--warn)">TIEMPO (t)</span><span class="kf-ed-val" id="kfv-${idx}-t">${tFmt}</span></div>
              <input type="range" min="0" max="1" step="0.01" value="${kf.t??0}" data-idx="${idx}" data-key="t" oninput="KeyframeSystem.onKFSlider(this)" style="accent-color:var(--warn)">
            </div>
            ${slidersHTML}
          </div>
          <div class="kf-ed-actions">
            <button class="kf-ed-btn capture" onclick="KeyframeSystem.captureCurrentToKF(${idx})">⊙ CAPTURAR</button>
            <button class="kf-ed-btn save"    onclick="KeyframeSystem.saveKF(${idx})">✓ GUARDAR</button>
            <button class="kf-ed-btn newfrm"  onclick="KeyframeSystem.duplicateKF(event,${idx})">⎘ NUEVO</button>
          </div>
        </div>`;
      list.appendChild(card);
    });
  }

  // Silent setter: switches _current without touching UI, params or playing state.
  // Used by CustomAnim to claim the KF context without side effects.
  function _setCurrentSilent(name) {
    // No crear entrada en _store para presets built-in
    if (!_store[name] && !PRESET_KEYFRAMES[name]) _store[name] = [];
    _current = name;
  }

  return {
    PRESET_KEYFRAMES, getStore, getCurrent, getKeyframes, setKeyframes, evalAt, setPreset,
    addKeyframe, deleteKF, duplicateKF, saveKF, captureCurrentToKF, sortKeyframes,
    onKFSlider, toggleSelectKF, buildPresetTabs, buildKFList, buildImportedAnimList,
    _setCurrentSilent,
  };
})();


// ════════════════════════════════════════════════════════════════
// MODULE: PresetPlayer
// Play/pause independiente para animaciones predefinidas.
// Está completamente separado del CustomAnim para evitar
// que el estado de reproducción se mezcle entre secciones.
// ════════════════════════════════════════════════════════════════
const PresetPlayer = (() => {
  let _currentPreset = 'walk';
  let _isPlaying = true; // starts playing when entering ANIMATE mode

  function selectPreset(name) {
    _currentPreset = name;
    if (AnimController.isPlaying()) AnimController.stop();
    KeyframeSystem.setPreset(name);
    _isPlaying = true;
    _updateBtn();
    // Sync speed slider to this preset's natural speed
    setTimeout(() => PresetPlayer._syncSlider(), 0);
    if (App.mode === 'preview') {
      PoseEditor.reset();
      AnimController.startPlaying();
    }
  }

  function togglePlay() {
    if (_isPlaying) {
      _isPlaying = false;
      AnimController.stop();
      // Freeze on nearest frame
      const kfs = KeyframeSystem.getKeyframes();
      if (kfs.length) {
        PoseEditor.setFrozenFrame(0);
        PoseEditor.initFrozenAngles();
      }
      AnimRenderer.drawFrozenFrame();
      const btn = document.getElementById('btn-play-pause');
      if (btn) { btn.textContent='▶'; btn.classList.remove('active'); }
      AnimController.updateFrameIndicator();
    } else {
      _isPlaying = true;
      // Make sure KF system points to preset (not a custom anim)
      KeyframeSystem.setPreset(_currentPreset);
      PoseEditor.reset();
      AnimController.startPlaying();
      const btn = document.getElementById('btn-play-pause');
      if (btn) { btn.textContent='⏸'; btn.classList.add('active'); }
      AnimController.updateFrameIndicator();
    }
    _updateBtn();
  }

  // Called by CustomAnim to stop preset playback before taking over
  function forceStop() {
    if (_isPlaying) {
      _isPlaying = false;
      _updateBtn();
    }
  }

  // Called when entering ANIMATE mode: start playing the current preset
  function onEnterAnimMode() {
    _isPlaying = true;
    _updateBtn();
    KeyframeSystem.setPreset(_currentPreset);
    setTimeout(() => PresetPlayer._syncSlider(), 0);
  }

  function _updateBtn() {
    const btn = document.getElementById('preset-play-btn');
    if (!btn) return;
    if (_isPlaying) {
      btn.textContent = '⏸ PAUSE';
      btn.style.background = 'rgba(39,215,196,.1)';
      btn.style.borderColor = 'rgba(39,215,196,.4)';
      btn.style.color = 'var(--teal)';
    } else {
      btn.textContent = '▶ PLAY';
      btn.style.background = 'rgba(255,255,255,.04)';
      btn.style.borderColor = 'rgba(148,163,184,.2)';
      btn.style.color = 'var(--muted)';
    }
  }

  let _speed = 2.2;

  function setSpeed(v) {
    _speed = parseFloat(v);
    // Solo afecta la reproducción en vivo, no los keyframes del preset
    AnimController.getParams().speed = _speed;
    const el = document.getElementById('l-preset-speed');
    if (el) el.textContent = _speed.toFixed(1) + '/s';
  }

  function _syncSlider() {
    const sl = document.getElementById('preset-speed-slider');
    const lb = document.getElementById('l-preset-speed');
    // Leer velocidad del primer keyframe del preset activo como default
    const kfs = KeyframeSystem.getKeyframes();
    const kfSpeed = kfs.length ? (kfs[0].speed ?? 2.2) : 2.2;
    _speed = kfSpeed;
    if (sl) sl.value = Math.round(_speed * 10);
    if (lb) lb.textContent = _speed.toFixed(1) + '/s';
    AnimController.getParams().speed = _speed;
  }

  return { selectPreset, togglePlay, forceStop, onEnterAnimMode, setSpeed, _syncSlider };
})();


// ════════════════════════════════════════════════════════════════
// MODULE: AnimController
// Loop de animación, play/pause, bob, parámetros
// ════════════════════════════════════════════════════════════════
const AnimController = (() => {
  let _params = { bob:18, speed:2.5, tilt:4, arm:18, elbow:20, leg:22, knee:25, head:6 };
  let _bobEnabled = true;
  let _animRAF    = null;
  let _animT      = 0;
  let _lastTS     = null;
  let _isPlaying  = false;  // starts false — animation begins when entering preview mode

  function getParams()          { return _params; }
  function isPlaying()          { return _isPlaying; }
  function getTime()            { return _animT; }
  function isBobEnabled()       { return _bobEnabled; }

  function setParamsFromKF(p) {
    _params = {
      bob:   p.bob   ?? 12,
      speed: p.speed ?? 2.2,
      tilt:  p.torso ?? p.tilt  ?? 3,
      arm:   p.uarm_r != null ? Math.abs(p.uarm_r) : (p.arm   ?? 20),
      elbow: p.farm_r != null ? Math.abs(p.farm_r) : (p.elbow ?? 20),
      leg:   p.thigh_r!= null ? Math.abs(p.thigh_r): (p.leg   ?? 22),
      knee:  p.shin_r != null ? Math.abs(p.shin_r) : (p.knee  ?? 25),
      head:  p.head  ?? 5,
    };
    syncSlidersFromParams();
  }

  function setParam(key, input, fmt, div=1) {
    const val = parseFloat(input.value) / div;
    _params[key] = val;
    if (key === 'bob') _params._savedBob = val;
    const el = document.getElementById('l-'+key);
    if (el) el.textContent = fmt(input.value);
    const kfs = KeyframeSystem.getKeyframes();
    kfs.forEach(kf => { kf[key] = val; });
    KeyframeSystem.setKeyframes(kfs);
    KeyframeSystem.buildKFList();
  }

  function syncSlidersFromParams() {
    const p = _params;
    const sliders = document.querySelectorAll('.anim-slider');
    const bobVal = _bobEnabled ? p.bob : (p._savedBob ?? p.bob ?? 0);
    const vals = { bob:bobVal, speed:p.speed*10, arm:p.arm, leg:p.leg, tilt:p.tilt, head:p.head };
    const map  = { bob:0, speed:1, arm:2, leg:3, tilt:4, head:5 };
    Object.entries(map).forEach(([key, i]) => { if (sliders[i]) sliders[i].value = vals[key]; });
    const _s = (id, val) => { const el=document.getElementById(id); if(el) el.textContent=val; };
    _s('l-bob',   `${bobVal}px`);
    _s('l-speed', `${p.speed.toFixed(1)}/s`);
    _s('l-arm',   `${p.arm}°`);
    _s('l-leg',   `${p.leg}°`);
    _s('l-tilt',  `${p.tilt}°`);
    _s('l-head',  `${p.head}°`);
  }

  function start() {
    if (_animRAF) cancelAnimationFrame(_animRAF);
    _lastTS = null;
    function loop(ts) {
      if (!_lastTS) _lastTS = ts;
      _animT += (ts - _lastTS) / 1000;
      _lastTS = ts;
      AnimRenderer.drawAnimFrame(_animT);
      _animRAF = requestAnimationFrame(loop);
    }
    _animRAF = requestAnimationFrame(loop);
  }

  function startPlaying() {
    _animT = 0;
    _isPlaying = true;
    PoseEditor.reset();
    start();
  }

  function stop() {
    if (_animRAF) { cancelAnimationFrame(_animRAF); _animRAF = null; }
    _isPlaying = false;
  }

  function togglePlayPause() {
    // Si el editor de animaciones importadas tiene su propio play activo,
    // delegarle el toggle para no interferir con su RAF loop
    const impEditor = (typeof ImportedAnimEditor !== 'undefined') ? ImportedAnimEditor : null;
    const impActive = impEditor && document.getElementById('imp-frame-editor')?.style.display !== 'none';
    if (impActive) { impEditor.togglePlay(); return; }

    if (_isPlaying) {
      // Pause
      _isPlaying = false;
      stop();
      const btn = document.getElementById('btn-play-pause');
      if (btn) { btn.textContent='▶'; btn.classList.remove('active'); }
      const kfs = KeyframeSystem.getKeyframes();
      if (kfs.length > 0) {
        const kfDur = 1.0 / Math.max(_params.speed, 0.1);
        const tNorm = (_animT % kfDur) / kfDur;
        let nearest = 0, minDist = Infinity;
        kfs.forEach((kf, i) => { const d = Math.abs(kf.t - tNorm); if (d < minDist) { minDist=d; nearest=i; } });
        PoseEditor.setFrozenFrame(nearest);
      } else {
        PoseEditor.setFrozenFrame(0);
      }
      PoseEditor.initFrozenAngles();
      AnimRenderer.drawFrozenFrame();
      updateFrameIndicator();
    } else {
      // Play — resume in whatever context is currently active (preset or custom)
      _isPlaying = true;
      const btn = document.getElementById('btn-play-pause');
      if (btn) { btn.textContent='⏸'; btn.classList.add('active'); }
      PoseEditor.reset();
      if (App.mode === 'preview') start();
      document.getElementById('frame-indicator').textContent = '● LIVE';
    }
    const caBtn = document.getElementById('ca-play-btn');
    if (caBtn) caBtn.textContent = _isPlaying ? '⏸' : '▶';
    // Keep preset-play-btn in sync
    const pBtn = document.getElementById('preset-play-btn');
    if (pBtn) {
      if (_isPlaying) { pBtn.textContent='⏸ PAUSE'; pBtn.style.color='var(--teal)'; }
      else { pBtn.textContent='▶ PLAY'; pBtn.style.color='var(--muted)'; }
    }
  }

  function toggleBob() {
    _bobEnabled = !_bobEnabled;
    const btn = document.getElementById('bob-toggle');
    const slider = document.getElementById('bob-slider');
    if (_bobEnabled) {
      btn.textContent = 'ON'; btn.style.background='var(--acc)'; btn.style.color='#000';
      slider.disabled = false; slider.style.opacity = '1';
      _params.bob = parseInt(slider.value);
    } else {
      btn.textContent = 'OFF'; btn.style.background='var(--muted)'; btn.style.color='var(--bg)';
      slider.disabled = true; slider.style.opacity = '0.3';
      _params._savedBob = _params.bob; _params.bob = 0;
    }
  }

  function updateFrameIndicator() {
    const kfs = KeyframeSystem.getKeyframes();
    const el = document.getElementById('frame-indicator');
    const fi = PoseEditor.getFrozenFrameIdx();
    if (fi >= 0 && fi < kfs.length) {
      el.textContent = `Frame ${fi} / ${kfs.length-1}  (t=${kfs[fi].t.toFixed(2)})`;
      el.style.color = 'var(--acc)';
    } else {
      el.textContent = '● LIVE';
      el.style.color = 'var(--warn)';
    }
  }

  return {
    getParams, isPlaying, getTime, isBobEnabled,
    setParamsFromKF, setParam, syncSlidersFromParams,
    start, startPlaying, stop, togglePlayPause, toggleBob, updateFrameIndicator,
  };
})();

// ════════════════════════════════════════════════════════════════
// MODULE: ImportedAnimEditor
// Editor de animaciones importadas.
//
// DISEÑO DE AISLAMIENTO:
//   • Nunca toca KeyframeSystem._current — lee/escribe frames
//     directamente desde getStore()[_animName].
//   • Tiene su propio RAF loop (_rafId) completamente separado
//     de AnimController — así el play/pause del editor importado
//     no interfiere con CustomAnim, PresetPlayer ni btn-play-pause.
//   • Al abrir guarda el _current previo y lo restaura al cerrar.
// ════════════════════════════════════════════════════════════════
const ImportedAnimEditor = (() => {
  let _animName   = null;
  let _frameIdx   = 0;
  let _isPlaying  = false;
  let _rafId      = null;
  let _animT      = 0;
  let _lastTS     = null;
  // Contexto previo que había en KeyframeSystem antes de abrir el editor
  let _prevCurrent = null;

  // ── Acceso directo a los frames sin tocar _current ───────────
  function _getFrames() {
    if (!_animName) return [];
    return KeyframeSystem.getStore()[_animName] ?? [];
  }

  function _setFrames(kfs) {
    if (!_animName) return;
    KeyframeSystem.getStore()[_animName] = kfs;
  }

  function isActive() {
    return !!_animName && document.getElementById('imp-frame-editor')?.style.display !== 'none';
  }

  function getCurrentFrameIndex() {
    return _frameIdx;
  }

  function getName() {
    return _animName;
  }

  // ── Render propio: dibuja un frame congelado de nuestra animación
  // sin depender de KeyframeSystem.getKeyframes() (que usa _current)
  function _drawFrame(idx) {
    const kfs = _getFrames();
    if (!kfs.length) return;
    const kf = kfs[Math.max(0, Math.min(idx, kfs.length - 1))];
    // Cargar ángulos en PoseEditor y dibujar
    _loadKFIntoPoseEditor(kf);
    AnimRenderer.drawFrozenFrame();
  }

  function _loadKFIntoPoseEditor(kf) {
    if (!kf) return;
    // Escribir directamente en PoseEditor sin pasar por KeyframeSystem
    const fa = {
      uarm_r:  kf.uarm_r  ?? kf.arm   ?? 0,
      uarm_l:  kf.uarm_l  ?? -(kf.arm ?? 0),
      farm_r:  kf.farm_r  ?? kf.elbow ?? 0,
      farm_l:  kf.farm_l  ?? -(kf.elbow ?? 0),
      thigh_r: kf.thigh_r ?? kf.leg   ?? 0,
      thigh_l: kf.thigh_l ?? -(kf.leg ?? 0),
      shin_r:  kf.shin_r  ?? kf.knee  ?? 0,
      shin_l:  kf.shin_l  ?? -(kf.knee ?? 0),
      head:    kf.head    ?? 0,
      torso:   kf.torso   ?? kf.tilt  ?? 0,
    };
    // PoseEditor.getFrozenAngles() es el objeto mutable — lo actualizamos
    Object.assign(PoseEditor.getFrozenAngles(), fa);
    const off = (kf.px != null) ? { x: kf.px, y: kf.py ?? 0 } : null;
    PoseEditor.setAnimOffset(off);
    PoseEditor.setRotation(kf.rot ?? 0);
  }

  // ── Loop de reproducción propio (RAF independiente) ───────────
  function _startLoop() {
    _stopLoop();
    _animT = 0;
    _lastTS = null;

    function loop(ts) {
      if (!_isPlaying) return;
      if (!_lastTS) _lastTS = ts;
      _animT += (ts - _lastTS) / 1000;
      _lastTS = ts;

      const kfs = _getFrames();
      if (kfs.length >= 1) {
        const speed = kfs[0]?.speed ?? 2.2;
        const tNorm = (_animT * speed) % 1.0;
        const p = _evalAt(tNorm, kfs);
        _loadKFIntoPoseEditor(p);
        AnimRenderer.drawFrozenFrame(tNorm);
      }
      _rafId = requestAnimationFrame(loop);
    }
    _rafId = requestAnimationFrame(loop);
  }

  function _stopLoop() {
    if (_rafId) { cancelAnimationFrame(_rafId); _rafId = null; }
    _isPlaying = false;
    _animT = 0;
    _lastTS = null;
  }

  // Misma logica Catmull-Rom que KeyframeSystem.evalAt, pero
  // operando sobre el array de frames pasado como argumento (en lugar
  // de leerlos del store global). Reutiliza _catmullRomVal del outer scope.
  // Incluye la misma deteccion de loop/no-loop para evitar vaiven en
  // animaciones que empiezan y terminan en posiciones distintas (e.g. jump).
  const _IMP_CR_FIELDS = ['uarm_r','uarm_l','farm_r','farm_l','thigh_r','thigh_l',
                           'shin_r','shin_l','torso','head','px','py','rot'];
  function _evalAt(t, kfs) {
    if (!kfs.length) return {};
    if (kfs.length === 1) return { ...kfs[0] };
    const sorted = [...kfs].sort((a, b) => a.t - b.t);
    const first  = sorted[0];
    const last   = sorted[sorted.length - 1];

    // Detectar si la animacion es un loop real
    const LOOP_THRESHOLD = 1.5;
    let maxDiff = 0;
    for (const key of _IMP_CR_FIELDS) {
      const d = Math.abs((first[key] ?? 0) - (last[key] ?? 0));
      if (d > maxDiff) maxDiff = d;
    }
    const isLoop = maxDiff < LOOP_THRESHOLD;

    if (t <= first.t) return { ...first };
    if (!isLoop && t >= last.t) return { ...last };

    let segI = sorted.length - 1;
    for (let i = 0; i < sorted.length - 1; i++) {
      if (t >= sorted[i].t && t <= sorted[i + 1].t) { segI = i; break; }
    }

    const kA   = sorted[segI];
    const kB   = isLoop
      ? (segI + 1 < sorted.length ? sorted[segI + 1] : first)
      : sorted[Math.min(segI + 1, sorted.length - 1)];

    const kPrev = segI > 0
      ? sorted[segI - 1]
      : (isLoop ? last : kA);

    const kNextIdx = segI + 2;
    const kNext = kNextIdx < sorted.length
      ? sorted[kNextIdx]
      : (isLoop ? (segI + 1 < sorted.length ? first : sorted[0]) : kB);

    const tB   = isLoop ? (segI + 1 < sorted.length ? kB.t : 1.0) : kB.t;
    const tPrev = segI > 0
      ? kA.t - kPrev.t
      : (isLoop ? kA.t - (last.t - 1.0) : 0.0001);
    const dt01 = Math.max(tPrev, 0.0001);
    const dt12 = Math.max(tB - kA.t, 0.0001);
    const tNextT = kNextIdx < sorted.length
      ? kNext.t
      : (isLoop ? first.t + 1.0 : tB + dt12);
    const dt23  = Math.max(tNextT - tB, 0.0001);
    const h     = (t - kA.t) / dt12;

    const hss  = h * h * (3 - 2 * h);
    const lerpSS = (key, def = 0) => {
      const va = kA[key] ?? def, vb = kB[key] ?? def;
      return va + (vb - va) * hss;
    };
    const lerpCR = (key, def = 0) => _catmullRomVal(
      kPrev[key] ?? def, kA[key] ?? def, kB[key] ?? def, kNext[key] ?? def,
      h, dt01, dt12, dt23
    );

    return {
      speed:   lerpSS('speed',   2.2),
      bob:     lerpSS('bob',     0),
      tilt:    lerpSS('tilt',    0),
      torso:   lerpCR('torso',   0),
      head:    lerpCR('head',    0),
      px:      lerpCR('px',      0),
      py:      lerpCR('py',      0),
      rot:     lerpCR('rot',     0),
      uarm_r:  lerpCR('uarm_r',  0),
      uarm_l:  lerpCR('uarm_l',  0),
      farm_r:  lerpCR('farm_r',  0),
      farm_l:  lerpCR('farm_l',  0),
      thigh_r: lerpCR('thigh_r', 0),
      thigh_l: lerpCR('thigh_l', 0),
      shin_r:  lerpCR('shin_r',  0),
      shin_l:  lerpCR('shin_l',  0),
    };
  }

  // ── API pública ───────────────────────────────────────────────
  function open(animName) {
    // Detener cualquier reproducción previa (preset, custom o propia)
    _stopLoop();
    if (AnimController.isPlaying()) AnimController.stop();

    // Guardar contexto previo para restaurar al cerrar
    _prevCurrent = KeyframeSystem.getCurrent();

    _animName  = animName;
    _frameIdx  = 0;

    const editor = document.getElementById('imp-frame-editor');
    const nameEl = document.getElementById('imp-anim-name');
    if (editor) editor.style.display = '';
    if (nameEl) nameEl.textContent   = animName;

    // Actualizar botón play propio
    const playBtn = document.getElementById('imp-play-btn');
    if (playBtn) playBtn.textContent = '▶ PLAY';

    // Hacer que PoseEditor utilice la animación importada sin contaminar el preset activo
    KeyframeSystem._setCurrentSilent(_animName);
    PoseEditor.setFrozenFrame(0);
    PoseEditor.initFrozenAngles();
    _updateNav();
    _updateFrameIndicatorLocal();
  }

  function close() {
    _stopLoop();
    _animName = null;
    const editor = document.getElementById('imp-frame-editor');
    if (editor) editor.style.display = 'none';
    // Restaurar contexto previo si lo teníamos
    if (_prevCurrent) {
      KeyframeSystem._setCurrentSilent(_prevCurrent);
      _prevCurrent = null;
    }
  }

  function _updateNav() {
    const kfs    = _getFrames();
    const slider = document.getElementById('imp-frame-slider');
    const label  = document.getElementById('imp-frame-label');
    if (slider) { slider.max = Math.max(0, kfs.length - 1); slider.value = _frameIdx; }
    if (label)  label.textContent = `${_frameIdx + 1} / ${kfs.length}`;
  }

  function _updateFrameIndicatorLocal() {
    const kfs = _getFrames();
    const el  = document.getElementById('frame-indicator');
    if (!el) return;
    if (_frameIdx >= 0 && _frameIdx < kfs.length) {
      el.textContent = `[IMP] Frame ${_frameIdx + 1} / ${kfs.length}  (t=${(kfs[_frameIdx]?.t ?? 0).toFixed(2)})`;
      el.style.color = 'var(--acc2)';
    }
  }

  function goToFrame(idx) {
    if (_isPlaying) return; // ignorar durante reproducción
    const kfs = _getFrames();
    _frameIdx = Math.max(0, Math.min(idx, kfs.length - 1));
    PoseEditor.setFrozenFrame(_frameIdx);
    PoseEditor.initFrozenAngles();
    _updateNav();
    AnimRenderer.drawFrozenFrame();
    AnimController.updateFrameIndicator();
    _updateFrameIndicatorLocal();
  }

  function stepFrame(delta) { goToFrame(_frameIdx + delta); }

  function updateFrame() {
    PoseEditor.savePoseToKF();
    _updateNav();
    UI.toast(`✓ Frame ${_frameIdx + 1} guardado`);
  }

  function togglePlay() {
    const btn = document.getElementById('imp-play-btn');
    if (_isPlaying) {
      _stopLoop();
      if (btn) btn.textContent = '▶ PLAY';
      // Volver a mostrar el frame actual en modo edición
      PoseEditor.setFrozenFrame(_frameIdx);
      _drawFrame(_frameIdx);
      _updateFrameIndicatorLocal();
    } else {
      const kfs = _getFrames();
      if (!kfs.length) { UI.toast('⚠ No hay frames'); return; }
      // Detener cualquier otra reproducción antes de empezar la nuestra
      if (AnimController.isPlaying()) AnimController.stop();
      PresetPlayer.forceStop();
      _isPlaying = true;
      if (btn) btn.textContent = '⏸ PAUSE';
      // Indicador global → LIVE (de la animación importada)
      const fi = document.getElementById('frame-indicator');
      if (fi) { fi.textContent = `● LIVE [${_animName}]`; fi.style.color = 'var(--acc2)'; }
      _startLoop();
    }
  }

  function addFrame() {
    const kfs = _getFrames();
    // Duplicar frame actual con nueva t
    const cur  = { ...(kfs[_frameIdx] ?? {}) };
    const maxT = kfs.length ? Math.max(...kfs.map(k => k.t ?? 0)) : 0;
    cur.t = parseFloat(Math.min(maxT + 0.25, 1.0).toFixed(2));
    kfs.splice(_frameIdx + 1, 0, cur);
    _setFrames(kfs);
    _frameIdx += 1;
    PoseEditor.setFrozenFrame(_frameIdx);
    _drawFrame(_frameIdx);
    _updateNav();
    _updateFrameIndicatorLocal();
    UI.toast(`✓ Frame añadido (${kfs.length} total)`);
  }

  function deleteFrame() {
    const kfs = _getFrames();
    if (kfs.length <= 1) { UI.toast('⚠ Debe quedar al menos 1 frame'); return; }
    kfs.splice(_frameIdx, 1);
    _setFrames(kfs);
    _frameIdx = Math.max(0, _frameIdx - 1);
    PoseEditor.setFrozenFrame(_frameIdx);
    _drawFrame(_frameIdx);
    _updateNav();
    _updateFrameIndicatorLocal();
    UI.toast(`✓ Frame eliminado (${kfs.length} restantes)`);
  }

  function exportAnim() {
    if (!_animName) return;
    const kfs  = _getFrames();
    const data = {
      format:    'rigflow_anim',
      name:      _animName,
      version:   'nanorig-v8',
      frames:    kfs,
      keyframes: kfs,
    };
    const a = document.createElement('a');
    a.href     = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type:'application/json' }));
    a.download = _animName + '_editada.json';
    a.click();
    UI.toast(`⬇ "${_animName}_editada.json" exportada`);
  }

  return {
    open, close, goToFrame, stepFrame, updateFrame, togglePlay, addFrame, deleteFrame, exportAnim,
    isActive, getActiveFrames: _getFrames, getCurrentFrameIndex, getName,
  };
})();

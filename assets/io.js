// RigFlow — io.js
// CustomAnim · CharIO · AnimIO

// ── Protección contra prototype pollution ────────────────────────
// Usar en lugar de JSON.parse() directo para cualquier dato externo
// (archivos importados, sessionStorage, etc.)
// Elimina las claves __proto__, constructor y prototype en todos
// los niveles del objeto antes de retornarlo.
function safeParse(jsonStr) {
  const BLOCKED = new Set(['__proto__', 'constructor', 'prototype']);
  const obj = JSON.parse(jsonStr);
  return JSON.parse(JSON.stringify(obj, (key, val) => {
    if (BLOCKED.has(key)) return undefined;
    return val;
  }));
}

function normalizeKeyframeTimes(frames) {
  if (!Array.isArray(frames) || frames.length === 0) return frames;
  frames.sort((a, b) => (Number(a.t) || 0) - (Number(b.t) || 0));
  const minT = Number(frames[0].t) || 0;
  const maxT = Number(frames[frames.length - 1].t) || 0;
  if (minT === maxT) {
    frames.forEach((frame, index) => {
      frame.t = frames.length > 1 ? Number((index / (frames.length - 1)).toFixed(6)) : 0;
    });
  } else {
    frames.forEach(frame => {
      frame.t = Number((((Number(frame.t) || 0) - minT) / (maxT - minT)).toFixed(6));
    });
  }
  return frames;
}
// ─────────────────────────────────────────────────────────────────

// ════════════════════════════════════════════════════════════════
// MODULE: CustomAnim
// Creador de animaciones custom (Custom Animation Creator)
// ════════════════════════════════════════════════════════════════
const CustomAnim = (() => {
  let _currentName = 'mi_animacion';

  function getFrames()     { return KeyframeSystem.getStore()[_currentName] ?? []; }
  function setFrames(f)    { KeyframeSystem.getStore()[_currentName] = f; }
  function getCurrentName(){ return _currentName; }

  function newAnim() {
    const name = document.getElementById('ca-name').value.trim().split(' ').join('_') || 'mi_animacion';
    _currentName = name;
    if (!KeyframeSystem.getStore()[_currentName]) KeyframeSystem.getStore()[_currentName] = [];
    // Stop preset player, take over KF context silently
    PresetPlayer.forceStop();
    AnimController.stop();
    KeyframeSystem._setCurrentSilent(_currentName);
    PoseEditor.reset();
    const btn = document.getElementById('btn-play-pause');
    if (btn) { btn.textContent='▶'; btn.classList.remove('active'); }
    const caBtn = document.getElementById('ca-play-btn');
    if (caBtn) caBtn.textContent='▶';
    buildList(); KeyframeSystem.buildKFList(); AnimRenderer.drawFrozenFrame();
    UI.toast(`✓ Nueva animación: "${_currentName}"`);
  }

  function saveFrame() {
    // Sync name from input
    const nameInput = document.getElementById('ca-name').value.trim().split(' ').join('_');
    if (nameInput && nameInput !== _currentName) {
      const old = KeyframeSystem.getStore()[_currentName] ?? [];
      delete KeyframeSystem.getStore()[_currentName];
      _currentName = nameInput;
      KeyframeSystem.getStore()[_currentName] = old;
    }
    // Stop any running animation and switch to custom preset context
    if (AnimController.isPlaying()) {
      AnimController.stop();
      // mark as not playing without touching preset-play-btn
      const btn = document.getElementById('btn-play-pause');
      if (btn) { btn.textContent='▶'; btn.classList.remove('active'); }
    }
    // Ensure keyframe system is pointing at our custom animation
    if (KeyframeSystem.getCurrent() !== _currentName) {
      KeyframeSystem._setCurrentSilent(_currentName);
    }
    const frames = getFrames();
    const lastT = frames.length ? Math.max(...frames.map(f=>f.t)) : -1;
    const newT  = parseFloat((lastT+1).toFixed(2));
    const off = PoseEditor.getPoseOffset() ?? { x:0, y:0 };
    const fa = PoseEditor.getFrozenAngles();
    const newFrame = {
      t: newT, speed:AnimController.getParams().speed??2.2,
      bob: AnimController.isBobEnabled() ? (AnimController.getParams().bob??0) : 0,
      px:off.x, py:off.y, rot:PoseEditor.getPoseRotation()??0,
      uarm_r:fa.uarm_r??0, uarm_l:fa.uarm_l??0, farm_r:fa.farm_r??0, farm_l:fa.farm_l??0,
      thigh_r:fa.thigh_r??0, thigh_l:fa.thigh_l??0, shin_r:fa.shin_r??0, shin_l:fa.shin_l??0,
      torso:fa.torso??0, head:fa.head??0,
    };
    frames.push(newFrame);
    normalizeKeyframeTimes(frames);
    setFrames(frames);
    PoseEditor.setFrozenFrame(frames.indexOf(newFrame));
    PoseEditor.initFrozenAngles();
    buildList(); KeyframeSystem.buildKFList(); AnimRenderer.drawFrozenFrame();
    UI.toast(`✓ Pose ${frames.length} guardada (t=${newFrame.t})`);
  }

  function deleteFrame(idx) {
    const frames = getFrames();
    frames.splice(idx, 1);
    setFrames(frames);
    const fi = PoseEditor.getFrozenFrameIdx();
    if (fi >= frames.length) PoseEditor.setFrozenFrame(frames.length-1);
    buildList(); KeyframeSystem.buildKFList(); AnimRenderer.drawFrozenFrame();
  }

  function selectFrame(idx) {
    // Claim KF context for custom anim
    if (KeyframeSystem.getCurrent() !== _currentName) {
      KeyframeSystem._setCurrentSilent(_currentName);
    }
    PresetPlayer.forceStop();
    AnimController.stop();
    PoseEditor.setFrozenFrame(idx);
    const btn = document.getElementById('btn-play-pause');
    if (btn) { btn.textContent='▶'; btn.classList.remove('active'); }
    const caBtn = document.getElementById('ca-play-btn');
    if (caBtn) caBtn.textContent='▶';
    PoseEditor.initFrozenAngles(); AnimRenderer.drawFrozenFrame();
    AnimController.updateFrameIndicator(); buildList();
  }

  function togglePlay() {
    const caBtn = document.getElementById('ca-play-btn');
    if (AnimController.isPlaying()) {
      // Pause custom animation
      AnimController.stop();
      const kfs = getFrames();
      if (kfs.length) { PoseEditor.setFrozenFrame(0); PoseEditor.initFrozenAngles(); AnimRenderer.drawFrozenFrame(); }
      // Update both transport buttons
      const btn = document.getElementById('btn-play-pause');
      if (btn) { btn.textContent='▶'; btn.classList.remove('active'); }
      if (caBtn) caBtn.textContent='▶';
      AnimController.updateFrameIndicator();
    } else {
      if (!getFrames().length) { UI.toast('⚠ No hay frames aún'); return; }
      // Ensure the KF system points to this custom anim before playing
      KeyframeSystem._setCurrentSilent(_currentName);
      // Also stop preset player if running
      PresetPlayer.forceStop();
      PoseEditor.reset();
      AnimController.startPlaying();
      const btn = document.getElementById('btn-play-pause');
      if (btn) { btn.textContent='⏸'; btn.classList.add('active'); }
      if (caBtn) caBtn.textContent='⏸';
      AnimController.updateFrameIndicator();
    }
  }

  function clear() {
    if (!confirm(`¿Borrar todos los frames de "${_currentName}"?`)) return;
    setFrames([]); PoseEditor.reset(); AnimController.stop();
    buildList(); KeyframeSystem.buildKFList(); AnimRenderer.drawFrozenFrame();
    UI.toast('🗑 Frames borrados');
  }

  function saveAnimation() {
    const frames = getFrames();
    if (!frames.length) { UI.toast('⚠ No hay frames para guardar'); return; }
    const data = { format:'rigflow_anim', version:'v1', name:_currentName, frames };
    const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    const a = document.createElement('a');
    a.href=URL.createObjectURL(blob); a.download=`${_currentName}.json`; a.click();
    URL.revokeObjectURL(a.href);
    UI.toast(`💾 "${_currentName}" guardada (${frames.length} frames)`);
  }

  function buildList() {
    const el = document.getElementById('ca-frame-list');
    if (!el) return;
    const frames = getFrames();
    if (!frames.length) {
      el.innerHTML='<div style="text-align:center;color:var(--muted);font-size:.68rem;padding:12px 0">Sin frames aún — posicioná el personaje<br>y presioná <b style="color:var(--teal)">＋ Guardar pose</b></div>';
      return;
    }
    const fi = PoseEditor.getFrozenFrameIdx();
    el.innerHTML = frames.map((f,i) => {
      const active = i===fi ? 'active' : '';
      const parts = [
        f.thigh_r!=null ? `pierna ${f.thigh_r>0?'→':'←'}${Math.abs(f.thigh_r).toFixed(0)}°` : '',
        f.uarm_r !=null ? `brazo ${f.uarm_r>0?'→':'←'}${Math.abs(f.uarm_r).toFixed(0)}°`   : '',
        f.rot ? `rot ${f.rot.toFixed(0)}°` : '',
      ].filter(Boolean).slice(0,2).join(' · ') || 'pose guardada';
      return `<div class="ca-frame-item ${active}" onclick="CustomAnim.selectFrame(${i})">
        <div class="ca-frame-num">${i+1}</div>
        <div class="ca-frame-info">
          <div class="ca-frame-t">Frame ${i+1} <span style="color:var(--muted);font-size:.6rem">t=${f.t.toFixed(2)}</span></div>
          <div class="ca-frame-desc">${parts}</div>
        </div>
        <button class="ca-frame-del" onclick="event.stopPropagation();CustomAnim.deleteFrame(${i})">✕</button>
      </div>`;
    }).join('');
  }

  function setSpeed(v) {
    const val = parseFloat(v);
    AnimController.getParams().speed = val;
    const el = document.getElementById('l-speed');
    if (el) el.textContent = val.toFixed(1) + '/s';
  }

  function setCurrentName(name) { _currentName = name; }

  return { getCurrentName, setCurrentName, newAnim, saveFrame, deleteFrame, selectFrame, togglePlay, clear, saveAnimation, buildList, setSpeed };
})();


// ════════════════════════════════════════════════════════════════
// MODULE: CharIO
// Import / Export del personaje (.rfchar)
// ════════════════════════════════════════════════════════════════
const CharIO = (() => {
  function _getExportAnimations() {
    const result = [];
    Object.entries(KeyframeSystem.getStore()).forEach(([presetName, kfs]) => {
      if (!kfs||!kfs.length) return;
      const params = { ...kfs[0] }; delete params.t;
      params.elbow = params.elbow ?? 20; params.knee = params.knee ?? 25;
      const basePreset = KeyframeSystem.PRESET_KEYFRAMES[presetName] ? presetName : 'walk';
      // FIX #6: exportar keyframes completos para que la escena pueda
      // hacer interpolación real en lugar de senos procedurales
      result.push({ name:presetName, preset:basePreset, params, keyframes: kfs });
    });
    return result;
  }

  function exportChar() {
    const ready = RigDefs.PARTS.filter(p => RigState.get(p.id).img);
    if (!ready.length) { UI.toast('⚠ No hay partes cargadas'); return; }
    const allPartIds = RigDefs.PARTS.map(p=>p.id);
    const fullLayerOrder = [
      ...LayerSystem.getOrder().filter(id=>allPartIds.includes(id)),
      ...allPartIds.filter(id=>!LayerSystem.getOrder().includes(id)),
    ];
    const mouth = MouthSystem.get();
    const data = {
      format:'nano_rig_character', version:'nanorig-v8',
      layerOrder:fullLayerOrder,
      animations:_getExportAnimations(),
      parts:{},
      mouth: null,  // legacy — reemplazado por headAnim
      headAnim:    HeadAnimSystem.serialize(),
      ffdPerPart:  FFDRenderer.getPartEnabled(),
      poseCorrectives: FFDRenderer.getPoseCorrectives(),
    };
    ready.forEach(p => {
      const s = RigState.get(p.id);
      data.parts[p.id] = {
        src:s.src, w:s.w, h:s.h, pivot:s.pivot, attach:s.attach, scale:s.scale,
        activeVariant: s.activeVariant ?? 0,
        variants: (s.variants ?? []).map(v => v ? { src:v.src, w:v.w, h:v.h } : null),
      };
    });
    document.getElementById('export-char-json').value = JSON.stringify(data,null,2);
    UI.openModal('modal-export-char');
  }

  function openImport() {
    document.getElementById('import-char-json').value = '';
    UI.openModal('modal-import-char');
  }

  function importFromFile(e) {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => { document.getElementById('import-char-json').value = ev.target.result; UI.toast('Archivo leído — presioná IMPORTAR'); };
    reader.readAsText(file); e.target.value='';
  }

  function importFromJSON() {
    const txt = document.getElementById('import-char-json').value.trim();
    if (!txt) { UI.toast('⚠ Pegá el JSON primero'); return; }
    let data;
    try { data = safeParse(txt); } catch(err) { UI.toast('⚠ JSON inválido: '+err.message); return; }
    if (!data.parts) { UI.toast('⚠ JSON sin campo "parts"'); return; }
    let loaded=0, pending=Object.keys(data.parts).length;
    Object.entries(data.parts).forEach(([partId, pd]) => {
      if (!pd.src) { pending--; if(!pending) finalize(); return; }
      const img = new Image();
      img.onload = () => {
        RigState.setImage(partId, img, pd.src);
        if (pd.pivot)  RigState.setPivot(partId,  pd.pivot.x,  pd.pivot.y);
        if (pd.attach) RigState.setAttach(partId, pd.attach.x, pd.attach.y);
        if (pd.scale)  RigState.setScale(partId,  pd.scale);
        if (pd.activeVariant) RigState.setActiveVariant(partId, pd.activeVariant);
        (pd.variants ?? []).forEach((v, i) => {
          if (!v?.src) return;
          const vi = new Image();
          vi.onload = () => RigState.setVariant(partId, i+1, vi, v.src);
          vi.src = v.src;
        });
        loaded++; pending--; if(!pending) finalize();
      };
      img.onerror = ()=>{ pending--; if(!pending) finalize(); };
      img.src = pd.src;
    });
    function finalize() {
      if (Array.isArray(data.layerOrder)) {
        const validIds = RigDefs.PARTS.map(p=>p.id);
        const lo = data.layerOrder.filter(id=>validIds.includes(id));
        validIds.forEach(id=>{ if(!lo.includes(id)) lo.push(id); });
        LayerSystem.setOrder(lo);
      }
      // mouth legacy — setFromData es stub, solo para no romper .rfchar viejos
      if (data.mouth) MouthSystem.setFromData(data.mouth);
      else MouthSystem.clear();
      // Cargar HeadAnimSystem si el archivo tiene headAnim (nanorig-v8+)
      if (data.headAnim) {
        HeadAnimSystem.loadFromData(data.headAnim).then(() => {
          if (App.mode === 'head') HeadAnimSystem.buildSlotsUI();
        });
      } else {
        HeadAnimSystem.clear();
      }
      // Restaurar FFD por parte
      if (data.ffdPerPart && typeof FFDRenderer !== 'undefined') {
        Object.entries(data.ffdPerPart).forEach(([id, v]) => FFDRenderer.setPartEnabled(id, v));
      }
      // Restaurar correctivos por pose (Fase 3)
      if (typeof FFDRenderer !== 'undefined') {
        FFDRenderer.setPoseCorrectives(data.poseCorrectives || {});
      }
      UI.buildPartsList(); LayerSystem.buildUI(); UI.updateStatus(); EditorRenderer.redraw();
      UI.closeModal('modal-import-char');
      UI.toast(`✓ Personaje importado — ${loaded} partes`);
    }
    if (!pending) finalize();
  }

  function download() {
    const txt=document.getElementById('export-char-json').value; if(!txt) return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));
    a.download='personaje.rfchar'; a.click();
    UI.toast('⬇ personaje.rfchar descargado');
  }

  function copyJSON() {
    const txt=document.getElementById('export-char-json').value;
    navigator.clipboard.writeText(txt).then(()=>UI.toast('⎘ JSON copiado')).catch(()=>UI.toast('⚠ Error al copiar'));
  }

  return { export:exportChar, openImport, importFromFile, importFromJSON, download, copyJSON };
})();


// ════════════════════════════════════════════════════════════════
// MODULE: AnimIO
// Import / Export de animaciones (.nranim / .json)
// ════════════════════════════════════════════════════════════════
var AnimIO = window.AnimIO = (() => {
  function buildRigFlowAnimJSON() {
    return {
      format:'rigflow_anim', version:'nanorig-v8',
      name: KeyframeSystem.getCurrent(),
      params: { ...AnimController.getParams() },
      frames: KeyframeSystem.getKeyframes(),
    };
  }

  function buildAnimJSON() {
    return {
      format:'rigflow_anim', version:'nanorig-v8',
      name: KeyframeSystem.getCurrent(),
      params: { ...AnimController.getParams() },
      frames: KeyframeSystem.getKeyframes(),
      keyframes: KeyframeSystem.getKeyframes(),
      allKeyframes: KeyframeSystem.getStore(),
    };
  }

  function exportAnim() {
    document.getElementById('export-anim-json').value = JSON.stringify(buildRigFlowAnimJSON(),null,2);
    UI.openModal('modal-export-anim');
  }

  function openImport() {
    const fileInput = document.getElementById('import-anim-file');
    if (fileInput) fileInput.value = '';
    window._mfPendingAnimFile = null;
    const filenameLabel = document.getElementById('import-anim-filename');
    if (filenameLabel) filenameLabel.textContent = 'Ningún archivo seleccionado';
    const jsonArea = document.getElementById('import-anim-json');
    if (jsonArea) jsonArea.value = '';
    UI.openModal('modal-import-anim');
  }

  function importFromFileDirect() {
    const fileInput = document.getElementById('import-anim-file');
    if (!fileInput || !fileInput.files?.length) {
      UI.toast('⚠ Seleccioná un archivo primero');
      return;
    }
    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = ev => {
      document.getElementById('import-anim-json').value = ev.target.result;
      importFromJSON();
      fileInput.value = '';
      window._mfPendingAnimFile = null;
      const filenameLabel = document.getElementById('import-anim-filename');
      if (filenameLabel) filenameLabel.textContent = 'Ningún archivo seleccionado';
    };
    reader.readAsText(file);
  }

  function importFromJSON(raw) {
    const txt = typeof raw === 'string' ? raw.trim() : document.getElementById('import-anim-json')?.value?.trim() || '';
    if (!txt) { UI.toast('⚠ Seleccioná un archivo o pegá el JSON primero'); return; }
    let data; try { data = safeParse(txt); } catch(err) { UI.toast('⚠ JSON inválido: '+err.message); return; }
    let importedCount=0, firstPreset=null;
    const store = KeyframeSystem.getStore();

    if (data.format==='nano_rig_animations'&&Array.isArray(data.animations)) {
      data.animations.forEach(anim=>{
        const name=anim.name||anim.preset||('anim_'+importedCount);
        if(!firstPreset) firstPreset=name;
        const p=anim.params||{};
        const baseKF={t:0,bob:Number(p.bob??anim.bobAmount??10),speed:Number(p.speed??1.5),tilt:Number(p.tilt??1),arm:Number(p.arm??18),leg:Number(p.leg??18),head:Number(p.head??1)};
        if (Array.isArray(anim.frames)&&anim.frames.length>1) {
          store[name]=anim.frames.map((fr,fi)=>({t:fi/Math.max(anim.frames.length-1,1),bob:Number(p.bob??anim.bobAmount??10),speed:Number(p.speed??1.5),tilt:Math.abs(Number(fr.torso??0)),arm:Math.abs(Number(fr.arm_r??fr.arm??p.arm??18)),leg:Math.abs(Number(fr.leg_r??fr.leg??p.leg??18)),head:Math.abs(Number(fr.head??0))}));
        } else { store[name]=[{...baseKF,t:0},{...baseKF,t:1}]; }
        importedCount++;
      });
    } else if (data.allKeyframes&&typeof data.allKeyframes==='object') {
      Object.assign(store, data.allKeyframes);
      Object.values(store).forEach(normalizeKeyframeTimes);
      importedCount=Object.keys(data.allKeyframes).length;
      firstPreset=data.preset||Object.keys(data.allKeyframes)[0];
    } else if (data.keyframes&&data.preset) {
      store[data.preset]=normalizeKeyframeTimes(data.keyframes);
      importedCount=1; firstPreset=data.preset;
    } else if (data.format==='rigflow_anim'&&Array.isArray(data.frames)) {
      const name=data.name||'imported_anim';
      store[name]=normalizeKeyframeTimes(data.frames);
      importedCount=1; firstPreset=name;
    }

    if (!importedCount){UI.toast('⚠ No se encontraron animaciones');return;}
    if (data.params) Object.assign(AnimController.getParams(), data.params);
    AnimController.syncSlidersFromParams();

    // Cargar automáticamente la primera animación importada en el editor principal
    if (firstPreset) {
      // Detener toda reproducción — igual que newAnim() para garantizar estado limpio
      AnimController.stop();
      PresetPlayer.forceStop();

      // Actualizar _currentPreset en PresetPlayer para que onEnterAnimMode()
      // (llamado por setMode o re-renders futuros) no pise _current con el preset anterior.
      // Sin esto hay condición de carrera: PresetPlayer recuerda ej. 'walk' y lo reimpondría.
      PresetPlayer.setCurrentPreset(firstPreset);

      // Apuntar el editor principal a esta animación
      KeyframeSystem._setCurrentSilent(firstPreset);

      // Actualizar el campo de nombre en el panel de creación y el estado interno de CustomAnim.
      // CRÍTICO: CustomAnim._currentName es privado — sin este setter, buildList() lee
      // 'mi_animacion' en lugar de firstPreset y muestra la lista vacía.
      const caName = document.getElementById('ca-name');
      if (caName) caName.value = firstPreset;
      CustomAnim.setCurrentName(firstPreset);

      // Resetear botones de transporte al estado parado
      const ppBtn = document.getElementById('btn-play-pause');
      if (ppBtn) { ppBtn.textContent='▶'; ppBtn.classList.remove('active'); }
      const caBtn = document.getElementById('ca-play-btn');
      if (caBtn) caBtn.textContent='▶';
    }

    UI.closeModal('modal-import-anim');

    // Cambiar a modo ANIMATE o sincronizar si ya estamos ahí.
    // setMode('preview') llama onEnterAnimMode() -> ahora _currentPreset ya es firstPreset,
    // así que no hay riesgo de que vuelva a poner el preset anterior.
    // Si ya estamos en preview, reconstruir la UI directamente sin disparar startPlaying().
    if (App.mode !== 'preview') {
      UI.setMode('preview');
    } else if (firstPreset) {
      CustomAnim.buildList();
      KeyframeSystem.buildKFList();
      AnimRenderer.drawFrozenFrame();
      AnimController.updateFrameIndicator();
    }

    const countMsg = importedCount > 1 ? ` (${importedCount} animaciones — editando "${firstPreset}")` : '';
    UI.toast(`✓ Animación importada${countMsg}`);
  }

  function download() {
    const txt=document.getElementById('export-anim-json').value; if(!txt) return;
    const name=KeyframeSystem.getCurrent()+'_anim.json';
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));
    a.download=name; a.click(); UI.toast(`⬇ ${name} descargado`);
  }

  function copyJSON() {
    const txt=document.getElementById('export-anim-json').value;
    navigator.clipboard.writeText(txt).then(()=>UI.toast('⎘ JSON copiado')).catch(()=>UI.toast('⚠ Error'));
  }

  return { export:exportAnim, openImport, importFromFileDirect, importFromJSON, download, copyJSON };
})();



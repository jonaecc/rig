// RigFlow — ui.js
// UI · App · init

// ════════════════════════════════════════════════════════════════
// MODULE: UI
// Modo, zoom, paneles, toast, accordions, buildPartsList
// ════════════════════════════════════════════════════════════════
const UI = (() => {
  function toast(msg) {
    const el=document.getElementById('toast');
    el.textContent=msg; el.classList.add('show');
    clearTimeout(toast._t);
    toast._t=setTimeout(()=>el.classList.remove('show'), 2800);
  }

  function openModal(id)  { document.getElementById(id).classList.add('open'); }
  function closeModal(id) { document.getElementById(id).classList.remove('open'); }

  function setZoom(val) {
    const z = parseFloat(val)/100;
    document.getElementById('zoom-slider').value=val;
    document.getElementById('zoom-val').textContent=Math.round(val)+'%';
    const c=document.getElementById('canvas-container');
    c.style.transform=`scale(${z})`; c.style.transformOrigin='center center';
  }

  function setMode(m) {
    // Salir del modo HEAD anterior si aplica
    if (App.mode === 'head' && m !== 'head') HeadAnimSystem.onLeave();

    App.mode = m;
    _updateCustomAnimPanel();

    // Tabs — incluir head (pestañas renombradas)
    ['edit','preview','head','parts'].forEach(x=>{
      const el = document.getElementById('tab-'+x);
      if (el) el.classList.toggle('active', x===m);
    });
    _updateHint();

    const canvas    = document.getElementById('main-canvas');
    const animCvs   = document.getElementById('anim-canvas');
    const headPanel = document.getElementById('head-anim-panel');

    // Paneles exclusivos del modo ANIMATE
    const animOnlyPanel = document.getElementById('animate-only-panel');
    const kfSection     = document.getElementById('kf-section');
    const isAnimate     = m === 'preview';
    if (animOnlyPanel) animOnlyPanel.style.display = isAnimate ? '' : 'none';
    if (kfSection)     kfSection.style.display     = isAnimate ? '' : 'none';

    if (m==='preview') {
      canvas.classList.add('hidden'); animCvs.classList.add('visible');
      if (headPanel) headPanel.style.display = 'none';
      document.getElementById('parts-panel').style.display = 'none';
      document.getElementById('live-badge').classList.add('visible');
      const btn = document.getElementById('btn-play-pause');
      if (btn) { btn.textContent='⏸'; btn.classList.add('active'); }
      PresetPlayer.onEnterAnimMode();
      AnimController.startPlaying();
      // Ocultar indicador de edición
      const ind = document.getElementById('edit-tool-indicator');
      if (ind) ind.classList.add('hidden');
    } else if (m==='head') {
      AnimController.stop();
      canvas.classList.remove('hidden'); animCvs.classList.remove('visible');
      document.getElementById('live-badge').classList.remove('visible');
      if (headPanel) headPanel.style.display = 'block';
      document.getElementById('parts-panel').style.display = 'none';
      HeadAnimSystem.onEnter();
      const ind = document.getElementById('edit-tool-indicator');
      if (ind) ind.classList.add('hidden');
    } else if (m==='parts') {
      AnimController.stop();
      canvas.classList.remove('hidden'); animCvs.classList.remove('visible');
      document.getElementById('live-badge').classList.remove('visible');
      if (headPanel) headPanel.style.display = 'none';
      document.getElementById('parts-panel').style.display = 'block';
      PartsPanel.build();
      const ind = document.getElementById('edit-tool-indicator');
      if (ind) ind.classList.add('hidden');
    } else {
      // Modo EDIT (y cualquier otro legado)
      AnimController.stop();
      canvas.classList.remove('hidden'); animCvs.classList.remove('visible');
      document.getElementById('live-badge').classList.remove('visible');
      if (headPanel) headPanel.style.display = 'none';
      document.getElementById('parts-panel').style.display = 'none';
      EditorRenderer.redraw();
      // Mostrar indicador de herramienta
      if (typeof EditMode !== 'undefined') EditMode._updateIndicator();
    }
  }

  function _updateHint() {
    const hint = document.getElementById('canvas-hint');
    if (!hint) return;
    if (App.mode==='edit') {
      hint.innerHTML = `<b>①</b> Clic derecho sobre una parte para configurar <b>PIVOT</b> y <b>ATTACH</b>`;
    } else if (App.mode==='preview') {
      hint.innerHTML = `<b>ANIMATE</b> — preview en vivo · keyframes activos`;
    } else {
      hint.innerHTML = `<b>${App.mode.toUpperCase()}</b>`;
    }
  }

  function _updateCustomAnimPanel() {
    const section=document.getElementById('custom-anim-section');
    if (!section) return;
    const inAnimMode = App.mode==='preview';
    section.classList.toggle('visible', inAnimMode);
    if (inAnimMode) { document.getElementById('ca-name').value=CustomAnim.getCurrentName(); CustomAnim.buildList(); }
  }

  function buildPartsList() {
    const list=document.getElementById('parts-list');
    list.innerHTML='';
    RigDefs.PARTS.forEach(p=>{
      const s=RigState.get(p.id);
      const loaded=!!s.img, hasPivot=!!s.pivot, hasAttach=p.parent===null||!!s.attach;
      const done=loaded&&hasPivot&&hasAttach, half=loaded&&(!hasPivot||!hasAttach);
      const div=document.createElement('div');
      div.className='part-card'+(p.id===App.activePart?' active':'');
      div.style.setProperty('--part-color', p.color);
      div.innerHTML=`
        <div class="pc-header">
          <div class="pc-dot" style="background:${p.color}"></div>
          <div class="pc-name">${p.label}</div>
          <div class="pc-status ${done?'done':half?'half':''}">${done?'OK':half?'½':'—'}</div>
        </div>
        <button class="pc-load-btn" style="--part-color:${p.color}" data-part="${p.id}">
          ${loaded?'↺ cambiar PNG':'+ cargar PNG'}
        </button>
        <input type="file" id="file-${p.id}" accept="image/png,image/webp" data-part="${p.id}" style="display:none;">
        ${loaded?`<div class="pc-info">
          ${s.w}×${s.h}px &nbsp;|&nbsp;
          pivot: ${s.pivot?`<span>(${s.pivot.x},${s.pivot.y})</span>`:'<span style="color:#ff4d6d">—</span>'}
          ${p.parent?`<br>attach: ${s.attach?`<span>(${s.attach.x},${s.attach.y})</span>`:'<span style="color:#ff4d6d">—</span>'}`:''}
        </div>
        <div class="pc-scale-row">
          <label>ESCALA</label>
          <input type="range" min="20" max="200" value="${Math.round((s.scale||1)*100)}"
            oninput="RigState.setScale('${p.id}',this.value/100);this.nextElementSibling.textContent=this.value+'%'">
          <span class="pc-scale-val">${Math.round((s.scale||1)*100)}%</span>
        </div>
        `:''}`;
      list.appendChild(div);
      const loadBtn=div.querySelector('.pc-load-btn'), fileInput=div.querySelector(`#file-${p.id}`);
      loadBtn.addEventListener('click',()=>fileInput.click());
      fileInput.addEventListener('change',e=>{ if(e.target.files.length>0) _loadPartImage(p.id,e.target.files[0]); });
      div.addEventListener('click',e=>{ if(!e.target.closest('.pc-load-btn')) App.setActivePart(p.id); });
    });
  }

  function _loadPartImage(partId, file) {
    if (!file) return;
    const reader=new FileReader();
    reader.onload=e=>{
      const img=new Image();
      img.onload=()=>{
        RigState.setImage(partId, img, e.target.result);
        buildPartsList(); updateStatus();
        App.setActivePart(partId);
        toast(`${partId.toUpperCase()} cargado — ${img.naturalWidth}×${img.naturalHeight}px`);
      };
      img.src=e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function updateStatus() {
    const loaded  = RigDefs.PARTS.filter(p=>RigState.get(p.id).img).length;
    const pivots  = RigDefs.PARTS.filter(p=>RigState.get(p.id).pivot).length;
    const attach  = RigDefs.PARTS.filter(p=>p.parent!==null&&RigState.get(p.id).attach).length;
    document.getElementById('st-parts').textContent  =`${loaded}/6 partes`;
    document.getElementById('st-pivots').textContent =`${pivots}/6 pivots`;
    document.getElementById('st-attach').textContent =`${attach}/5 attach`;
    document.getElementById('dot-parts').className   ='sb-dot'+(loaded===6?' ok':loaded>0?' warn':'');
    document.getElementById('dot-pivots').className  ='sb-dot'+(pivots===6?' ok':pivots>0?' warn':'');
    document.getElementById('dot-attach').className  ='sb-dot'+(attach===5?' ok':attach>0?' warn':'');
  }

  function accToggle(btn) {
    const body=btn.nextElementSibling, arrow=btn.querySelector('.acc-arrow');
    const open=body.style.display!=='none';
    body.style.display=open?'none':''; arrow.textContent=open?'▸':'▾';
  }

  return { toast, openModal, closeModal, setZoom, setMode, buildPartsList, updateStatus, accToggle };
})();


// ════════════════════════════════════════════════════════════════
// MODULE: App
// Estado de aplicación global y inicialización
// ════════════════════════════════════════════════════════════════
const App = (() => {
  let _activePart = 'torso';
  let _mode       = 'edit';

  // Getters/setters como propiedades del objeto (acceso directo)
  const app = {
    get activePart() { return _activePart; },
    get mode()       { return _mode;       },
    set mode(m)      { _mode = m;          },
    setActivePart(id) {
      _activePart = id;
      UI.buildPartsList(); EditorRenderer.redraw();
    },
    init() {
      // Wire zoom events
      [
        document.getElementById('canvas-container'),
        document.getElementById('main-canvas'),
        document.getElementById('anim-canvas'),
      ].forEach(el => {
        el.addEventListener('wheel', e => {
          e.preventDefault(); e.stopPropagation();
          const delta = e.deltaY>0 ? -10 : 10;
          const cur = parseFloat(document.getElementById('zoom-slider').value) || 100;
          UI.setZoom(Math.min(300, Math.max(50, Math.round(cur)+delta)));
        }, { passive:false, capture:true });
      });

      // Close modals on overlay click
      document.querySelectorAll('.modal-overlay').forEach(ov => {
        ov.addEventListener('click', e => { if(e.target===ov) ov.classList.remove('open'); });
      });

      // Build initial UI
      if (typeof FFDRenderer !== 'undefined') FFDRenderer.buildUI();
      UI.buildPartsList();
      LayerSystem.buildUI();
      KeyframeSystem.buildPresetTabs();
      KeyframeSystem.buildKFList();
      UI.updateStatus();
      EditorRenderer.redraw();
      // Don't start animation loop at boot — it starts when entering ANIMATE mode
    },
  };

  return app;
})();


App.init();


// ════════════════════════════════════════════════════════════════
// MODULE: PartsPanel
// Pestaña ⑤ PARTES — variantes de imagen y toggle FFD por parte
// ════════════════════════════════════════════════════════════════
const PartsPanel = (() => {
  const SLOT_LABELS = ['Base', 'Var. 1', 'Var. 2', 'Var. 3'];

  function build() {
    const container = document.getElementById('parts-panel-list');
    if (!container) return;
    container.innerHTML = '';

    // 'head' se maneja en la pestaña ④ HEAD — excluir de esta vista
    RigDefs.PARTS.filter(def => def.id !== 'head').forEach(def => {
      const s         = RigState.get(def.id);
      const ffdOn     = (typeof FFDRenderer !== 'undefined') ? FFDRenderer.isEnabledForPart(def.id) : false;
      const activeVar = s.activeVariant ?? 0;
      const isTorsoOrHead = def.id === 'torso' || def.id === 'head';

      const card = document.createElement('div');
      card.style.cssText = 'margin-bottom:14px;padding:10px;background:rgba(255,255,255,.03);border:1px solid var(--border);border-radius:6px';

      // Header: nombre + toggle FFD
      const header = document.createElement('div');
      header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px';
      header.innerHTML = `
        <span style="font-size:.6rem;color:${def.color};font-family:'Share Tech Mono',monospace;letter-spacing:1px;font-weight:700">${def.label}</span>
        ${!isTorsoOrHead ? `
        <label style="display:flex;align-items:center;gap:5px;cursor:pointer;font-size:.5rem;color:var(--muted)">
          <span>FFD</span>
          <input type="checkbox" ${ffdOn ? 'checked' : ''} onchange="PartsPanel.toggleFFD('${def.id}',this.checked)"
            style="accent-color:var(--acc);width:13px;height:13px;cursor:pointer">
        </label>` : '<span style="font-size:.45rem;color:var(--muted)">FFD — N/A</span>'}
      `;
      card.appendChild(header);

      // Selector de variante activa (si hay alguna cargada)
      const hasVariants = s.variants?.some(v => v);
      if (hasVariants || s.img) {
        const varRow = document.createElement('div');
        varRow.style.cssText = 'display:flex;gap:4px;margin-bottom:8px;flex-wrap:wrap';
        for (let i = 0; i <= 3; i++) {
          const hasImg = i === 0 ? !!s.img : !!s.variants?.[i-1];
          if (!hasImg) continue;
          const varBtn = document.createElement('button');
          varBtn.textContent = SLOT_LABELS[i];
          varBtn.style.cssText = `font-size:.46rem;padding:3px 8px;border-radius:4px;cursor:pointer;font-family:'Share Tech Mono',monospace;border:1px solid ${activeVar === i ? def.color : 'var(--border2)'};background:${activeVar === i ? def.color+'22' : 'var(--card)'};color:${activeVar === i ? def.color : 'var(--muted)'};transition:all .12s`;
          varBtn.onclick = () => {
            RigState.setActiveVariant(def.id, i);
            if (typeof FFDRenderer !== 'undefined') FFDRenderer.invalidateTexCache('all');
            build();  // rebuild para actualizar estilos
            AnimRenderer.drawFrozenFrame();
          };
          varRow.appendChild(varBtn);
        }
        card.appendChild(varRow);
      }

      // Slots de imagen: 4 cuadrados (base + 3 variantes)
      const slotsGrid = document.createElement('div');
      slotsGrid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px';

      for (let i = 0; i <= 3; i++) {
        const isBase  = i === 0;
        const slotImg = isBase ? s.img : s.variants?.[i-1]?.img;
        const slot    = document.createElement('div');
        slot.style.cssText = `aspect-ratio:1;border:1px solid ${slotImg ? (i===activeVar?def.color:'var(--border2)') : 'var(--border)'};border-radius:5px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;background:${slotImg?'rgba(255,255,255,.04)':'rgba(0,0,0,.15)'};overflow:hidden;position:relative;transition:border-color .12s`;
        slot.title = isBase ? 'Imagen base (desde pestaña ① PIVOT)' : `${SLOT_LABELS[i]} — click para cargar`;

        if (slotImg) {
          const img = document.createElement('img');
          img.src = isBase ? s.src : s.variants[i-1].src;
          img.style.cssText = 'width:100%;height:100%;object-fit:contain;pointer-events:none';
          slot.appendChild(img);

          // Label
          const lbl = document.createElement('div');
          lbl.textContent = SLOT_LABELS[i];
          lbl.style.cssText = 'position:absolute;bottom:2px;left:0;right:0;text-align:center;font-size:.38rem;color:rgba(255,255,255,.6);background:rgba(0,0,0,.5);pointer-events:none';
          slot.appendChild(lbl);

          // Botón eliminar (solo variantes)
          if (!isBase) {
            const del = document.createElement('button');
            del.textContent = '✕';
            del.style.cssText = 'position:absolute;top:2px;right:2px;background:rgba(255,50,50,.8);border:none;color:#fff;font-size:.45rem;width:14px;height:14px;border-radius:2px;cursor:pointer;display:flex;align-items:center;justify-content:center;line-height:1';
            del.onclick = ev => {
              ev.stopPropagation();
              RigState.clearVariant(def.id, i);
              if (activeVar === i) RigState.setActiveVariant(def.id, 0);
              build();
              AnimRenderer.drawFrozenFrame();
            };
            slot.appendChild(del);
          }
        } else if (!isBase) {
          // Slot vacío — click para cargar
          slot.innerHTML += `<span style="font-size:1rem;opacity:.25">＋</span><span style="font-size:.38rem;color:var(--muted);margin-top:2px">${SLOT_LABELS[i]}</span>`;
          slot.onclick = () => _uploadVariant(def.id, i);
        }

        if (!isBase) slot.onclick = slotImg ? () => _uploadVariant(def.id, i) : slot.onclick;
        slotsGrid.appendChild(slot);
      }

      card.appendChild(slotsGrid);
      container.appendChild(card);
    });
  }

  function _uploadVariant(partId, slot) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = e => {
      const file = e.target.files[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          RigState.setVariant(partId, slot, img, ev.target.result);
          build();
          AnimRenderer.drawFrozenFrame();
          UI.toast(`✓ ${RigDefs.getPart(partId).label} — ${['','Var.1','Var.2','Var.3'][slot]} cargada`);
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    };
    inp.click();
  }

  function toggleFFD(partId, enabled) {
    if (typeof FFDRenderer !== 'undefined') FFDRenderer.setPartEnabled(partId, enabled);
    AnimRenderer.drawFrozenFrame();
  }

  return { build, toggleFFD };
})();

// RigFlow — render.js
// EditMode · PoseEditor · EditorRenderer · AnimRenderer

// ════════════════════════════════════════════════════════════════
// MODULE: EditMode
// Editor unificado: drag para mover/rotar partes en vista ensamblada.
// Click derecho → menú contextual con opciones de transformación,
// espejo y configuración de puntos de pivot/attach.
// ════════════════════════════════════════════════════════════════
const EditMode = (() => {
  const CW = 600, CH = 640;

  // ── Estado interno ────────────────────────────────────────────
  let _activeTool   = 'move';        // 'move' | 'rotate'
  let _pointMode    = null;          // null | 'pivot' | 'attach'
  let _ctxPartId    = null;          // parte sobre la que se abrió el menú
  let _dragState    = null;
  let _hitParts     = [];            // cache de hit-boxes del último redraw
  let _flipState    = {};            // { partId: { h: bool, v: bool } }

  // Offset de posición extra por parte (para mover en el editor sin afectar FK)
  // { partId: { dx, dy } }
  let _partOffsets = {};

  // Rotación extra del pivot por parte (degrees, se suma al pivot point)
  let _partRotations = {};

  // ── Getters ───────────────────────────────────────────────────
  const getActiveTool    = () => _activeTool;
  const getPointMode     = () => _pointMode;
  const getFlip          = (id) => _flipState[id] || { h:false, v:false };
  const getPartOffset = (id) => {
    const drag = _partOffsets[id] || { dx:0, dy:0 };
    const sp   = (typeof RigState !== 'undefined') ? RigState.get(id) : null;
    return { dx: drag.dx + (sp?.editOffsetX || 0), dy: drag.dy + (sp?.editOffsetY || 0) };
  };
  const getPartRotation = (id) => {
    const drag = _partRotations[id] || 0;
    const sp   = (typeof RigState !== 'undefined') ? RigState.get(id) : null;
    return drag + (sp?.editRot || 0);
  };

  // ── Selector de herramienta ───────────────────────────────────
  function setTool(tool) {
    _activeTool = tool;
    _pointMode  = null;
    _closeCtxMenu();
    _updateIndicator();
    EditorRenderer.redraw();
  }

  // ── Modo punto (pivot) — activado desde el menú ctx ─
  function enterPointMode(type) {
    // type = 'pivot'  ('attach' ya no se usa — se calcula al mover)
    if (!_ctxPartId) return;
    if (type === 'attach') {
      // attach es automático: ignorar silenciosamente
      _closeCtxMenu(); return;
    }
    _pointMode  = type;
    _activeTool = null;
    _closeCtxMenu();
    _updateIndicator();
    EditorRenderer.redraw();
  }

  // ── Invertir imagen ───────────────────────────────────────────
  function flipPart(axis) {
    const partId = _ctxPartId || App.activePart;
    if (!partId) return;
    if (!_flipState[partId]) _flipState[partId] = { h:false, v:false };
    _flipState[partId][axis] = !_flipState[partId][axis];
    if (typeof RigState !== 'undefined') {
      if (axis === 'h') RigState.setFlipH(partId, _flipState[partId].h);
      else              RigState.setFlipV(partId, _flipState[partId].v);
    }
    _closeCtxMenu();
    EditorRenderer.redraw();
    const label = (typeof RigDefs !== 'undefined') ? (RigDefs.getPart(partId)?.label ?? partId) : partId;
    if (typeof UI !== 'undefined') UI.toast(`${label} — voltear ${axis==='h'?'horizontal':'vertical'}`);
  }

  // ── Abrir menú contextual ─────────────────────────────────────
  function openCtxMenu(e, partId) {
    e.preventDefault();
    _ctxPartId = partId;
    const menu = document.getElementById('ctx-menu');
    if (!menu) return;

    // Actualizar label y estilos activos
    const def = typeof RigDefs !== 'undefined' ? RigDefs.getPart(partId) : null;
    const labelEl = document.getElementById('ctx-part-label');
    if (labelEl) labelEl.textContent = def ? def.label : partId.toUpperCase();

    // Marcar herramienta activa
    ['ctx-move','ctx-rotate'].forEach(id => {
      const btn = document.getElementById(id);
      if (!btn) return;
      const tool = id.replace('ctx-','');
      btn.classList.toggle('active-mode', _activeTool === tool && !_pointMode);
    });

    // Mostrar/ocultar attach según si es torso
    const attachBtn = document.getElementById('ctx-attach');
    if (attachBtn) attachBtn.style.display = partId === 'torso' ? 'none' : '';

    // Posicionar
    const canvasWrap = document.querySelector('.canvas-wrap');
    const rect = canvasWrap ? canvasWrap.getBoundingClientRect() : { left:0, top:0, width:window.innerWidth, height:window.innerHeight };
    let mx = e.clientX, my = e.clientY;
    menu.style.left = '0'; menu.style.top = '0';
    menu.classList.add('open');
    // Ajustar para que no se salga de pantalla
    const mw = menu.offsetWidth, mh = menu.offsetHeight;
    if (mx + mw > window.innerWidth - 8)  mx = window.innerWidth - mw - 8;
    if (my + mh > window.innerHeight - 8) my = window.innerHeight - mh - 8;
    menu.style.left = mx + 'px';
    menu.style.top  = my + 'px';
  }

  function _closeCtxMenu() {
    const menu = document.getElementById('ctx-menu');
    if (menu) menu.classList.remove('open');
    _ctxPartId = null;
  }

  // Cerrar al hacer clic fuera
  document.addEventListener('mousedown', (e) => {
    const menu = document.getElementById('ctx-menu');
    if (menu && !menu.contains(e.target) && menu.classList.contains('open')) {
      _closeCtxMenu();
    }
  });
  document.addEventListener('contextmenu', (e) => {
    // Prevenir menú nativo en toda la app (el canvas lo manejará)
    if (e.target.id === 'main-canvas') e.preventDefault();
  });

  // ── Indicador de herramienta activa ──────────────────────────
  function _updateIndicator() {
    const el = document.getElementById('edit-tool-indicator');
    if (!el) return;
    if (App.mode !== 'edit') { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    if (_pointMode === 'pivot')  { el.textContent = '⊕ Clic para marcar PIVOT';  el.style.borderColor='rgba(200,255,0,.4)'; return; }
    if (_activeTool === 'move')   el.textContent = '✥ MOVER — arrastrá · el ATTACH se calcula automáticamente';
    if (_activeTool === 'rotate') el.textContent = '↻ ROTAR — arrastrá para girar';
    el.style.borderColor = 'rgba(200,255,0,.25)';
  }

  // ── Hit test: dada (cx,cy) en canvas, retorna partId o null ──
  let _lastHitPartId = null, _lastHitX = -999, _lastHitY = -999;

  function _hitTest(cx, cy) {
    if (!_hitParts || !_hitParts.length) return null;
    const hits = [];
    for (let i = _hitParts.length - 1; i >= 0; i--) {
      const h = _hitParts[i];
      if (Math.sqrt((cx-h.cx)**2 + (cy-h.cy)**2) < h.r) hits.push(h.partId);
    }
    if (!hits.length) { _lastHitPartId = null; return null; }
    if (hits.length === 1) { _lastHitPartId = hits[0]; _lastHitX=cx; _lastHitY=cy; return hits[0]; }
    const nearPrev = Math.sqrt((cx-_lastHitX)**2 + (cy-_lastHitY)**2) < 24;
    if (nearPrev && _lastHitPartId && hits.includes(_lastHitPartId)) {
      const next = hits[(hits.indexOf(_lastHitPartId) + 1) % hits.length];
      _lastHitPartId = next; _lastHitX = cx; _lastHitY = cy;
      if (typeof UI !== 'undefined') UI.toast(`Seleccionado: ${RigDefs.getPart(next)?.label ?? next}`);
      return next;
    }
    _lastHitPartId = hits[0]; _lastHitX = cx; _lastHitY = cy;
    return hits[0];
  }

  // ── Registrar hit-boxes desde el último redraw ────────────────
  function setHitParts(parts) { _hitParts = parts; }

  // ── Mouse events del canvas editor ───────────────────────────
  let _lastMouseDownTime = 0;

  function onMouseDown(e) {
    if (App.mode !== 'edit') return;
    if (e.button !== 0) return;   // click derecho se maneja en contextmenu

    // Guardia anti-doble-click: ignorar si el segundo click llega en < 300ms
    // Un doble click hornearía el delta dos veces moviendo la parte
    const now = Date.now();
    if (now - _lastMouseDownTime < 300) {
      // Cancelar cualquier drag en progreso sin hornear
      if (_dragState) {
        delete _partOffsets[_dragState.partId];
        delete _partRotations[_dragState.partId];
        _dragState = null;
      }
      return;
    }
    _lastMouseDownTime = now;

    const { cx, cy } = _canvasXY(e);

    // Si estamos en modo punto, registrar el clic como pivot/attach
    if (_pointMode) {
      _handlePointClick(cx, cy);
      return;
    }

    // Herramienta MOVER o ROTAR — detectar parte bajo el cursor
    const partId = _hitTest(cx, cy);
    if (!partId) return;

    // Seleccionar la parte al hacer clic
    App.setActivePart(partId);

    if (_activeTool === 'move') {
      _dragState = { tool:'move', partId, startX:cx, startY:cy, origDx:0, origDy:0 };
    } else if (_activeTool === 'rotate') {
      const hit = _hitParts.find(h => h.partId === partId);
      const pivX = hit ? hit.cx : CW/2;
      const pivY = hit ? hit.cy : CH/2;
      _dragState = { tool:'rotate', partId, pivX, pivY,
        startAngle: Math.atan2(cy - pivY, cx - pivX) * 180 / Math.PI,
        origRot: 0 };
    }

    document.getElementById('main-canvas').style.cursor = _activeTool === 'move' ? 'grabbing' : 'alias';
  }

  function onMouseMove(e) {
    if (App.mode !== 'edit') return;
    const { cx, cy } = _canvasXY(e);

    if (!_dragState) {
      // Cursor hover
      if (_pointMode) {
        document.getElementById('main-canvas').style.cursor = 'crosshair';
        return;
      }
      const partId = _hitTest(cx, cy);
      document.getElementById('main-canvas').style.cursor =
        partId ? (_activeTool === 'move' ? 'grab' : 'alias') : 'default';
      return;
    }

    if (_dragState.tool === 'move') {
      _partOffsets[_dragState.partId] = {
        dx: cx - _dragState.startX,
        dy: cy - _dragState.startY,
      };
      EditorRenderer.redraw();
    } else if (_dragState.tool === 'rotate') {
      const cur = Math.atan2(cy - _dragState.pivY, cx - _dragState.pivX) * 180 / Math.PI;
      let d = cur - _dragState.startAngle;
      if (d > 180) d -= 360; if (d < -180) d += 360;
      _partRotations[_dragState.partId] = _dragState.origRot + d;
      EditorRenderer.redraw();
    }
  }

  function onMouseUp(e) {
    if (!_dragState) return;
    const ds = _dragState;
    _dragState = null;
    document.getElementById('main-canvas').style.cursor = 'default';

    if (ds.tool === 'move') {
      const drag = _partOffsets[ds.partId] || { dx:0, dy:0 };
      if (drag.dx !== 0 || drag.dy !== 0) {
        const sp = (typeof RigState !== 'undefined') ? RigState.get(ds.partId) : null;
        if (sp) {
          RigState.setEditOffset(ds.partId,
            (sp.editOffsetX || 0) + drag.dx,
            (sp.editOffsetY || 0) + drag.dy);
        }
        delete _partOffsets[ds.partId];

        // Hornear la posicion visual en attach y limpiar editOffsets
        // procesando en orden FK para que los calculos en cascada sean correctos
        _bakeAllAttaches(ds.partId);

        if (typeof UI !== 'undefined') UI.buildPartsList();
      }
    } else if (ds.tool === 'rotate') {
      const drag = _partRotations[ds.partId] || 0;
      if (drag !== 0) {
        const sp = (typeof RigState !== 'undefined') ? RigState.get(ds.partId) : null;
        if (sp) RigState.setEditRot(ds.partId, (sp.editRot || 0) + drag);
        delete _partRotations[ds.partId];
        if (typeof UI !== 'undefined') UI.buildPartsList();
      }
    }
  }

  // ── Hornear todos los attaches afectados por el movimiento de movedPartId ──
  //
  // Estrategia: recorrer el arbol en orden FK. Para cada parte no-torso que
  // tenga pivot definido, calcular su attach a partir de su posicion visual
  // actual (attach base + editOffset del padre e hijo), luego limpiar el
  // editOffset de la parte. Asi la fuente de verdad siempre es sp.attach,
  // y el FK de animacion y el editor muestran exactamente lo mismo.
  //
  // Para el torso no hay attach que calcular, pero su editOffset se propaga
  // a los attaches de sus hijos directos y luego se limpia.
  function _bakeAllAttaches(movedPartId) {
    if (typeof FKEngine === 'undefined' || typeof RigState === 'undefined') return;

    // Construimos el layout incluyendo los editOffsets actuales de TODOS los nodos.
    // Para eso necesitamos un layout que sume editOffsets — construimoslo manualmente
    // recorriendo en orden FK igual que computeAssembledLayout, pero sumando editOffset.
    const ts = RigState.get('torso');
    if (!ts.img) return;

    const tsc    = ts.scale || 1.0;
    const CW = FKEngine.CW, CH = FKEngine.CH;
    const baseH  = CH * 0.38;
    const tScale = (baseH / ts.h) * tsc;

    const tdw = ts.w * tScale;
    const tdh = ts.h * tScale;

    const stageX = CW / 2;
    const stageY = CH * 0.48;

    // Posicion base del torso (sin editOffset)
    const torsoBaseOx = stageX - tdw / 2;
    const torsoBaseOy = stageY - tdh * 0.52;

    // Posicion real del torso sumando su editOffset
    const torsoEdX = ts.editOffsetX || 0;
    const torsoEdY = ts.editOffsetY || 0;
    const torsoOx  = torsoBaseOx + torsoEdX;
    const torsoOy  = torsoBaseOy + torsoEdY;

    // pivCX real del torso
    const tpivCX = ts.pivot ? torsoOx + ts.pivot.x * tScale : stageX + torsoEdX;
    const tpivCY = ts.pivot ? torsoOy + ts.pivot.y * tScale : stageY + torsoEdY;

    // Mapa: partId -> { ox, oy, pivCX, pivCY, partSc } con editOffsets incluidos
    const realLayout = {
      torso: { ox: torsoOx, oy: torsoOy, pivCX: tpivCX, pivCY: tpivCY, partSc: tsc, tScale, tsc }
    };

    const ORDER = ['head','uarm_r','farm_r','uarm_l','farm_l','thigh_r','shin_r','thigh_l','shin_l'];

    ORDER.forEach(partId => {
      const sp = RigState.get(partId);
      if (!sp.img) return;
      const partDef  = RigDefs.getPart(partId);
      const parentId = partDef.parent;
      const pl       = realLayout[parentId];
      if (!pl) return;

      const sc  = sp.scale || 1.0;
      const pw  = sp.w * tScale * sc / tsc;
      const ph  = sp.h * tScale * sc / tsc;

      // Attach base desde sp.attach (fuente de verdad actual)
      let attachCX = pl.pivCX, attachCY = pl.pivCY;
      if (sp.attach) {
        if (parentId === 'torso') {
          attachCX = pl.ox + sp.attach.x * tScale / tsc;
          attachCY = pl.oy + sp.attach.y * tScale / tsc;
        } else {
          const parentSc = pl.partSc || 1.0;
          attachCX = pl.ox + sp.attach.x * tScale * parentSc / tsc;
          attachCY = pl.oy + sp.attach.y * tScale * parentSc / tsc;
        }
      }

      // Sumar editOffset de la parte: es el desplazamiento visual sobre el attach base
      const edX = sp.editOffsetX || 0;
      const edY = sp.editOffsetY || 0;
      attachCX += edX;
      attachCY += edY;

      const pivOffX = sp.pivot ? sp.pivot.x * tScale * sc / tsc : pw / 2;
      const pivOffY = sp.pivot ? sp.pivot.y * tScale * sc / tsc : 0;

      realLayout[partId] = {
        ox:     attachCX - pivOffX,
        oy:     attachCY - pivOffY,
        pivCX:  attachCX,
        pivCY:  attachCY,
        partSc: sc,
        tScale, tsc,
      };
    });

    // Ahora, para cada parte no-torso con pivot, invertir la formula para obtener
    // el nuevo attach en coords del padre (usando realLayout del padre, que ya
    // incluye su editOffset tambien resuelto).
    // Recorremos en orden FK para que cuando procesemos farm_r, el realLayout
    // de uarm_r ya refleja su nueva posicion real.
    ORDER.forEach(partId => {
      const sp = RigState.get(partId);
      if (!sp.img || !sp.pivot) return;

      const partDef  = RigDefs.getPart(partId);
      const parentId = partDef.parent;

      // pivCX/pivCY real de esta parte (ya con editOffset)
      const ri = realLayout[partId];
      if (!ri) return;
      const pivCX = ri.pivCX;
      const pivCY = ri.pivCY;

      // ox/oy real del padre (ya con editOffset del padre)
      const parentRi = realLayout[parentId];
      if (!parentRi) return;

      let attachX, attachY;

      if (parentId === 'torso') {
        attachX = Math.round((pivCX - parentRi.ox) * tsc / tScale);
        attachY = Math.round((pivCY - parentRi.oy) * tsc / tScale);
      } else {
        const parentSc = parentRi.partSc || 1.0;
        attachX = Math.round((pivCX - parentRi.ox) * tsc / (tScale * parentSc));
        attachY = Math.round((pivCY - parentRi.oy) * tsc / (tScale * parentSc));
      }

      // Clamp
      const parentState = RigState.get(parentId);
      if (parentState && parentState.img) {
        attachX = Math.max(0, Math.min(parentState.img.naturalWidth,  attachX));
        attachY = Math.max(0, Math.min(parentState.img.naturalHeight, attachY));
      }

      RigState.setAttach(partId, attachX, attachY);
      RigState.setEditOffset(partId, 0, 0);
    });

    // Limpiar tambien el editOffset del torso (quedo codificado en los attaches de sus hijos)
    RigState.setEditOffset('torso', 0, 0);

    if (typeof UI !== 'undefined') UI.updateStatus();
    EditorRenderer.redraw();
  }

  // ── Manejar clic de punto (solo pivot) ───────────────────────
  function _handlePointClick(cx, cy) {
    const activePart  = App.activePart;
    const activeDef   = RigDefs.getPart(activePart);
    const activeState = RigState.get(activePart);

    if (_pointMode === 'pivot') {
      if (!activeState.img) return;
      const fit = _fitImage(activeState.img);
      const ix = Math.round((cx - fit.ox) / fit.scale);
      const iy = Math.round((cy - fit.oy) / fit.scale);
      if (ix < 0 || iy < 0 || ix > activeState.img.naturalWidth || iy > activeState.img.naturalHeight) return;
      RigState.setPivot(activePart, ix, iy);
      if (typeof UI !== 'undefined') { UI.toast(`✓ Pivot ${activeDef.label} → (${ix},${iy})`); UI.buildPartsList(); UI.updateStatus(); }
      _pointMode = null;
      _activeTool = 'move';
      _updateIndicator();
      EditorRenderer.redraw();
    }
  }

  // ── Helper: imagen centrada igual que EditorRenderer legacy ──
  function _fitImage(img) {
    const maxW = CW * 0.92, maxH = CH * 0.88;
    const scale = Math.min(1.0, maxW / img.naturalWidth, maxH / img.naturalHeight);
    const dw = img.naturalWidth  * scale;
    const dh = img.naturalHeight * scale;
    return { ox: (CW - dw) / 2, oy: (CH - dh) / 2, dw, dh, scale };
  }

  // ── Helper: coord de canvas ───────────────────────────────────
  function _canvasXY(e) {
    const canvas = document.getElementById('main-canvas');
    const rect   = canvas.getBoundingClientRect();
    return {
      cx: (e.clientX - rect.left) * (CW / rect.width),
      cy: (e.clientY - rect.top)  * (CH / rect.height),
    };
  }

  // ── Reset de transformaciones por parte ───────────────────────
  function resetPartTransform(partId) {
    delete _partOffsets[partId];
    delete _partRotations[partId];
    delete _flipState[partId];
    EditorRenderer.redraw();
  }

  function reset() {
    _partOffsets = {}; _partRotations = {}; _flipState = {};
    _activeTool = 'move'; _pointMode = null; _dragState = null; _hitParts = [];
    _lastHitPartId = null; _lastHitX = -999; _lastHitY = -999;
    if (typeof RigDefs !== 'undefined' && typeof RigState !== 'undefined') {
      RigDefs.FK_ORDER.forEach(id => {
        const sp = RigState.get(id);
        if (sp?.flipH || sp?.flipV) _flipState[id] = { h:!!sp.flipH, v:!!sp.flipV };
      });
    }
  }

  // ── Exposición pública del hit-test (usado por EditorRenderer) ─
  function hitTestPublic(cx, cy) { return _hitTest(cx, cy); }

  return {
    getActiveTool, getPointMode, getFlip, getPartOffset, getPartRotation,
    setTool, enterPointMode, flipPart,
    openCtxMenu, setHitParts, hitTestPublic,
    onMouseDown, onMouseMove, onMouseUp,
    resetPartTransform, reset,
    _updateIndicator,
    _fitImage, _canvasXY,
  };
})();


// ════════════════════════════════════════════════════════════════
// MODULE: PoseEditor
// Drag interactivo sobre canvas de animación (pose editor)
// ════════════════════════════════════════════════════════════════
const PoseEditor = (() => {
  let _frozenFrameIdx = -1;
  let _frozenAngles   = {};
  let _poseOffset     = null;
  let _poseRotation   = 0;
  let _dragState      = null;
  let _sculptDrag      = null;

  const getFrozenFrameIdx = ()  => _frozenFrameIdx;
  const getFrozenAngles   = ()  => _frozenAngles;
  const getPoseOffset     = ()  => _poseOffset;
  const getPoseRotation   = ()  => _poseRotation;
  const getDragState      = ()  => _dragState;
  const getSculptDragState = () => _sculptDrag;

  function setFrozenFrame(idx) { _frozenFrameIdx = idx; }
  function reset() { _frozenFrameIdx=-1; _frozenAngles={}; _dragState=null; _poseOffset=null; _poseRotation=0; }

  function setAnimOffset(off) { _poseOffset = off; }
  function setRotation(r)     { _poseRotation = r; }

  function initFrozenAngles() {
    const kfs = KeyframeSystem.getKeyframes();
    if (_frozenFrameIdx < 0 || _frozenFrameIdx >= kfs.length) return;
    const kf = kfs[_frozenFrameIdx];
    _frozenAngles = {
      uarm_r: kf.uarm_r??kf.arm??0,   uarm_l: kf.uarm_l??-(kf.arm??0),
      farm_r: kf.farm_r??kf.elbow??0, farm_l: kf.farm_l??-(kf.elbow??0),
      thigh_r:kf.thigh_r??kf.leg??0,  thigh_l:kf.thigh_l??-(kf.leg??0),
      shin_r: kf.shin_r??kf.knee??0,  shin_l: kf.shin_l??-(kf.knee??0),
      head:   kf.head??0, torso: kf.torso??kf.tilt??0,
    };
    _poseOffset   = (kf.px != null) ? { x:kf.px, y:kf.py??0 } : null;
    _poseRotation = kf.rot ?? 0;
  }

  function stepFrame(dir) {
    if (AnimController.isPlaying()) {
      AnimController.stop();
      document.getElementById('btn-play-pause').textContent = '▶';
      document.getElementById('btn-play-pause').classList.remove('active');
    }
    const kfs = KeyframeSystem.getKeyframes();
    if (!kfs.length) return;
    _frozenFrameIdx = ((_frozenFrameIdx < 0 ? 0 : _frozenFrameIdx) + dir + kfs.length) % kfs.length;
    initFrozenAngles();
    AnimRenderer.drawFrozenFrame();
    AnimController.updateFrameIndicator();
    CustomAnim.buildList();
  }

  function savePoseToKF() {
    const kfs = KeyframeSystem.getKeyframes();
    if (_frozenFrameIdx < 0 || _frozenFrameIdx >= kfs.length) return;
    const kf = kfs[_frozenFrameIdx];
    Object.assign(kf, _frozenAngles);
    const off = _poseOffset ?? { x:0, y:0 };
    kf.px=off.x; kf.py=off.y; kf.rot=_poseRotation??0;
    KeyframeSystem.setKeyframes(kfs);
    KeyframeSystem.buildKFList();
    if (typeof KeyframeSystem.buildImportedAnimList === 'function') {
      KeyframeSystem.buildImportedAnimList();
    }
  }

  const CW = 600, CH = 640;

  function _animXY(e) {
    const r = document.getElementById('anim-canvas').getBoundingClientRect();
    return { cx:(e.clientX-r.left)*(CW/r.width), cy:(e.clientY-r.top)*(CH/r.height) };
  }

  function _animXYUnrotated(e) {
    const { cx, cy } = _animXY(e);
    if (_poseRotation === 0) return { cx, cy };
    const _off = (!AnimController.isPlaying() && _poseOffset) ? _poseOffset : { x:0, y:0 };
    const stageX = (CW/2) + (_off.x||0);
    const stageY = (CH*0.48) + (_off.y||0);
    const rad = -_poseRotation * Math.PI/180;
    const dx=cx-stageX, dy=cy-stageY;
    return { cx:stageX+dx*Math.cos(rad)-dy*Math.sin(rad), cy:stageY+dx*Math.sin(rad)+dy*Math.cos(rad) };
  }

  function _hitTestSculptHandle(partId, ux, uy) {
    const wj = window._worldJoints;
    if (!wj || !wj[partId]) return null;
    const mesh = FFDRenderer.getMeshInfo(partId, wj[partId], wj);
    let best = null, bestDist = 14;
    for (let ri = 0; ri < mesh.verts.length; ri++) {
      for (let c = 0; c < mesh.verts[ri].length; c++) {
        const v = mesh.verts[ri][c];
        const d = Math.hypot(ux - v.cx, uy - v.cy);
        if (d < bestDist) {
          bestDist = d;
          best = { ri, c, t: mesh.vertLocal[ri][c].t, s: mesh.vertLocal[ri][c].s };
        }
      }
    }
    return best;
  }

  function onMouseDown(e) {
    if (AnimController.isPlaying()) return;
    const { cx, cy } = _animXY(e);
    const { cx:ux, cy:uy } = _animXYUnrotated(e);

    if (FFDRenderer.isSculptMode()) {
      const sel = FFDRenderer.getSculptPart();
      if (sel) {
        const hit = _hitTestSculptHandle(sel, ux, uy);
        if (hit) {
          const wj = window._worldJoints;
          const rad = wj[sel].rad;
          const bendDeg = FFDRenderer.bendAngleFor(sel, wj);
          const existing = FFDRenderer.getPendingPoints().find(p => p.ri===hit.ri && p.c===hit.c);
          _sculptDrag = {
            partId: sel, ri: hit.ri, c: hit.c, t: hit.t, s: hit.s,
            startX: cx, startY: cy, rad, bendDeg,
            baseDx: existing ? existing.dx : 0, baseDy: existing ? existing.dy : 0,
          };
          document.getElementById('anim-canvas').style.cursor = 'crosshair';
          return;
        }
      }
      const pid = getPartAt(ux, uy);
      if (pid && pid !== 'torso') {
        FFDRenderer.setSculptPart(pid);
        AnimRenderer.drawFrozenFrame();
      }
      return;
    }

    // Ctrl+clic: anclar extremidad con FABRIK IK

    if (e.button === 2) {
      e.preventDefault();
      const off = (!AnimController.isPlaying() && _poseOffset) ? _poseOffset : { x:0, y:0 };
      _dragState = { mode:'move', startX:cx, startY:cy, origOff:{...off} };
      document.getElementById('anim-canvas').style.cursor = 'move'; return;
    }
    const partId = getPartAt(ux, uy);
    if (partId && partId !== 'torso') {
      const info = window._lastRenderedParts[partId];
      _dragState = {
        mode:'limb', partId,
        pivotX:info.ax, pivotY:info.ay,
        startAngle:Math.atan2(uy-info.ay, ux-info.ax)*180/Math.PI,
        origAngle:_frozenAngles[partId]??0,
      };
      document.getElementById('anim-canvas').style.cursor = 'grabbing';
      return;
    }
    // Sin extremidad clickeada: interacción con el torso (rotar/mover)
    const ti = window._lastRenderedParts?.torso;
    if (ti) {
      const d = Math.hypot(ux-ti.cx, uy-ti.cy);
      if (d < ti.r * 0.38) {
        _dragState = { mode:'rotate', startX:cx, origRot:_poseRotation??0 };
        document.getElementById('anim-canvas').style.cursor = 'alias'; return;
      }
      if (d < ti.r * 1.05) {
        const off = (!AnimController.isPlaying() && _poseOffset) ? _poseOffset : { x:0, y:0 };
        _dragState = { mode:'move', startX:cx, startY:cy, origOff:{...off} };
        document.getElementById('anim-canvas').style.cursor = 'move'; return;
      }
    }
  }

  function onMouseMove(e) {
    const { cx, cy } = _animXY(e);
    const { cx:ux, cy:uy } = _animXYUnrotated(e);
    if (FFDRenderer.isSculptMode()) {
      if (_sculptDrag) {
        const dCx = cx - _sculptDrag.startX, dCy = cy - _sculptDrag.startY;
        const rad = _sculptDrag.rad;
        const dLx =  dCx*Math.cos(rad) + dCy*Math.sin(rad);
        const dLy = -dCx*Math.sin(rad) + dCy*Math.cos(rad);
        FFDRenderer.stagePointDelta(
          _sculptDrag.partId, _sculptDrag.bendDeg,
          _sculptDrag.ri, _sculptDrag.c, _sculptDrag.t, _sculptDrag.s,
          _sculptDrag.baseDx + dLx, _sculptDrag.baseDy + dLy
        );
        AnimRenderer.drawFrozenFrame();
      }
      return;
    }
    if (!_dragState || AnimController.isPlaying()) {
      const ti = window._lastRenderedParts?.torso;
      if (ti) {
        const d = Math.hypot(ux-ti.cx, uy-ti.cy);
        if (d < ti.r*0.38)  { document.getElementById('anim-canvas').style.cursor='alias'; return; }
        if (d < ti.r*1.05)  { document.getElementById('anim-canvas').style.cursor='move';  return; }
      }
      const pid = getPartAt(ux, uy);
      document.getElementById('anim-canvas').style.cursor = (pid && pid!=='torso') ? 'grab' : 'default';
      return;
    }
    if (_dragState.mode === 'limb') {
      const cur = Math.atan2(uy-_dragState.pivotY, ux-_dragState.pivotX)*180/Math.PI;
      let d = cur - _dragState.startAngle;
      if (d>180) d-=360; if (d<-180) d+=360;
      _frozenAngles[_dragState.partId] = _dragState.origAngle + d;
      AnimRenderer.drawFrozenFrame();
    } else if (_dragState.mode === 'move') {
      _poseOffset = { x:_dragState.origOff.x+(cx-_dragState.startX), y:_dragState.origOff.y+(cy-_dragState.startY) };
      AnimRenderer.drawFrozenFrame();
    } else if (_dragState.mode === 'rotate') {
      _poseRotation = _dragState.origRot + (cx-_dragState.startX)*0.4;
      AnimRenderer.drawFrozenFrame();
    }
  }

  function onMouseUp() {
    if (FFDRenderer.isSculptMode()) {
      _sculptDrag = null;
      const el = document.getElementById('anim-canvas');
      if (el) el.style.cursor = 'default';
      return;
    }
    if (!_dragState) return;
    if (_frozenFrameIdx >= 0) {
      savePoseToKF();
    }
    _dragState = null;
    document.getElementById('anim-canvas').style.cursor = 'default';
    AnimRenderer.drawFrozenFrame();
  }

  function getPartAt(cx, cy) {
    if (!window._lastRenderedParts) return null;
    let best = null, bestDist = 40;
    for (const [partId, info] of Object.entries(window._lastRenderedParts)) {
      const dist = Math.hypot(cx-info.cx, cy-info.cy);
      if (dist < bestDist && dist < info.r*1.5) { bestDist=dist; best=partId; }
    }
    return best;
  }

  return {
    getFrozenFrameIdx, getFrozenAngles, getPoseOffset, getPoseRotation, getDragState, getSculptDragState,
    setFrozenFrame, reset, setAnimOffset, setRotation,
    initFrozenAngles, stepFrame, savePoseToKF,
    onMouseDown, onMouseMove, onMouseUp,
  };
})();


// ════════════════════════════════════════════════════════════════
// MODULE: EditorRenderer
// Vista ensamblada del editor — modo EDIT unificado.
//
// Muestra todas las partes cargadas en su posición relativa
// (usando el mismo FK que AnimRenderer pero sin animación).
// Soporta:
//   - Drag para mover partes (EditMode 'move')
//   - Drag para rotar partes (EditMode 'rotate')
//   - Click derecho → menú contextual
//   - Sub-modo pivot/attach: click para marcar punto en imagen sola
// ════════════════════════════════════════════════════════════════
const EditorRenderer = (() => {
  const canvas = document.getElementById('main-canvas');
  const ctx    = canvas.getContext('2d');
  const CW = 600, CH = 640;

  // ── Wire canvas events ────────────────────────────────────────
  canvas.addEventListener('mousedown',   e => EditMode.onMouseDown(e));
  canvas.addEventListener('mousemove',   e => {
    EditMode.onMouseMove(e);
    // Mostrar coordenadas
    const rect = canvas.getBoundingClientRect();
    const cx = Math.round((e.clientX - rect.left) * (CW / rect.width));
    const cy = Math.round((e.clientY - rect.top)  * (CH / rect.height));
    const stEl = document.getElementById('st-cursor');
    if (stEl) stEl.textContent = `${cx}, ${cy}`;
  });
  // contextmenu: prevenir menú nativo Y abrir el nuestro
  canvas.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (App.mode !== 'edit') return;
    const rect = canvas.getBoundingClientRect();
    const cx = (e.clientX - rect.left) * (CW / rect.width);
    const cy = (e.clientY - rect.top)  * (CH / rect.height);
    const partId = EditMode.hitTestPublic(cx, cy) || 'torso';
    EditMode.openCtxMenu(e, partId);
  });
  document.addEventListener('mouseup',   () => EditMode.onMouseUp());

  // ── Draw helpers ──────────────────────────────────────────────
  function _drawGrid() {
    ctx.strokeStyle = '#1a1a28'; ctx.lineWidth = 1;
    for (let x=0; x<CW; x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,CH);ctx.stroke();}
    for (let y=0; y<CH; y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(CW,y);ctx.stroke();}
  }

  function _drawMarker(px, py, color, label, isActive=true) {
    const r = isActive ? 9 : 6;
    ctx.beginPath(); ctx.arc(px, py, r+8, 0, Math.PI*2);
    ctx.fillStyle = color + (isActive ? '22' : '11'); ctx.fill();
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI*2);
    ctx.strokeStyle = color; ctx.lineWidth = isActive ? 2.5 : 1.5; ctx.stroke();
    ctx.fillStyle   = color + (isActive ? 'bb' : '44'); ctx.fill();
    const cs = isActive ? 16 : 10;
    ctx.strokeStyle = color + (isActive ? 'ff' : '88'); ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px-cs,py); ctx.lineTo(px+cs,py);
    ctx.moveTo(px,py-cs); ctx.lineTo(px,py+cs);
    ctx.stroke();
    if (label) {
      ctx.font = `${isActive?'700':'400'} ${isActive?10:9}px Share Tech Mono`;
      ctx.fillStyle = color + (isActive?'ff':'cc');
      ctx.fillText(label, px + r + 6, py + 4);
    }
  }

  // ── Main redraw ───────────────────────────────────────────────
  function redraw() {
    ctx.clearRect(0, 0, CW, CH);
    ctx.fillStyle = '#0a0a14'; ctx.fillRect(0, 0, CW, CH);
    _drawGrid();

    const mode    = App.mode;
    const pointMode  = EditMode.getPointMode();
    const activePart = App.activePart;

    // ── Sub-modo PIVOT: mostrar solo la imagen activa sola ────
    if (mode === 'edit' && pointMode === 'pivot') {
      const activeState = RigState.get(activePart);
      const activeDef   = RigDefs.getPart(activePart);
      if (!activeState.img) {
        _drawEmptyHint(activeDef, 'Cargá el PNG de esta parte para marcar su PIVOT');
        return;
      }
      const fit = EditMode._fitImage(activeState.img);
      ctx.drawImage(activeState.img, fit.ox, fit.oy, fit.dw, fit.dh);
      _drawBanner(`⊕ PIVOT — ${activeDef.label}: clic para marcar el punto de rotación`, activeDef.color);
      if (activeState.pivot) {
        const px = fit.ox + activeState.pivot.x * fit.scale;
        const py = fit.oy + activeState.pivot.y * fit.scale;
        _drawMarker(px, py, activeDef.color, 'PIVOT');
      }
      return;
    }

    // ── Modo EDIT normal: vista ensamblada con FK ─────────────
    if (mode === 'edit') {
      _drawAssembled();
      return;
    }

    // Fallback para modos legacy que pudieran quedar
    _drawAssembled();
  }

  // ── Vista ensamblada con FK + offsets del EditMode ───────────
  function _drawAssembled() {
    const ts = RigState.get('torso');
    if (!ts.img) {
      ctx.fillStyle = '#252535'; ctx.font = '13px Share Tech Mono';
      ctx.textAlign = 'center';
      ctx.fillText('Cargá el TORSO para empezar', CW/2, CH/2 - 10);
      ctx.font = '11px Share Tech Mono'; ctx.fillStyle = '#303050';
      ctx.fillText('← panel izquierdo → + cargar PNG', CW/2, CH/2 + 16);
      ctx.textAlign = 'left';
      return;
    }

    // Usar FK assembledLayout (sin ángulos de animación)
    const layout = FKEngine.computeAssembledLayout();
    if (!layout) return;

    const hitParts = [];
    const activePart = App.activePart;
    const activeTool = EditMode.getActiveTool();

    // Dibujar en orden de capas
    LayerSystem.getOrder().forEach(partId => {
      const sp    = RigState.get(partId);
      const img   = RigState.getActiveImg(partId);
      if (!img) return;

      const info  = layout[partId];
      if (!info)  return;

      const off      = EditMode.getPartOffset(partId);
      const rotExtra = EditMode.getPartRotation(partId);
      const flip     = EditMode.getFlip(partId);

      // pivCX/pivCY es el punto de anclaje en canvas; ox/oy es la esquina top-left
      const pivX = info.pivCX + off.dx;
      const pivY = info.pivCY + off.dy;
      const drawOx = info.ox + off.dx;
      const drawOy = info.oy + off.dy;
      const w = info.dw, h = info.dh;
      const isActive = partId === activePart;

      ctx.save();
      // Rotar alrededor del pivot del attach
      if (rotExtra !== 0) {
        ctx.translate(pivX, pivY);
        ctx.rotate(rotExtra * Math.PI / 180);
        ctx.translate(-pivX, -pivY);
      }
      if (flip.h || flip.v) {
        ctx.translate(pivX, pivY);
        ctx.scale(flip.h ? -1 : 1, flip.v ? -1 : 1);
        ctx.translate(-pivX, -pivY);
      }
      ctx.drawImage(img, drawOx, drawOy, w, h);
      ctx.restore();

      // Highlight parte activa
      if (isActive) {
        ctx.save();
        if (rotExtra !== 0) {
          ctx.translate(pivX, pivY);
          ctx.rotate(rotExtra * Math.PI / 180);
          ctx.translate(-pivX, -pivY);
        }
        ctx.globalAlpha = 0.12;
        ctx.fillStyle   = RigDefs.getPart(partId)?.color || '#c8ff00';
        ctx.fillRect(drawOx, drawOy, w, h);
        ctx.globalAlpha = 1;
        ctx.restore();
      }

      // Marcador de pivot en la imagen
      const partDef = RigDefs.getPart(partId);
      if (sp.pivot) {
        ctx.save();
        if (rotExtra !== 0) {
          ctx.translate(pivX, pivY);
          ctx.rotate(rotExtra * Math.PI / 180);
          ctx.translate(-pivX, -pivY);
        }
        // Pivot en canvas = ox + pivot.x * scale
        const sc = (info.tScale || 1) * (info.partSc || 1) / (info.tsc || 1);
        const px = info.ox + off.dx + sp.pivot.x * sc;
        const py = info.oy + off.dy + sp.pivot.y * sc;
        ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI*2);
        ctx.strokeStyle = partDef.color; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle   = partDef.color + '66'; ctx.fill();
        // Cruz pequeña
        ctx.strokeStyle = partDef.color + 'aa'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(px-7,py); ctx.lineTo(px+7,py);
        ctx.moveTo(px,py-7); ctx.lineTo(px,py+7); ctx.stroke();
        ctx.restore();
      }

      // Hit-box: usar el centro del rectángulo de la imagen (más intuitivo para el usuario)
      const cxHit = drawOx + w / 2;
      const cyHit = drawOy + h / 2;
      hitParts.push({ partId, cx: cxHit, cy: cyHit, r: Math.min(w, h) * 0.5 });
    });

    EditMode.setHitParts(hitParts);

    // Overlay handles (sobre el centro de cada imagen)
    hitParts.forEach(h => {
      const isActive = h.partId === activePart;
      const pColor   = RigDefs.getPart(h.partId)?.color || '#ffffff';
      // Centro visual de la imagen (sin rotación)
      if (isActive) {
        ctx.beginPath(); ctx.arc(h.cx, h.cy, 8, 0, Math.PI*2);
        ctx.strokeStyle = pColor; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle   = pColor + '22'; ctx.fill();
        if (activeTool === 'rotate') {
          ctx.strokeStyle = pColor + '88'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(h.cx, h.cy, 20, 0, Math.PI*2);
          ctx.setLineDash([3,3]); ctx.stroke(); ctx.setLineDash([]);
        }
      } else {
        ctx.beginPath(); ctx.arc(h.cx, h.cy, 4, 0, Math.PI*2);
        ctx.strokeStyle = pColor + '55'; ctx.lineWidth = 1; ctx.stroke();
      }
    });

    // Banner con instrucción activa
    const pm = EditMode.getPointMode();
    if (!pm) {
      const tool = EditMode.getActiveTool();
      const color = tool === 'move' ? '#c8ff00' : '#ff55cc';
      const text  = tool === 'move'
        ? `✥ MOVER — arrastrá una parte para posicionarla · el ATTACH se calcula automáticamente`
        : `↻ ROTAR — arrastrá para girar · clic derecho para opciones`;
      _drawBanner(text, color);
    }
  }

  function _drawBanner(text, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0, 0, CW, 26);
    ctx.fillStyle = color ?? 'rgba(39,215,196,0.9)';
    ctx.font = '9px Share Tech Mono'; ctx.textAlign = 'center';
    ctx.fillText(text, CW/2, 16); ctx.textAlign = 'left';
  }

  function _drawEmptyHint(def, hint) {
    ctx.fillStyle = '#252535'; ctx.font = '13px Share Tech Mono';
    ctx.textAlign = 'center';
    ctx.fillText(def?.label ?? '', CW/2, CH/2 - 24);
    ctx.font = '11px Share Tech Mono'; ctx.fillStyle = '#303050';
    ctx.fillText(hint, CW/2, CH/2 + 4);
    ctx.textAlign = 'left';
  }

  return { redraw };
})();




// ════════════════════════════════════════════════════════════════
// MODULE: AnimRenderer
// Dibujado del canvas de animación
// ════════════════════════════════════════════════════════════════
const AnimRenderer = (() => {
  const animCvs = document.getElementById('anim-canvas');
  const ac      = animCvs.getContext('2d');
  const CW = 600, CH = 640;

  function _applyPartEditTransform(ctx, sp, ax, ay) {
    if (!sp) return;
    const rot = sp.editRot || 0;
    const scaleX = sp.flipH ? -1 : 1;
    const scaleY = sp.flipV ? -1 : 1;
    if (rot === 0 && scaleX === 1 && scaleY === 1) return;
    ctx.translate(ax, ay);
    if (rot !== 0) ctx.rotate(rot * Math.PI / 180);
    ctx.scale(scaleX, scaleY);
    ctx.translate(-ax, -ay);
  }

  function drawFrozenFrame(t) {
    const fi = PoseEditor.getFrozenFrameIdx();
    const angles = fi >= 0 ? PoseEditor.getFrozenAngles() : {};
    const importedActive = (typeof ImportedAnimEditor !== 'undefined' && ImportedAnimEditor.isActive && ImportedAnimEditor.isActive());
    const kfs = importedActive ? ImportedAnimEditor.getActiveFrames() : KeyframeSystem.getKeyframes();
    const kf = (fi >= 0 && fi < kfs.length) ? kfs[fi] : {};
    const p = {
      bob:   AnimController.isBobEnabled() ? (kf.bob   ?? AnimController.getParams().bob   ?? 0) : 0,
      speed: kf.speed ?? AnimController.getParams().speed ?? 2.5,
    };
    drawAnimFrameWithParams(p, angles, 0, 1, 1, t, PoseEditor.getPoseOffset());
  }

  function drawAnimFrame(t) {
    if (!AnimController.isPlaying()) { drawFrozenFrame(); return; }
    const kfs = KeyframeSystem.getKeyframes();
    let p;
    if (kfs.length > 1) {
      const speed = AnimController.getParams().speed ?? 2.2;
      // Ciclar en [0, 1) para que evalAt pueda interpolar desde el último
      // frame de vuelta al primero, cubriendo todos los keyframes.
      const tNorm = (t * speed) % 1.0;
      p = KeyframeSystem.evalAt(tNorm);
    } else {
      p = { ...AnimController.getParams() };
    }
    if (!AnimController.isBobEnabled()) p.bob = 0;

    const phase = t * p.speed * 2 * Math.PI;
    let bob, tiltAng, headAng, uArmR, uArmL, thighR, thighL, elbowR, elbowL, kneeR, kneeL;
    let scaleX=1, scaleY=1;
    const elbow = p.elbow ?? 20, knee = p.knee ?? 25;
    const preset = KeyframeSystem.getCurrent();

    if (preset === 'jump') {
      const jp = (Math.sin(phase)+1)/2;
      bob=-(jp*p.bob); tiltAng=Math.sin(phase*0.5)*p.tilt;
      uArmR=Math.sin(phase)*p.arm; uArmL=-uArmR;
      thighR=Math.sin(phase)*p.leg; thighL=-thighR;
      elbowR=jp*elbow*0.6; elbowL=elbowR; kneeR=jp*knee; kneeL=kneeR;
      headAng=Math.sin(phase*0.5)*p.head;
    } else if (preset === 'fight') {
      bob=-((1-Math.cos(phase))/2)*p.bob; tiltAng=Math.sin(phase*2)*p.tilt;
      uArmR=Math.sin(phase)*p.arm; uArmL=Math.sin(phase+Math.PI*0.6)*p.arm;
      thighR=Math.sin(phase*0.5)*p.leg*0.4; thighL=-thighR;
      elbowR=Math.abs(Math.sin(phase))*elbow; elbowL=Math.abs(Math.sin(phase+Math.PI*0.6))*elbow;
      kneeR=Math.abs(thighR/(p.leg*0.4||1))*knee; kneeL=Math.abs(thighL/(p.leg*0.4||1))*knee;
      headAng=Math.sin(phase*2)*p.head*0.5;
    } else if (preset === 'dance') {
      bob=Math.sin(phase)*p.bob; tiltAng=Math.sin(phase)*p.tilt;
      uArmR=Math.sin(phase)*p.arm; uArmL=Math.sin(phase+Math.PI)*p.arm;
      thighR=Math.sin(phase+Math.PI*0.25)*p.leg; thighL=Math.sin(phase-Math.PI*0.25)*p.leg;
      elbowR=Math.abs(Math.sin(phase+0.3))*elbow*0.7; elbowL=Math.abs(Math.sin(phase+Math.PI+0.3))*elbow*0.7;
      kneeR=Math.abs(Math.sin(phase+Math.PI*0.25))*knee*0.5; kneeL=Math.abs(Math.sin(phase-Math.PI*0.25))*knee*0.5;
      scaleX=1+Math.sin(phase*2)*0.05; scaleY=1/scaleX;
      headAng=Math.sin(phase*2)*p.head;
    } else {
      bob=-((1-Math.cos(phase))/2)*p.bob; tiltAng=Math.sin(phase)*p.tilt;
      uArmR=Math.sin(phase)*p.arm; uArmL=-uArmR;
      thighR=Math.sin(phase)*p.leg; thighL=-thighR;
      const armAmt=p.arm||1, legAmt=p.leg||1;
      elbowR=Math.max(0, uArmR/armAmt)*elbow; elbowL=Math.max(0,-uArmL/armAmt)*elbow;
      kneeR=Math.max(0,-thighR/legAmt)*knee; kneeL=Math.max(0, thighL/legAmt)*knee;
      headAng=Math.sin(phase*0.5)*p.head;
    }

    const legFactor = p.leg>0 ? (thighR-thighL)/(p.leg*2) : 0;
    tiltAng += legFactor*4; headAng -= legFactor*0.55;
    uArmR += legFactor*3;   uArmL -= legFactor*3;
    elbowR=Math.max(0,   Math.min(140, elbowR)); elbowL=Math.max(-140,Math.min(0,-Math.abs(elbowL)));
    kneeR =Math.max(0,   Math.min(130, kneeR));  kneeL =Math.max(-130,Math.min(0,-Math.abs(kneeL)));

    let angles = { uarm_r:uArmR,uarm_l:uArmL, farm_r:elbowR,farm_l:elbowL, thigh_r:thighR,thigh_l:thighL, shin_r:kneeR,shin_l:kneeL, head:headAng, torso:tiltAng };
    if (p.uarm_r != null) angles = { uarm_r:p.uarm_r,uarm_l:p.uarm_l, farm_r:p.farm_r,farm_l:p.farm_l, thigh_r:p.thigh_r,thigh_l:p.thigh_l, shin_r:p.shin_r,shin_l:p.shin_l, torso:p.torso??tiltAng, head:p.head??headAng };

    if (p.px != null) PoseEditor.setAnimOffset({ x:p.px, y:p.py??0 });
    if (p.rot != null) PoseEditor.setRotation(p.rot);

    const playOffset = (p.px != null) ? { x:p.px, y:p.py??0 } : null;
    const playRot    = p.rot ?? 0;
    drawAnimFrameWithParams(p, angles, bob, scaleX, scaleY, t, playOffset, playRot);
  }

  function drawAnimFrameWithParams(p, angles, bob, scaleX, scaleY, t, offsetOverride, rotOverride) {
    if (bob===undefined) bob = AnimController.isBobEnabled() ? (p.bob??0) : 0;
    if (scaleX===undefined) scaleX=1;
    if (scaleY===undefined) scaleY=1;
    const tiltAng = angles.torso ?? 0;

    ac.clearRect(0, 0, CW, CH);
    ac.fillStyle='#0a0a14'; ac.fillRect(0,0,CW,CH);
    ac.strokeStyle='#1a1a28'; ac.lineWidth=1;
    for (let x=0;x<CW;x+=40){ac.beginPath();ac.moveTo(x,0);ac.lineTo(x,CH);ac.stroke();}
    for (let y=0;y<CH;y+=40){ac.beginPath();ac.moveTo(0,y);ac.lineTo(CW,y);ac.stroke();}

    const ts = RigState.get('torso');
    if (!ts.img) {
      ac.fillStyle='#44445a'; ac.font='13px Share Tech Mono'; ac.textAlign='center';
      ac.fillText('Cargá el TORSO para ver la animación', CW/2, CH/2-10);
      ac.fillStyle='#2a2a50'; ac.fillText('← panel izquierdo', CW/2, CH/2+16); ac.textAlign='left'; return;
    }

    const bobRatio = Math.abs(bob) / Math.max(p.bob||1, 1);
    const finalScaleY = scaleY * (1 + bobRatio*0.04);
    const finalScaleX = scaleX * (1 / (scaleY*(1+bobRatio*0.04)));

    // Usar offsetOverride si se pasó explícitamente (durante reproducción),
    // o el offset del PoseEditor si está pausado, o {x:0,y:0} como fallback.
    const _off = offsetOverride ?? ((!AnimController.isPlaying() && PoseEditor.getPoseOffset()) ? PoseEditor.getPoseOffset() : { x:0, y:0 });
    const stageX = (CW/2)+(_off.x||0);
    const stageY = (CH*0.48)+(_off.y||0);

    const { worldJoints, tScale, tpivX, tpivY } = FKEngine.compute(angles, stageX, stageY, bob, finalScaleX, finalScaleY, tiltAng);
    // FABRIK IK: aplicar overrides de ángulos si IK está activo
    window._worldJoints = worldJoints;

    // Hit-test data
    window._lastRenderedParts = {};
    window._lastRenderedParts['torso'] = { cx:tpivX, cy:tpivY, r:worldJoints.torso.pw*0.4 };
    RigDefs.FK_ORDER.forEach(id => {
      if (id==='torso') return;
      const j = worldJoints[id]; if (!j) return;
      window._lastRenderedParts[id] = { cx:j.ax, cy:j.ay, r:Math.max(j.pw,j.ph)*0.35, ax:j.ax, ay:j.ay };
    });

    // Shadow
    const shadowY = (CH*0.82)+(_off.y||0);
    const shadowRX = worldJoints.torso.pw*0.55*(0.7+bobRatio*0.3);
    ac.beginPath(); ac.ellipse(stageX,shadowY,shadowRX,shadowRX*0.18,0,0,Math.PI*2);
    ac.fillStyle='rgba(0,0,0,.5)'; ac.fill();

    const _rot = rotOverride != null ? rotOverride : (PoseEditor.getPoseRotation() || 0);
    if (_rot !== 0) { ac.save(); ac.translate(stageX,stageY); ac.rotate(_rot*Math.PI/180); ac.translate(-stageX,-stageY); }

    function drawPart(partId) {
      const sp  = RigState.get(partId);
      const img = RigState.getActiveImg(partId);  // respeta variante activa
      if (!img) return;
      const joint = worldJoints[partId];
      if (!joint) return;
      const { ax,ay,ppx,ppy,pw,ph,rad } = joint;
      const imgX=ax-ppx, imgY=ay-ppy;
      const rotEdit = sp?.editRot || 0;
      const flipH   = !!sp?.flipH;
      const flipV   = !!sp?.flipV;
      const hasEditTransform = rotEdit !== 0 || flipH || flipV;

      if (FFDRenderer.isEnabledForPart(partId) && partId !== 'head') {
        if (hasEditTransform) {
          ac.save();
          ac.translate(ax, ay);
          ac.rotate(rotEdit * Math.PI / 180);
          ac.scale(flipH ? -1 : 1, flipV ? -1 : 1);
          ac.translate(-ax, -ay);
        }
        FFDRenderer.drawPart(ac, partId, joint, img, sp, worldJoints);
        if (hasEditTransform) ac.restore();
      } else {
        ac.save();
        ac.translate(ax,ay);
        ac.rotate(rad + rotEdit * Math.PI / 180);
        if (flipH || flipV) ac.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ac.translate(-ax,-ay);
        ac.drawImage(img, imgX, imgY, pw, ph);
        ac.restore();
      }

      const fi = PoseEditor.getFrozenFrameIdx();
      if (!AnimController.isPlaying() && fi>=0 && PoseEditor.getDragState()?.partId===partId) {
        ac.save(); ac.translate(ax,ay); ac.rotate(rad + rotEdit * Math.PI / 180); ac.scale(flipH ? -1 : 1, flipV ? -1 : 1); ac.translate(-ax,-ay);
        ac.globalAlpha=0.3; ac.fillStyle='#00ffcc'; ac.fillRect(imgX,imgY,pw,ph); ac.globalAlpha=1;
        ac.restore();
      }
    }

    LayerSystem.getOrder().forEach(partId => {
      if (partId === 'torso') {
        const j = worldJoints.torso;
        const torsoSp = RigState.get('torso');
        const torsoRot = torsoSp?.editRot || 0;
        const torsoFlipH = !!torsoSp?.flipH;
        const torsoFlipV = !!torsoSp?.flipV;
        const torsoHasTransform = torsoRot !== 0 || torsoFlipH || torsoFlipV;

        if (FFDRenderer.isEnabled()) {
          if (torsoHasTransform) { ac.save(); _applyPartEditTransform(ac, torsoSp, tpivX, tpivY); }
          FFDRenderer.drawPart(ac, 'torso', j, ts.img, torsoSp, worldJoints);
          if (torsoHasTransform) ac.restore();
        } else {
          ac.save();
          ac.translate(tpivX,tpivY);
          ac.rotate((tiltAng + torsoRot) * Math.PI/180);
          if (torsoFlipH || torsoFlipV) ac.scale(torsoFlipH ? -1 : 1, torsoFlipV ? -1 : 1);
          ac.translate(-tpivX,-tpivY);
          ac.drawImage(RigState.getActiveImg('torso') || ts.img, j.tox, j.toy, j.pw, j.ph);
          ac.restore();
        }
      } else {
        drawPart(partId);

      }
    });

    // Interactive handles when paused
    const fi = PoseEditor.getFrozenFrameIdx();
    if (!AnimController.isPlaying() && fi >= 0) {
      for (const [partId, info] of Object.entries(window._lastRenderedParts)) {
        if (partId==='torso') continue;
        const isDragging = PoseEditor.getDragState()?.partId === partId;
        ac.beginPath(); ac.arc(info.ax, info.ay, isDragging?9:6, 0, Math.PI*2);
        const pColor = RigDefs.getPart(partId)?.color || '#fff';
        ac.strokeStyle=pColor; ac.lineWidth=isDragging?2.5:1.5; ac.stroke();
        ac.fillStyle=pColor+(isDragging?'aa':'44'); ac.fill();
      }
    }

    // Handles de escultura (Fase 3 — correctivos por pose)
    if (!AnimController.isPlaying() && fi >= 0 && FFDRenderer.isSculptMode()) {
      const sculptPart = FFDRenderer.getSculptPart();
      if (sculptPart && window._worldJoints && window._worldJoints[sculptPart]) {
        const mesh = FFDRenderer.getMeshInfo(sculptPart, window._worldJoints[sculptPart], window._worldJoints);
        const dragH = PoseEditor.getSculptDragState();
        for (let ri = 0; ri < mesh.verts.length; ri++) {
          for (let c = 0; c < mesh.verts[ri].length; c++) {
            const v = mesh.verts[ri][c];
            const isDrag = dragH && dragH.ri===ri && dragH.c===c;
            ac.beginPath(); ac.arc(v.cx, v.cy, isDrag?7:4, 0, Math.PI*2);
            ac.strokeStyle = '#ffe45e'; ac.lineWidth = isDrag?2:1;
            ac.fillStyle = isDrag ? 'rgba(255,228,94,.9)' : 'rgba(255,228,94,.35)';
            ac.fill(); ac.stroke();
          }
        }
      }
    }

    if (_rot !== 0) ac.restore();

    // HUD
    const importedActive = (typeof ImportedAnimEditor !== 'undefined' && ImportedAnimEditor.isActive && ImportedAnimEditor.isActive());
    if (AnimController.isPlaying() || importedActive) {
      ac.fillStyle='rgba(0,255,204,.6)'; ac.font='10px Share Tech Mono'; ac.textAlign='center';
      const presetName = importedActive ? ImportedAnimEditor.getName() : KeyframeSystem.getCurrent();
      ac.fillText(`${(presetName||'ANIM').toUpperCase()} · ${(p.speed??2.5).toFixed(1)}hz`, stageX, 18);
      ac.textAlign='left';
    }

    // KF timeline
    const kfs = importedActive ? ImportedAnimEditor.getActiveFrames() : KeyframeSystem.getKeyframes();
    if (kfs.length>1) {
      let tNorm;
      if (importedActive) {
        if (typeof t === 'number') tNorm = t;
        else {
          const idx = ImportedAnimEditor.getCurrentFrameIndex();
          tNorm = (idx >= 0 && idx < kfs.length) ? (kfs[idx].t ?? 0) : 0;
        }
      } else if (typeof t === 'number') {
        const kfDuration = 1.0/Math.max((AnimController.getParams().speed??2.5),0.1);
        tNorm = (t % kfDuration) / kfDuration;
      }
      if (tNorm !== undefined) {
        const tlX=30, tlW=CW-60, tlY=CH-18;
        ac.strokeStyle='rgba(255,255,255,.1)'; ac.lineWidth=2;
        ac.beginPath(); ac.moveTo(tlX,tlY); ac.lineTo(tlX+tlW,tlY); ac.stroke();
        kfs.forEach((kf, ki) => {
          const x = tlX+(kf.t ?? 0)*tlW;
          ac.fillStyle = ki===PoseEditor.getFrozenFrameIdx() ? '#00ffcc' : '#ffcc00';
          ac.fillRect(x-2, tlY-5, 4, 10);
        });
        const playX = tlX+tNorm*tlW;
        ac.fillStyle='rgba(0,255,204,.9)';
        ac.beginPath(); ac.arc(playX,tlY,5,0,Math.PI*2); ac.fill();
      }
    }
  }

  // Wire up anim canvas events
  const animCvsEl = document.getElementById('anim-canvas');
  animCvsEl.addEventListener('mousedown', e => PoseEditor.onMouseDown(e));
  animCvsEl.addEventListener('mousemove', e => PoseEditor.onMouseMove(e));
  animCvsEl.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('mouseup', () => PoseEditor.onMouseUp());

  return { drawAnimFrame, drawFrozenFrame, drawAnimFrameWithParams };
})();



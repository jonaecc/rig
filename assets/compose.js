// RigFlow — compose.js
// Modo COMPOSE: vista ensamblada con drag libre + menú contextual.
// Reemplaza el flujo de pestañas PIVOT / ATTACH por una experiencia
// unificada donde el usuario ve el personaje armado y hace click
// derecho para configurar cada parte.
//
// Interfaz pública:
//   ComposeMode.enable()   — activar (llamado desde UI.setMode)
//   ComposeMode.disable()  — desactivar
//   ComposeMode.redraw()   — redibujar el canvas
//
// ════════════════════════════════════════════════════════════════

const ComposeMode = (() => {

  // ── Constantes canvas ────────────────────────────────────────
  const CW = 600, CH = 640;

  // ── Estado interno ───────────────────────────────────────────
  let _active       = false;
  let _drag         = null;   // { partId, mode: 'move'|'pivot'|'attach', startCX, startCY, origVal }
  let _pendingMode  = null;   // 'pivot' | 'attach' — cursor en espera de click
  let _pendingPart  = null;
  let _hovered      = null;

  const canvas = () => document.getElementById('main-canvas');
  const ctx    = () => canvas().getContext('2d');

  // ── Helpers de coordenadas ───────────────────────────────────
  function _getXY(e) {
    const c = canvas();
    const r = c.getBoundingClientRect();
    return {
      cx: (e.clientX - r.left) * (CW / r.width),
      cy: (e.clientY - r.top)  * (CH / r.height),
    };
  }

  // ── Layout ensamblado (coordenadas de canvas para cada parte) ─
  // Retorna { partId: { ox, oy, dw, dh, tScale, pivCX, pivCY } }
  function _getLayout() {
    const ts = RigState.get('torso');
    if (!ts.img) return null;

    const tsc    = ts.scale || 1.0;
    const baseH  = CH * 0.42;
    const tScale = (baseH / ts.h) * tsc;
    const tdw    = ts.w * tScale;
    const tdh    = ts.h * tScale;
    const stageX = CW / 2;
    const stageY = CH * 0.48;
    const tox    = stageX - tdw / 2;
    const toy    = stageY - tdh * 0.52;
    const tpivCX = ts.pivot ? tox + ts.pivot.x * tScale : stageX;
    const tpivCY = ts.pivot ? toy + ts.pivot.y * tScale : stageY;

    const layout = {
      torso: { ox: tox, oy: toy, dw: tdw, dh: tdh, tScale, tsc, pivCX: tpivCX, pivCY: tpivCY }
    };

    RigDefs.FK_ORDER.forEach(partId => {
      if (partId === 'torso') return;
      const sp  = RigState.get(partId);
      if (!sp.img) return;
      const def = RigDefs.getPart(partId);
      const sc  = sp.scale || 1.0;

      const pw = sp.w * tScale * sc / tsc;
      const ph = sp.h * tScale * sc / tsc;

      const pivOffX = sp.pivot ? sp.pivot.x * tScale * sc / tsc : pw / 2;
      const pivOffY = sp.pivot ? sp.pivot.y * tScale * sc / tsc : 0;

      // Attach point en canvas (donde se ancla a su padre)
      let attachCX, attachCY;
      const parentLayout = layout[def.parent];
      if (!parentLayout) { return; }

      if (sp.attach) {
        attachCX = tox + sp.attach.x * tScale / tsc;
        attachCY = toy + sp.attach.y * tScale / tsc;
      } else {
        // Sin attach definido: usar pivot del padre
        attachCX = parentLayout.pivCX;
        attachCY = parentLayout.pivCY;
      }

      const ox = attachCX - pivOffX;
      const oy = attachCY - pivOffY;

      layout[partId] = {
        ox, oy, dw: pw, dh: ph, tScale, tsc, sc,
        pivCX: attachCX,
        pivCY: attachCY,
        attachCX, attachCY,
      };
    });

    return layout;
  }

  // ── Hit-test: qué parte está bajo el cursor ──────────────────
  function _hitTest(cx, cy, layout) {
    if (!layout) return null;
    // Invertir FK_ORDER para priorizar partes en primer plano
    const order = [...RigDefs.FK_ORDER].reverse();
    for (const partId of order) {
      const l = layout[partId];
      if (!l) continue;
      const s = RigState.get(partId);
      if (!s.img) continue;
      // Bounding box simple
      if (cx >= l.ox && cx <= l.ox + l.dw && cy >= l.oy && cy <= l.oy + l.dh) {
        return partId;
      }
    }
    return null;
  }

  // ── Dibujo principal ─────────────────────────────────────────
  function redraw() {
    if (!_active) return;
    const c = canvas(); const g = ctx();
    g.clearRect(0, 0, CW, CH);

    // Fondo + grid
    g.fillStyle = '#0a0a14'; g.fillRect(0, 0, CW, CH);
    g.strokeStyle = '#1a1a28'; g.lineWidth = 1;
    for (let x = 0; x < CW; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, CH); g.stroke(); }
    for (let y = 0; y < CH; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(CW, y); g.stroke(); }

    const layout = _getLayout();

    // Banner de instrucción
    _drawBanner(g, layout);

    if (!layout) {
      g.fillStyle = '#303050'; g.font = '11px Share Tech Mono';
      g.textAlign = 'center';
      g.fillText('Cargá un PNG desde el panel de partes →', CW / 2, CH / 2);
      g.textAlign = 'left';
      return;
    }

    // Dibujar partes en orden FK
    RigDefs.FK_ORDER.forEach(partId => {
      const l = layout[partId];
      if (!l) return;
      const s   = RigState.get(partId);
      const def = RigDefs.getPart(partId);
      if (!s.img) return;

      const isActive  = partId === App.activePart;
      const isHovered = partId === _hovered;

      g.save();

      // Si está en modo flip, espejamos horizontalmente
      if (s.flip) {
        g.translate(l.ox + l.dw / 2, 0);
        g.scale(-1, 1);
        g.translate(-(l.ox + l.dw / 2), 0);
      }

      // Halo de selección
      if (isActive || isHovered) {
        g.shadowColor  = def.color;
        g.shadowBlur   = isActive ? 18 : 8;
      }

      g.globalAlpha = isActive ? 1.0 : 0.88;
      g.drawImage(s.img, l.ox, l.oy, l.dw, l.dh);

      // Borde selección
      if (isActive) {
        g.shadowBlur = 0;
        g.strokeStyle = def.color + 'cc';
        g.lineWidth   = 1.5;
        g.strokeRect(l.ox + 0.75, l.oy + 0.75, l.dw - 1.5, l.dh - 1.5);
      }

      g.restore();

      // Marcadores pivot / attach
      if (s.pivot && (isActive || isHovered)) {
        _drawMarker(g, l.pivCX, l.pivCY, def.color, 'PIV', isActive);
      }
      if (s.attach && (isActive || isHovered)) {
        _drawAttachMarker(g, l.attachCX, l.attachCY, def.color, isActive);
      }
    });

    // Overlay de modo pending
    if (_pendingMode) {
      const def = RigDefs.getPart(_pendingPart);
      const col = def?.color ?? '#c8ff00';
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fillRect(0, 0, CW, CH);
      const pendingLayout = _getLayout();
      if (pendingLayout?.[_pendingPart]) {
        const l = pendingLayout[_pendingPart];
        const s = RigState.get(_pendingPart);
        // Imagen activa resaltada
        g.drawImage(s.img, l.ox, l.oy, l.dw, l.dh);
        g.strokeStyle = col + 'dd';
        g.lineWidth = 2;
        g.strokeRect(l.ox, l.oy, l.dw, l.dh);
        if (_pendingMode === 'attach' && def.parent) {
          // Para attach: mostrar también la imagen del padre
          const parentLayout = pendingLayout[def.parent];
          if (parentLayout) {
            const ps = RigState.get(def.parent);
            g.globalAlpha = 0.5;
            g.drawImage(ps.img, parentLayout.ox, parentLayout.oy, parentLayout.dw, parentLayout.dh);
            g.globalAlpha = 1;
          }
        }
      }
      const label = _pendingMode === 'pivot' ? '① Hacé clic para marcar el PIVOT de ' + (def?.label ?? '') : '② Hacé clic para marcar el ATTACH de ' + (def?.label ?? '');
      g.fillStyle = 'rgba(0,0,0,0.8)'; g.fillRect(0, 0, CW, 28);
      g.fillStyle = col; g.font = 'bold 10px Share Tech Mono'; g.textAlign = 'center';
      g.fillText(label, CW / 2, 17); g.textAlign = 'left';
      // Hint ESC
      g.fillStyle = 'rgba(232,230,224,0.25)'; g.font = '8px Share Tech Mono';
      g.textAlign = 'center';
      g.fillText('ESC para cancelar', CW / 2, 28); g.textAlign = 'left';
    }
  }

  function _drawBanner(g, layout) {
    if (_pendingMode) return;
    const loaded = RigDefs.PARTS.filter(p => RigState.get(p.id).img).length;
    const pivots = RigDefs.PARTS.filter(p => RigState.get(p.id).pivot).length;
    const attch  = RigDefs.PARTS.filter(p => p.parent !== null && RigState.get(p.id).attach).length;
    const col    = loaded === 0 ? '#444' : (pivots < loaded || attch < loaded - 1) ? '#ffaa44' : '#c8ff00';
    g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(0, 0, CW, 22);
    g.fillStyle = col; g.font = '9px Share Tech Mono'; g.textAlign = 'center';
    g.fillText(`COMPOSE — ${loaded} partes · ${pivots} pivots · ${attch} attach  |  click derecho = opciones`, CW / 2, 14);
    g.textAlign = 'left';
  }

  function _drawMarker(g, px, py, color, label, isActive) {
    const r = isActive ? 7 : 5;
    g.beginPath(); g.arc(px, py, r + 6, 0, Math.PI * 2);
    g.fillStyle = color + '22'; g.fill();
    g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2);
    g.strokeStyle = color; g.lineWidth = isActive ? 2 : 1.5; g.stroke();
    g.fillStyle = color + '99'; g.fill();
    const cs = isActive ? 12 : 8;
    g.strokeStyle = color; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(px - cs, py); g.lineTo(px + cs, py);
    g.moveTo(px, py - cs); g.lineTo(px, py + cs); g.stroke();
    if (isActive && label) {
      g.font = '700 8px Share Tech Mono'; g.fillStyle = color;
      g.fillText(label, px + r + 4, py + 3);
    }
  }

  function _drawAttachMarker(g, px, py, color, isActive) {
    const r = isActive ? 7 : 5;
    g.beginPath();
    g.moveTo(px, py - r - 4); g.lineTo(px + r + 4, py); g.lineTo(px, py + r + 4);
    g.lineTo(px - r - 4, py); g.closePath();
    g.strokeStyle = color; g.lineWidth = isActive ? 2 : 1.5; g.stroke();
    g.fillStyle = color + '66'; g.fill();
    if (isActive) {
      g.font = '700 8px Share Tech Mono'; g.fillStyle = color;
      g.fillText('ATT', px + r + 6, py + 3);
    }
  }

  // ── Menú contextual ──────────────────────────────────────────
  function _showContextMenu(partId, screenX, screenY) {
    _removeContextMenu();
    const def = RigDefs.getPart(partId);
    const s   = RigState.get(partId);
    if (!def || !s.img) return;

    App.setActivePart(partId);

    const menu = document.createElement('div');
    menu.id = 'mf-ctx-menu';
    menu.style.cssText = `
      position:fixed; left:${screenX}px; top:${screenY}px;
      background:#141414; border:1px solid rgba(232,230,224,.18);
      min-width:200px; z-index:99999;
      box-shadow:0 8px 28px rgba(0,0,0,.7);
      font-family:'DM Sans',sans-serif; padding:6px 0;
      animation: mfCtxIn .1s ease;
    `;

    const scale    = Math.round((s.scale || 1) * 100);
    const hasPivot = !!s.pivot;
    const hasAttach = !!s.attach;
    const isRoot   = def.parent === null;
    const currentFlip = !!s.flip;

    const items = [
      // Header
      { type: 'header', label: def.label, color: def.color },
      { type: 'sep' },
      // Pivot
      {
        type: 'item',
        icon: '◎',
        label: hasPivot ? '✓ Punto de Pivote' : '◎ Marcar Punto de Pivote',
        accent: !hasPivot,
        action: () => { _startPending('pivot', partId); }
      },
      // Attach (no para el torso)
      ...(!isRoot ? [{
        type: 'item',
        icon: '◇',
        label: hasAttach ? '✓ Punto de Anclaje' : '◇ Marcar Punto de Anclaje',
        accent: !hasAttach,
        action: () => { _startPending('attach', partId); }
      }] : []),
      { type: 'sep' },
      // Escala
      {
        type: 'slider',
        label: 'ESCALA',
        min: 20, max: 200, value: scale, unit: '%',
        onChange: (v) => {
          RigState.setScale(partId, v / 100);
          UI.buildPartsList();
          redraw();
        }
      },
      // Girar (solo tiene efecto visual en compose, el pivot define la rotación real)
      { type: 'sep' },
      // Invertir / flip
      {
        type: 'item',
        icon: currentFlip ? '⇄' : '⇄',
        label: currentFlip ? '✓ Espejar (activo)' : '⇄ Espejar horizontalmente',
        action: () => {
          s.flip = !s.flip;
          redraw();
          UI.toast((s.flip ? '⇄ ' : '↔ ') + def.label + (s.flip ? ' espejado' : ' normal'));
        }
      },
      { type: 'sep' },
      // Limpiar puntos
      ...(hasPivot ? [{
        type: 'item', icon: '✕', label: 'Limpiar Pivot', danger: true,
        action: () => { RigState.setPivot(partId, null, null); UI.buildPartsList(); UI.updateStatus(); redraw(); UI.toast('Pivot limpiado'); }
      }] : []),
      ...(!isRoot && hasAttach ? [{
        type: 'item', icon: '✕', label: 'Limpiar Attach', danger: true,
        action: () => { RigState.setAttach(partId, null, null); UI.buildPartsList(); UI.updateStatus(); redraw(); UI.toast('Attach limpiado'); }
      }] : []),
    ];

    items.forEach(item => {
      if (item.type === 'sep') {
        const sep = document.createElement('div');
        sep.style.cssText = 'height:1px;background:rgba(232,230,224,.08);margin:4px 0';
        menu.appendChild(sep);
        return;
      }
      if (item.type === 'header') {
        const h = document.createElement('div');
        h.style.cssText = `padding:8px 14px 6px;display:flex;align-items:center;gap:8px`;
        h.innerHTML = `<div style="width:8px;height:8px;border-radius:50%;background:${item.color}"></div>
                       <span style="font-size:.72rem;font-weight:600;color:#e8e6e0">${item.label}</span>`;
        menu.appendChild(h);
        return;
      }
      if (item.type === 'slider') {
        const row = document.createElement('div');
        row.style.cssText = 'padding:6px 14px 10px';
        row.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
            <span style="font-family:'DM Mono',monospace;font-size:.55rem;letter-spacing:1.5px;color:rgba(232,230,224,.4)">${item.label}</span>
            <span id="mf-ctx-scale-val" style="font-family:'DM Mono',monospace;font-size:.62rem;color:#c8ff00">${item.value}${item.unit}</span>
          </div>
          <input type="range" min="${item.min}" max="${item.max}" value="${item.value}"
            style="width:100%;accent-color:#c8ff00;cursor:pointer"
            oninput="document.getElementById('mf-ctx-scale-val').textContent=this.value+'${item.unit}'">`;
        row.querySelector('input').addEventListener('input', e => item.onChange(parseInt(e.target.value)));
        menu.appendChild(row);
        return;
      }
      // item normal
      const btn = document.createElement('button');
      btn.style.cssText = `display:flex;align-items:center;gap:8px;width:100%;padding:7px 14px;background:none;border:none;
        color:${item.danger ? '#fb7185' : item.accent ? '#c8ff00' : 'rgba(232,230,224,.7)'};
        font-family:'DM Sans',sans-serif;font-size:.76rem;cursor:pointer;transition:background .1s;text-align:left`;
      btn.onmouseenter = () => btn.style.background = 'rgba(255,255,255,.05)';
      btn.onmouseleave = () => btn.style.background = 'none';
      btn.innerHTML = `<span style="font-size:.8rem;width:14px;text-align:center;opacity:.7">${item.icon}</span>${item.label}`;
      btn.onclick = () => { _removeContextMenu(); item.action(); };
      menu.appendChild(btn);
    });

    // Estilo de animación de entrada
    const style = document.createElement('style');
    style.textContent = '@keyframes mfCtxIn { from { opacity:0; transform:scale(.96) translateY(-4px) } to { opacity:1; transform:none } }';
    document.head.appendChild(style);

    document.body.appendChild(menu);

    // Ajustar si se sale de la pantalla
    requestAnimationFrame(() => {
      const r = menu.getBoundingClientRect();
      if (r.right  > window.innerWidth)  menu.style.left = (screenX - r.width)  + 'px';
      if (r.bottom > window.innerHeight) menu.style.top  = (screenY - r.height) + 'px';
    });

    // Cerrar al click fuera
    setTimeout(() => {
      document.addEventListener('mousedown', _onOutsideClick, { once: true, capture: true });
    }, 10);
  }

  function _removeContextMenu() {
    const m = document.getElementById('mf-ctx-menu');
    if (m) m.remove();
    document.removeEventListener('mousedown', _onOutsideClick, true);
  }

  function _onOutsideClick(e) {
    const m = document.getElementById('mf-ctx-menu');
    if (m && !m.contains(e.target)) _removeContextMenu();
    else if (m) document.addEventListener('mousedown', _onOutsideClick, { once: true, capture: true });
  }

  // ── Modo pending (click para marcar pivot o attach) ──────────
  function _startPending(mode, partId) {
    _pendingMode = mode;
    _pendingPart = partId;
    canvas().style.cursor = 'crosshair';
    redraw();
    UI.toast(mode === 'pivot' ? '① Hacé clic en el PIVOT de ' + RigDefs.getPart(partId)?.label : '② Hacé clic en el ATTACH de ' + RigDefs.getPart(partId)?.label);
  }

  function _cancelPending() {
    _pendingMode = null;
    _pendingPart = null;
    canvas().style.cursor = 'grab';
    redraw();
  }

  // ── Canvas → coords de imagen para una parte ─────────────────
  function _canvasToPartCoords(cx, cy, layout, partId) {
    const l = layout[partId];
    if (!l) return null;
    const s  = RigState.get(partId);
    // Escalar de canvas a PNG
    const scaleX = l.dw / s.w;
    const scaleY = l.dh / s.h;
    return {
      ix: Math.round((cx - l.ox) / scaleX),
      iy: Math.round((cy - l.oy) / scaleY),
    };
  }

  // ── Event handlers ────────────────────────────────────────────
  function _onMousedown(e) {
    if (!_active) return;
    _removeContextMenu();

    // Click derecho → menú contextual
    if (e.button === 2) {
      e.preventDefault();
      const { cx, cy } = _getXY(e);
      const layout = _getLayout();
      const hit = _hitTest(cx, cy, layout);
      if (hit) _showContextMenu(hit, e.clientX, e.clientY);
      return;
    }

    if (e.button !== 0) return;

    const { cx, cy } = _getXY(e);
    const layout = _getLayout();

    // Si hay modo pending → registrar punto
    if (_pendingMode && layout) {
      const s   = RigState.get(_pendingPart);
      const def = RigDefs.getPart(_pendingPart);

      if (_pendingMode === 'pivot') {
        const coords = _canvasToPartCoords(cx, cy, layout, _pendingPart);
        if (coords && s.img &&
            coords.ix >= 0 && coords.ix <= s.w &&
            coords.iy >= 0 && coords.iy <= s.h) {
          RigState.setPivot(_pendingPart, coords.ix, coords.iy);
          UI.toast(`✓ Pivot ${def.label} → (${coords.ix}, ${coords.iy})`);
          UI.buildPartsList(); UI.updateStatus();
        }
      } else if (_pendingMode === 'attach') {
        // Para attach: clic sobre la imagen del padre
        const parentId = def.parent;
        if (!parentId || !layout[parentId]) return;
        const ps = RigState.get(parentId);
        const parentCoords = _canvasToPartCoords(cx, cy, layout, parentId);
        if (parentCoords && ps.img &&
            parentCoords.ix >= 0 && parentCoords.ix <= ps.w &&
            parentCoords.iy >= 0 && parentCoords.iy <= ps.h) {
          RigState.setAttach(_pendingPart, parentCoords.ix, parentCoords.iy);
          UI.toast(`✓ Attach ${def.label} → (${parentCoords.ix}, ${parentCoords.iy})`);
          UI.buildPartsList(); UI.updateStatus();
        }
      }
      _cancelPending();
      return;
    }

    // Drag normal: mover parte
    const hit = _hitTest(cx, cy, layout);
    if (!hit || !layout?.[hit]) return;

    App.setActivePart(hit);
    const l = layout[hit];
    const s = RigState.get(hit);

    // Guardamos el attach actual (o una referencia al pivot del padre si no tiene)
    const def = RigDefs.getPart(hit);
    const origAttach = s.attach ? { ...s.attach } : null;
    const origPivot  = s.pivot  ? { ...s.pivot  } : null;

    _drag = {
      partId: hit,
      startCX: cx, startCY: cy,
      origAttach, origPivot,
      tScale: l.tScale, tsc: l.tsc, sc: s.scale || 1,
      isRoot: def.parent === null,
    };
    canvas().style.cursor = 'grabbing';
  }

  function _onMousemove(e) {
    if (!_active) return;
    const { cx, cy } = _getXY(e);
    document.getElementById('st-cursor') &&
      (document.getElementById('st-cursor').textContent = `${Math.round(cx)}, ${Math.round(cy)}`);

    if (!_drag) {
      const layout = _getLayout();
      const hit    = _hitTest(cx, cy, layout);
      if (hit !== _hovered) { _hovered = hit; redraw(); }
      if (hit) canvas().style.cursor = _pendingMode ? 'crosshair' : 'grab';
      else     canvas().style.cursor = _pendingMode ? 'crosshair' : 'default';
      return;
    }

    // Mover la parte: actualizar su attach point en coords del padre PNG
    const dx = cx - _drag.startCX;
    const dy = cy - _drag.startCY;

    const s   = RigState.get(_drag.partId);
    const def = RigDefs.getPart(_drag.partId);

    if (_drag.isRoot) {
      // Torso: mover pivot
      if (_drag.origPivot) {
        const dPixX = dx / _drag.tScale;
        const dPixY = dy / _drag.tScale;
        RigState.setPivot(_drag.partId,
          Math.round(_drag.origPivot.x + dPixX),
          Math.round(_drag.origPivot.y + dPixY)
        );
      }
    } else {
      // Hijo: mover su attach point en coords del padre
      if (_drag.origAttach) {
        const dPixX = dx / (_drag.tScale / _drag.tsc);
        const dPixY = dy / (_drag.tScale / _drag.tsc);
        RigState.setAttach(_drag.partId,
          Math.round(_drag.origAttach.x + dPixX),
          Math.round(_drag.origAttach.y + dPixY)
        );
      } else if (_drag.origPivot) {
        // Sin attach: mover pivot de la parte
        const dPixX = dx / (_drag.tScale * _drag.sc / _drag.tsc);
        const dPixY = dy / (_drag.tScale * _drag.sc / _drag.tsc);
        RigState.setPivot(_drag.partId,
          Math.round(_drag.origPivot.x + dPixX),
          Math.round(_drag.origPivot.y + dPixY)
        );
      }
    }
    redraw();
  }

  function _onMouseup() {
    if (!_active || !_drag) return;
    const def = RigDefs.getPart(_drag.partId);
    UI.buildPartsList(); UI.updateStatus();
    _drag = null;
    canvas().style.cursor = 'grab';
  }

  function _onContextmenu(e) {
    if (_active) e.preventDefault();
  }

  function _onKeydown(e) {
    if (!_active) return;
    if (e.key === 'Escape') {
      if (_pendingMode) _cancelPending();
      else _removeContextMenu();
    }
  }

  // ── Enable / Disable ─────────────────────────────────────────
  function enable() {
    _active = true;
    _pendingMode = null;
    _drag = null;
    const c = canvas();
    c.style.cursor = 'grab';
    c.addEventListener('mousedown',  _onMousedown);
    c.addEventListener('mousemove',  _onMousemove);
    c.addEventListener('mouseup',    _onMouseup);
    c.addEventListener('mouseleave', _onMouseup);
    c.addEventListener('contextmenu',_onContextmenu);
    document.addEventListener('keydown', _onKeydown);
    redraw();
  }

  function disable() {
    _active = false;
    _cancelPending();
    _removeContextMenu();
    _drag = null;
    const c = canvas();
    c.style.cursor = 'crosshair';
    c.removeEventListener('mousedown',  _onMousedown);
    c.removeEventListener('mousemove',  _onMousemove);
    c.removeEventListener('mouseup',    _onMouseup);
    c.removeEventListener('mouseleave', _onMouseup);
    c.removeEventListener('contextmenu',_onContextmenu);
    document.removeEventListener('keydown', _onKeydown);
  }

  return { enable, disable, redraw };
})();

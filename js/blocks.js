
// ═══════════════════════════════════════════════════════════
// BLOCKS
// ═══════════════════════════════════════════════════════════
function addBlock() {
  if (selectedChar < 0) { toast('⚠ Seleccioná un personaje primero'); return; }
  wizardCharIdx = selectedChar;
  // Si ya tiene bloques, ofrecer agregar en cadena
  const track = tlTracks[selectedChar];
  const hasBlocks = track && track.blocks.length > 0;
  if (hasBlocks) {
    wizardAskChain(selectedChar);
  } else {
    wizardStep = 2;
    wizardShowBanner(`PASO 2/4 — Mové al personaje "${characters[wizardCharIdx].name}" a su posición de INICIO y luego presioná el botón POSICIONAR ↓`);
  }
}

function deleteSelectedBlock() {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  tlTracks[trackIdx]?.blocks.splice(blockIdx, 1);
  selectedBlock = null;
  selectedChar = -1;
  refreshRightPanel();
  closeBlockPopup();
  drawTracks();
}

function updateSelectedBlock() {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  if (!bl) return;
  const start = parseFloat(document.getElementById('prop-start').value);
  const dur   = parseFloat(document.getElementById('prop-dur').value);
  const dx    = parseFloat(document.getElementById('prop-dest-x').value);
  const dy    = parseFloat(document.getElementById('prop-dest-y').value);
  const sxEl  = document.getElementById('prop-startpos-x');
  const syEl  = document.getElementById('prop-startpos-y');
  const sx    = sxEl ? parseFloat(sxEl.value) : NaN;
  const sy    = syEl ? parseFloat(syEl.value) : NaN;
  if (!isNaN(start)) bl.start  = Math.max(0, start);
  if (!isNaN(dur))   bl.dur    = Math.max(0.1, dur);
  if (!isNaN(dx))    bl.destX  = dx;
  if (!isNaN(dy))    bl.destY  = dy;
  if (!isNaN(sx))  { bl.startX = sx; bl._startX = null; }
  if (!isNaN(sy))  { bl.startY = sy; bl._startY = null; }
  if (isNaN(sx) && isNaN(sy)) { bl._startX = null; bl._startY = null; }
  drawTracks();
}



function setBlockAnim(animName) {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  if (bl) { bl.anim = animName; drawTracks(); _buildAnimList(); }
}

function closeBlockPopup() {
  document.getElementById('block-popup').classList.remove('visible');
}

// ═══════════════════════════════════════════════════════════
// CHAR LIST & ANIM SELECT
// ═══════════════════════════════════════════════════════════
function rebuildCharList() {
  const el = document.getElementById('char-list');
  document.getElementById('char-count').textContent = characters.length;

  // Preservar la sección de biblioteca antes de limpiar
  const libSection = document.getElementById('char-library-section');
  if (libSection) libSection.remove();

  el.innerHTML = '';

  if (characters.length === 0) {
    el.innerHTML = '<div class="empty-hint" id="empty-hint">Importá un personaje<br>desde Nano Rig<br><span style="color:var(--acc);font-size:.6rem">⊕ PERSONAJE</span></div>';
    // Restaurar biblioteca aunque no haya personajes en escena
    if (libSection) el.appendChild(libSection);
    return;
  }

  characters.forEach((ch, i) => {
    const item = document.createElement('div');
    item.className = 'char-item' + (i === selectedChar ? ' selected' : '');

    item.innerHTML = `
      <div class="char-item-name">
        <div class="char-dot" style="background:${ch.color}"></div>
        <span>${ch.name}</span>
      </div>
      <div class="char-item-info">${Object.keys(ch.parts).filter(p => ch.parts[p].img).length} partes · ${ch.animations.length} anims${ch.mouth?.pos ? ' · 👄' : ''}</div>
      <div class="char-item-actions">
        <button class="char-act-btn vis" onclick="event.stopPropagation();toggleCharVisible(${i})" title="${ch.visible?'Ocultar':'Mostrar'}">${ch.visible?'👁':'🚫'}</button>
        <button class="char-act-btn vis" onclick="event.stopPropagation();flipChar(${i})" title="Espejar">↔</button>
        ${ch.mouth?.pos ? `<button class="char-act-btn" id="talk-btn-${i}" onclick="event.stopPropagation();toggleCharTalking(${i})" title="${ch.mouthTalking ? 'Desactivar hablar' : 'Activar hablar'}" style="border-color:${ch.mouthTalking?'#ff6060':'var(--border2)'};color:${ch.mouthTalking?'#ff9999':'var(--muted)'}">${ch.mouthTalking?'💬':'🔇'}</button>` : ''}
        <button class="char-act-btn" onclick="event.stopPropagation();removeChar(${i})" title="Eliminar personaje">✕</button>
      </div>`;

    item.addEventListener('click', () => {
      selectedChar = i;
      selectedBlock = null;
      selectedMedia = null;
      rebuildCharList();
      refreshRightPanel();
      renderScene();
      drawTracks();
      _drawPlayheadOnOverlay?.();
    });

    // Rebuild tl labels too
    el.appendChild(item);
  });

  // Restaurar la sección de biblioteca al final de la lista
  if (libSection) el.appendChild(libSection);

  rebuildTlLabels();
}

function rebuildTlLabels() {
  const el = document.getElementById('tl-labels');
  el.innerHTML = '';
  syncLayerStack();

  // Build rows in layerStack order
  const stack = layerStack.length
    ? layerStack
    : [
        ...characters.map((_,i) => ({ type:'char',  idx:i })),
        ...mediaTracks.map((_,i) => ({ type:'media', idx:i })),
      ];

  stack.forEach((entry, stackIdx) => {
    const row = document.createElement('div');
    // Drag handle — arrastrar para reordenar
    const handle = document.createElement('span');
    handle.className = 'tl-drag-handle';
    handle.textContent = '⠿';
    handle.title = 'Arrastrar para reordenar capa';
    handle.setAttribute('draggable', 'false'); // the row is draggable, not just the handle

    if (entry.type === 'char') {
      const i = entry.idx;
      const ch = characters[i];
      if (!ch) return;
      row.className = 'tl-label-row';
      row.dataset.stackIdx = stackIdx;
      row.dataset.layerType = 'char';
      row.dataset.layerIdx  = i;
      row.draggable = true;
      row.appendChild(handle);
      const dot = document.createElement('div');
      dot.className = 'tl-label-dot';
      dot.style.background = ch.color;
      row.appendChild(dot);
      const name = document.createElement('span');
      name.className = 'tl-label-name';
      name.title = ch.name;
      name.textContent = ch.name;
      row.appendChild(name);
      const addBtn = document.createElement('button');
      addBtn.className = 'tl-add-btn';
      addBtn.title = 'Agregar acción';
      addBtn.textContent = '⊕';
      addBtn.onclick = (e) => { e.stopPropagation(); selectedChar = i; addBlock(); };
      row.appendChild(addBtn);
      row.addEventListener('click', () => {
        selectedChar = i;
        selectedBlock = null;
        rebuildCharList();
        refreshRightPanel();
        renderScene();
        drawTracks();
        _drawPlayheadOnOverlay?.();
      });
    } else {
      const mti = entry.idx;
      const mt = mediaTracks[mti];
      if (!mt) return;
      const cls = mt.type === 'audio' ? 'media-audio' : mt.type === 'video' ? 'media-video' : 'media-image';
      const icon = mt.type === 'audio' ? '🔊' : mt.type === 'video' ? '🎥' : '🖼';
      row.className = 'tl-label-row ' + cls;
      row.dataset.stackIdx = stackIdx;
      row.dataset.layerType = 'media';
      row.dataset.layerIdx  = mti;
      row.draggable = true;
      row.appendChild(handle);
      const iconEl = document.createElement('span');
      iconEl.className = 'media-track-icon';
      iconEl.textContent = icon;
      row.appendChild(iconEl);
      const nameEl = document.createElement('span');
      nameEl.className = 'tl-label-name';
      nameEl.title = mt.name;
      nameEl.style.color = mt.color;
      nameEl.textContent = mt.name;
      row.appendChild(nameEl);
      if (mt.type !== 'audio') {
        const addBtn = document.createElement('button');
        addBtn.className = 'tl-add-btn';
        addBtn.title = 'Agregar bloque';
        addBtn.textContent = '⊕';
        addBtn.onclick = (e) => { e.stopPropagation(); addMediaBlock(mti); };
        row.appendChild(addBtn);
      }
      const delBtn = document.createElement('button');
      delBtn.className = 'tl-add-btn';
      delBtn.style.cssText = 'border-color:var(--acc2);color:var(--acc2);margin-left:2px';
      delBtn.title = 'Eliminar pista';
      delBtn.textContent = '✕';
      delBtn.onclick = (e) => { e.stopPropagation(); removeMediaTrack(mti); };
      row.appendChild(delBtn);
    }

    // ── Drag-to-reorder handlers ──
    row.addEventListener('dragstart', _tlLabelDragStart);
    row.addEventListener('dragover',  _tlLabelDragOver);
    row.addEventListener('dragleave', _tlLabelDragLeave);
    row.addEventListener('drop',      _tlLabelDrop);
    row.addEventListener('dragend',   _tlLabelDragEnd);

    el.appendChild(row);
  });

  updateTrackCanvas();
}

// ─────────────────────────────────────────────────────────
// LAYER DRAG-TO-REORDER (timeline labels)
// ─────────────────────────────────────────────────────────
let _tlDragSrcIdx = -1;  // index in layerStack of row being dragged

function _tlLabelDragStart(e) {
  _tlDragSrcIdx = parseInt(this.dataset.stackIdx);
  this.classList.add('dragging-row');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', _tlDragSrcIdx);
}

function _tlLabelDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  const rows = document.querySelectorAll('#tl-labels .tl-label-row');
  rows.forEach(r => r.classList.remove('drag-over'));
  this.classList.add('drag-over');
}

function _tlLabelDragLeave(e) {
  this.classList.remove('drag-over');
}

function _tlLabelDrop(e) {
  e.preventDefault();
  const destIdx = parseInt(this.dataset.stackIdx);
  if (_tlDragSrcIdx === -1 || destIdx === _tlDragSrcIdx) return;
  // Reorder layerStack
  const moved = layerStack.splice(_tlDragSrcIdx, 1)[0];
  layerStack.splice(destIdx, 0, moved);
  rebuildTlLabels();
  drawTracks();
  sceneDirty = true;
  renderScene();
}

function _tlLabelDragEnd(e) {
  _tlDragSrcIdx = -1;
  document.querySelectorAll('#tl-labels .tl-label-row').forEach(r => {
    r.classList.remove('dragging-row', 'drag-over');
  });
}

// ─────────────────────────────────────────────────────────
// CENTRAL RIGHT-PANEL REFRESH — single source of truth
// ─────────────────────────────────────────────────────────

// ════════════════════════════════════════════════════════════════

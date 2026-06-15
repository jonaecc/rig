
// ═══════════════════════════════════════════════════════════
// CANVAS INTERACTIONS
// ═══════════════════════════════════════════════════════════
function setCanvasMode(mode) {
  canvasMode = mode;
  document.getElementById('mode-pos').classList.toggle('active', mode === 'position');
  document.getElementById('mode-mark').classList.toggle('active', mode === 'mark');
  document.getElementById('canvas-mode-badge').textContent = mode === 'position' ? 'MODO: POSICIONAR' : 'MODO: MARCAR DESTINO';
  sceneCanvas.style.cursor = mode === 'position' ? 'crosshair' : 'cell';
}

// Botón POSICIONAR: si el wizard está en paso 2, captura la posición y avanza
function onPosicionar() {
  if (wizardStep === 2 && wizardCharIdx >= 0) {
    wizardCompleteStep2();
  } else {
    setCanvasMode('position');
  }
}

// Actualizar apariencia del botón POSICIONAR según el estado del wizard
function updateWizardButtonState() {
  const btn = document.getElementById('mode-pos');
  if (wizardStep === 2) {
    btn.style.borderColor = 'var(--acc3)';
    btn.style.color = 'var(--acc3)';
    btn.style.animation = 'pulse-wiz 1s infinite alternate';
  } else {
    btn.style.borderColor = '';
    btn.style.color = '';
    btn.style.animation = '';
  }
}

function charAtPoint(mx, my) {
  // Buscar en orden inverso de Y (los más al frente primero)
  const sorted = characters.map((c,i) => ({c,i})).sort((a,b) => b.c.y - a.c.y);
  for (const {c, i} of sorted) {
    if (!c.visible) continue;
    const ts = c.parts['torso'];
    const baseH = 80;
    const tsc = ts?.scale || 1.0;
    const tScale = ts?.h ? (baseH / ts.h) * tsc * c.scale : 60 * c.scale;
    const tdw = ts?.w ? ts.w * tScale : 40;
    const tdh = ts?.h ? ts.h * tScale : 80;
    if (mx >= c.x - tdw * 0.6 && mx <= c.x + tdw * 0.6 &&
        my >= c.y - tdh * 0.8 && my <= c.y + tdh * 0.2) {
      return i;
    }
  }
  return -1;
}

function onSceneMouseDown(e) {
  const rect = sceneCanvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;

  // ── WIZARD paso 4: esperando clic en canvas para marcar destino ──
  if (wizardStep === 4 && canvasMode === 'mark') {
    wizardCompleteDest(mx, my);
    return;
  }

  // ── NORMAL mark mode (manual, no wizard) ──
  if (canvasMode === 'mark') {
    // Media block destination?
    if (selectedMedia) {
      setMediaBlockDest(mx, my);
      setCanvasMode('position');
      return;
    }
    if (selectedBlock) {
      const { trackIdx, blockIdx } = selectedBlock;
      const block = tlTracks[trackIdx]?.blocks[blockIdx];
      if (block) {
        block.destX = mx; block.destY = my;
        block._startX = null; block._startY = null;
        document.getElementById('prop-dest-x').value = Math.round(mx);
        document.getElementById('prop-dest-y').value = Math.round(my);
        const _sxEl = document.getElementById('prop-startpos-x');
        const _syEl = document.getElementById('prop-startpos-y');
        if (_sxEl && block.startX != null) _sxEl.value = Math.round(block.startX);
        if (_syEl && block.startY != null) _syEl.value = Math.round(block.startY);
        drawTracks();
        toast(`Destino marcado (${Math.round(mx)}, ${Math.round(my)})`);
        setCanvasMode('position');
        return;
      }
    }
    toast('⚠ Seleccioná un bloque en la timeline primero');
    setCanvasMode('position');
    return;
  }

  // Check media images on canvas first (they're on top)
  if (onMediaMouseDown(mx, my)) {
    renderScene();
    return;
  }

  // Durante el paso 2 del wizard, el arrastre debe mover SIEMPRE el personaje
  // del wizard — ignorar charAtPoint para evitar agarrar el personaje equivocado
  // cuando varios están solapados en la posición inicial por defecto.
  const ci = (wizardStep === 2 && wizardCharIdx >= 0)
    ? wizardCharIdx
    : charAtPoint(mx, my);

  if (ci >= 0) {
    // If dragging (held button + move), just select and drag without wizard
    dragging = { charIdx: ci, startX: mx, startY: my, origX: characters[ci].x, origY: characters[ci].y, moved: false };
    selectedChar = ci;
    selectedBlock = null;
    selectedMedia = null;
    rebuildCharList();
    refreshRightPanel();
    sceneDirty = true;
    renderScene();
    drawTracks(); _drawPlayheadOnOverlay?.();
  } else {
    selectedChar = -1;
    selectedBlock = null;
    selectedMedia = null;
    rebuildCharList();
    refreshRightPanel();
    sceneDirty = true;
    renderScene();
    drawTracks(); _drawPlayheadOnOverlay?.();
  }
}

function onSceneMouseMove(e) {
  const rect = sceneCanvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  // Media dragging takes priority
  if (onMediaMouseMove(mx, my)) return;
  if (!dragging) return;
  const dx = mx - dragging.startX, dy = my - dragging.startY;
  if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragging.moved = true;
  if (dragging.moved) {
    characters[dragging.charIdx].x = dragging.origX + dx;
    characters[dragging.charIdx].y = dragging.origY + dy;
    sceneDirty = true;
    renderScene();
  }
}

function onSceneMouseUp(e) {
  onMediaMouseUp();
  wakeIdleLoop();
  if (!dragging) return;
  const ci = dragging.charIdx;
  const moved = dragging.moved;
  dragging = null;

  // Clic simple sin arrastrar → disparar wizard (solo cuando no hay wizard activo)
  if (!moved && ci >= 0 && wizardStep === 0) {
    wizardCharIdx = ci;
    selectedChar = ci;
    rebuildCharList();
    refreshRightPanel();
    drawTracks(); _drawPlayheadOnOverlay?.();

    // Si el personaje ya tiene bloques en el timeline, preguntar si agregar en cadena
    const existingTrack = tlTracks[ci];
    const hasBlocks = existingTrack && existingTrack.blocks.length > 0;
    if (hasBlocks) {
      wizardAskChain(ci);
    } else {
      wizardStep1(ci);
    }
  }
}


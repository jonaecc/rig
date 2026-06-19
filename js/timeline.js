// ═══════════════════════════════════════════════════════════
// TIMELINE RENDER
// ═══════════════════════════════════════════════════════════
function drawRuler() {
  // Dibuja solo la regla estática (sin playhead) — no se llama en cada frame
  const cv = tlRulerCvs, ctx = tlRulerCTX;
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0d0d0f'; ctx.fillRect(0, 0, W, H);

  const step = tlZoom >= 60 ? 0.5 : tlZoom >= 20 ? 1 : 2;
  ctx.fillStyle = 'rgba(232,228,220,.28)'; ctx.font = '9px JetBrains Mono';
  ctx.textAlign = 'left';

  for (let s = 0; s <= tlDuration + step; s += step) {
    const x = s * tlZoom;
    if (x > W + 1) break;
    ctx.strokeStyle = s % 1 === 0 ? '#2a3448' : '#1e1e1e';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    if (s % 1 === 0) {
      ctx.fillStyle = 'rgba(232,228,220,.28)';
      ctx.fillText(s + 's', x + 3, H - 5);
    }
  }
  // Dibujar también el playhead en la regla estática (para el primer render)
  _drawPlayheadOnOverlay();
}

function _drawPlayheadOnOverlay() {
  // Solo mueve la línea del playhead — O(1), sin redibujar regla ni bloques
  if (!tlRulerPhCTX || !tlTracksPhCTX) return;
  const px = playhead * tlZoom;

  // Overlay ruler
  const rW = tlRulerPhCvs.width, rH = tlRulerPhCvs.height || 32;
  tlRulerPhCTX.clearRect(0, 0, rW, rH);
  tlRulerPhCTX.strokeStyle = 'var(--acc)'; tlRulerPhCTX.lineWidth = 2;
  tlRulerPhCTX.beginPath(); tlRulerPhCTX.moveTo(px, 0); tlRulerPhCTX.lineTo(px, rH); tlRulerPhCTX.stroke();
  tlRulerPhCTX.fillStyle = 'var(--acc)';
  tlRulerPhCTX.beginPath(); tlRulerPhCTX.moveTo(px-5, 0); tlRulerPhCTX.lineTo(px+5, 0); tlRulerPhCTX.lineTo(px, 8); tlRulerPhCTX.closePath(); tlRulerPhCTX.fill();

  // Overlay tracks
  const tW = tlTracksPhCvs.width, tH = tlTracksPhCvs.height;
  tlTracksPhCTX.clearRect(0, 0, tW, tH);
  tlTracksPhCTX.strokeStyle = 'rgba(251,191,36,.7)'; tlTracksPhCTX.lineWidth = 1;
  tlTracksPhCTX.beginPath(); tlTracksPhCTX.moveTo(px, 0); tlTracksPhCTX.lineTo(px, tH); tlTracksPhCTX.stroke();
}

function drawTracks() {
  const cv = tlTracksCvs, ctx = tlTracksCTX;
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0d0d0f'; ctx.fillRect(0, 0, W, H);

  const trackH = 36;
  const stack = layerStack.length
    ? layerStack
    : [
        ...characters.map((_,i) => ({ type:'char',  idx:i })),
        ...mediaTracks.map((_,i) => ({ type:'media', idx:i })),
      ];

  stack.forEach((entry, ri) => {
    const ry = ri * trackH;
    ctx.fillStyle = ri % 2 === 0 ? '#0d0d0f' : '#0f0f11';
    ctx.fillRect(0, ry, W, trackH);
    ctx.strokeStyle = '#1e1e1e'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, ry + trackH - 0.5); ctx.lineTo(W, ry + trackH - 0.5); ctx.stroke();

    if (entry.type === 'char') {
      const ci = entry.idx;
      const ch = characters[ci];
      const track = tlTracks[ci];
      if (!ch || !track) return;

      track.blocks.forEach((bl, bi) => {
        const bx = bl.start * tlZoom;
        const bw = Math.max(bl.dur * tlZoom, 8);
        const by = ry + 3;
        const bh = trackH - 6;
        const isSelected = selectedBlock && selectedBlock.trackIdx === ci && selectedBlock.blockIdx === bi;
        ctx.fillStyle = isSelected ? ch.color + '88' : ch.color + '55';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = isSelected ? ch.color : ch.color + 'bb';
        ctx.lineWidth = isSelected ? 2 : 1;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.fillStyle = ch.color;
        ctx.fillRect(bx + bw - 4, by, 4, bh);
        if (bw > 20) {
          ctx.fillStyle = isSelected ? '#fff' : 'rgba(255,255,255,0.92)';
          ctx.font = isSelected ? 'bold 9px JetBrains Mono' : '9px JetBrains Mono';
          ctx.textAlign = 'left';
          const label = bl.anim || 'idle';
          ctx.fillText(label.slice(0, Math.floor(bw / 7)), bx + 4, by + bh * 0.65);
        }
        if (bl.destX != null && bw > 30) {
          ctx.fillStyle = '#fff';
          ctx.font = '9px JetBrains Mono';
          ctx.textAlign = 'right';
          ctx.fillText('→', bx + bw - 8, by + bh * 0.65);
        }
      });
    } else {
      const mti = entry.idx;
      const mtrack = mediaTracks[mti];
      if (!mtrack) return;

      mtrack.blocks.forEach((bl, bi) => {
        const bx = bl.start * tlZoom;
        const bw = Math.max(bl.dur * tlZoom, 8);
        const by = ry + 3;
        const bh = trackH - 6;
        const isSel = selectedMedia && selectedMedia.trackIdx === mti && selectedMedia.blockIdx === bi;
        ctx.fillStyle = isSel ? mtrack.color + '55' : mtrack.color + '33';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = isSel ? mtrack.color : mtrack.color + '88';
        ctx.lineWidth = isSel ? 2 : 1;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.fillStyle = mtrack.color + 'aa';
        ctx.fillRect(bx+bw-4, by, 4, bh);
        if (bw > 14) {
          ctx.fillStyle = isSel ? '#fff' : mtrack.color;
          ctx.font = '9px JetBrains Mono';
          ctx.textAlign = 'left';
          const icon = mtrack.type === 'audio' ? '♪' : mtrack.type === 'video' ? '▶' : '🖼';
          ctx.fillText(icon + ' ' + (mtrack.name.slice(0,Math.max(1,Math.floor(bw/7)-2))), bx+4, by+bh*0.65);
        }
        if (bl.destX != null && bw > 30) {
          ctx.fillStyle = mtrack.color; ctx.textAlign='right';
          ctx.fillText('→', bx+bw-8, by+bh*0.65);
        }
        // Indicador de punto de corte: si este bloque de video está
        // seleccionado y el playhead cae dentro de él, mostrar una línea
        // punteada en el punto exacto donde cortaría "Partir en el playhead".
        if (mtrack.type === 'video' && isSel && playhead > bl.start && playhead < bl.start + bl.dur) {
          const splitX = playhead * tlZoom;
          ctx.save();
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1;
          ctx.setLineDash([2,2]);
          ctx.beginPath();
          ctx.moveTo(splitX, by); ctx.lineTo(splitX, by + bh);
          ctx.stroke();
          ctx.restore();
        }
      });
    }
  });

  // Playhead dibujado en overlay tl-tracks-ph — ver _drawPlayheadOnOverlay()
}

function drawPlayhead() {
  // En playback: solo mover el overlay del playhead (O(1))
  // En cambios estructurales (seekTo, resize): llamar drawRuler()+drawTracks() explícitamente
  _drawPlayheadOnOverlay();
}

// ═══════════════════════════════════════════════════════════
// TIMELINE INTERACTIONS
// ═══════════════════════════════════════════════════════════
function onRulerMouseDown(e) {
  const rect = tlRulerCvs.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  seekTo(mx / tlZoom);
}

function seekTo(secs) {
  playhead = Math.max(0, secs);
  updateTimeDisplay();
  // Reset _startX/_startY de bloques a partir del nuevo playhead para recaptura limpia
  tlTracks.forEach(tr => tr.blocks.forEach(b => {
    if (b.start >= playhead) { b._startX = null; b._startY = null; }
  }));
  // Aplicar posición del timeline al playhead actual
  if (!playing) {
    applyTimelineStateAtPlayhead();
    sceneDirty = true;
    syncBgVideo(playhead);
    syncVideoTracksToPlayhead();
    renderScene();
    drawRuler(); drawTracks();  // redibujo completo al hacer seek
  } else {
    _drawPlayheadOnOverlay();   // durante playback solo el overlay
  }
}

function updateTimeDisplay() {
  const m = Math.floor(playhead / 60);
  const s = Math.floor(playhead % 60);
  const ms = Math.floor((playhead % 1) * 1000);
  document.getElementById('time-display').textContent =
    `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(ms).padStart(3,'0')}`;
}

function onTracksMouseDown(e) {
  const rect = tlTracksCvs.getBoundingClientRect();
  const mx   = e.clientX - rect.left;
  const my   = e.clientY - rect.top;
  const trackH = 36;
  const row    = Math.floor(my / trackH);

  // Resolve row to actual char or media track via layerStack
  const stack = layerStack.length
    ? layerStack
    : [
        ...characters.map((_,i) => ({ type:'char',  idx:i })),
        ...mediaTracks.map((_,i) => ({ type:'media', idx:i })),
      ];
  const entry = stack[row];
  if (!entry) { selectedBlock = null; selectedMedia = null; refreshRightPanel(); drawTracks(); return; }

  if (entry.type === 'media') {
    const mti = entry.idx;
    const mtrack = mediaTracks[mti];
    if (!mtrack) return;
    for (let bi = mtrack.blocks.length - 1; bi >= 0; bi--) {
      const bl = mtrack.blocks[bi];
      const bx = bl.start * tlZoom;
      const bw = Math.max(bl.dur * tlZoom, 8);
      const by = row * trackH + 3;
      const bh = trackH - 6;
      if (mx >= bx && mx <= bx + bw && my >= by && my <= by + bh) {
        selectedMedia = { trackIdx: mti, blockIdx: bi };
        selectedBlock = null;
        selectedChar  = -1;
        refreshRightPanel();
        // Bug fix: la zona de resize son los últimos RESIZE_ZONE px del
        // bloque. Cuando bw es muy chico (bloques cortos tras varios splits,
        // o el mínimo de 8px), esa zona cubría el 100% de la superficie —
        // haciendo IMPOSIBLE hacer click para moverlo, siempre se
        // interpretaba como resize ("bugueado, no se puede desplazar").
        // Ahora el resize solo se activa si el bloque es lo bastante ancho
        // para tener una zona de cuerpo aparte de la de resize; si no,
        // todo el bloque es zona de movimiento.
        const RESIZE_ZONE = 8;
        const canResize = bw > RESIZE_ZONE * 2;
        if (canResize && mx >= bx + bw - RESIZE_ZONE) {
          tlDragging = { type: 'resize', isMed: true, trackIdx: mti, blockIdx: bi, startMX: mx, origDur: bl.dur };
        } else {
          tlDragging = { type: 'move', isMed: true, trackIdx: mti, blockIdx: bi, startMX: mx, origStart: bl.start };
        }
        drawTracks();
        return;
      }
    }
    selectedMedia = null;
    refreshRightPanel();
    drawTracks();
    return;
  }

  // Character row
  const ci = entry.idx;
  if (ci < 0 || ci >= characters.length) return;
  const track = tlTracks[ci];
  if (!track) return;

  for (let bi = track.blocks.length - 1; bi >= 0; bi--) {
    const bl = track.blocks[bi];
    const bx = bl.start * tlZoom;
    const bw = Math.max(bl.dur * tlZoom, 8);
    const by = row * trackH + 3;
    const bh = trackH - 6;

    if (mx >= bx && mx <= bx + bw && my >= by && my <= by + bh) {
      selectedBlock = { trackIdx: ci, blockIdx: bi };
      selectedMedia = null;
      selectedChar  = ci;
      rebuildCharList();
      refreshRightPanel();

      // Bug fix: mismo problema que en los bloques de media — si bw es muy
      // chico, la zona de resize cubriría toda la superficie del bloque.
      const RESIZE_ZONE = 8;
      const canResize = bw > RESIZE_ZONE * 2;
      if (canResize && mx >= bx + bw - RESIZE_ZONE) {
        tlDragging = { type: 'resize', trackIdx: ci, blockIdx: bi, startMX: mx, origDur: bl.dur };
      } else {
        tlDragging = { type: 'move', trackIdx: ci, blockIdx: bi, startMX: mx, origStart: bl.start };
      }
      drawTracks();
      return;
    }
  }

  selectedBlock = null;
  refreshRightPanel();
  drawTracks();
}

function onTracksMouseMove(e) {
  if (!tlDragging) return;
  const rect = tlTracksCvs.getBoundingClientRect();
  const mx   = e.clientX - rect.left;
  const dx   = (mx - tlDragging.startMX) / tlZoom;

  let bl;
  if (tlDragging.isMed) {
    bl = mediaTracks[tlDragging.trackIdx]?.blocks[tlDragging.blockIdx];
  } else {
    bl = tlTracks[tlDragging.trackIdx]?.blocks[tlDragging.blockIdx];
  }
  if (!bl) return;

  if (tlDragging.type === 'move') {
    bl.start = Math.max(0, tlDragging.origStart + dx);
  } else if (tlDragging.type === 'resize') {
    // Bug fix: para video, bl.dur es derivada de (trimOut-trimIn)/speed —
    // no se puede asignar directamente sin romper esa invariante. En su
    // lugar, el resize ajusta trimOut (cuánto contenido del archivo se usa),
    // manteniendo la velocidad fija, y dur se recalcula a partir de eso.
    const isVideoTrack = tlDragging.isMed && mediaTracks[tlDragging.trackIdx]?.type === 'video';
    if (isVideoTrack) {
      const track   = mediaTracks[tlDragging.trackIdx];
      const speed    = bl.speed || 1.0;
      const fileDur  = track.videoEl?.duration || Infinity;
      const trimIn   = bl.trimIn || 0;
      const newDur   = Math.max(0.1, tlDragging.origDur + dx);
      const newTrimOut = Math.min(trimIn + newDur * speed, fileDur);
      bl.trimOut = Math.max(trimIn + 0.05, newTrimOut);
      bl.dur = (bl.trimOut - trimIn) / speed;
    } else {
      bl.dur = Math.max(0.1, tlDragging.origDur + dx);
    }
  }

  // Expand timeline if needed
  const end = bl.start + bl.dur;
  if (end > tlDuration * 0.9) {
    tlDuration = end * 1.2;
    tlZoom = document.getElementById('tl-tracks-wrap').clientWidth / tlDuration;
    updateTrackCanvas();
    document.getElementById('tl-duration-lbl').textContent = Math.ceil(tlDuration) + 's';
  }

  if (tlDragging.isMed) {
    updateMediaBlockProps();
  } else {
    updateBlockProps();
  }
  drawTracks();
  drawRuler();
}

function onTracksMouseUp() { tlDragging = null; }
function onGlobalMouseUp()  { tlDragging = null; dragging = null; }

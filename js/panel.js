// MODULE: ScenePartsPanel
// Acordeón PARTES — selector de variantes por parte del personaje
// ════════════════════════════════════════════════════════════════
const ScenePartsPanel = (() => {
  const SLOT_LABELS  = ['Base', 'Var. 1', 'Var. 2', 'Var. 3'];
  const PART_NAMES   = {
    torso:'TORSO', head:'CABEZA',
    uarm_r:'BRAZO R',  farm_r:'ANTEBR R',
    uarm_l:'BRAZO L',  farm_l:'ANTEBR L',
    thigh_r:'MUSLO R', shin_r:'TIBIA R',
    thigh_l:'MUSLO L', shin_l:'TIBIA L',
  };
  const PART_COLORS  = {
    torso:'var(--acc)', head:'#f472b6',
    uarm_r:'#a78bfa', farm_r:'#7c3aed',
    uarm_l:'#a78bfa', farm_l:'#7c3aed',
    thigh_r:'#fb923c', shin_r:'#ea580c',
    thigh_l:'#fb923c', shin_l:'#ea580c',
  };

  // Construir el panel para el personaje seleccionado
  function build(ch) {
    const noChar    = document.getElementById('parts-no-char');
    const container = document.getElementById('parts-list-container');
    if (!noChar || !container) return;

    if (!ch) {
      noChar.style.display    = '';
      container.style.display = 'none';
      return;
    }
    noChar.style.display    = 'none';
    container.style.display = '';
    container.innerHTML     = '';

    // Orden de dibujo — excluir cabeza (tiene su propio acordeón)
    const order = (ch.layerOrder || Object.keys(ch.parts)).filter(pid => pid !== 'head');

    order.forEach(pid => {
      const sp = ch.parts[pid];
      if (!sp?.img) return;  // parte sin imagen — omitir

      const hasVariants = sp.variants?.some(v => v);
      if (!hasVariants) return;  // sin variantes — omitir (la base es la única opción)

      const activeVar = sp.activeVariant ?? 0;
      const color     = PART_COLORS[pid] || 'var(--muted)';
      const label     = PART_NAMES[pid]  || pid.toUpperCase();

      // Card de la parte
      const card = document.createElement('div');
      card.style.cssText = 'margin-bottom:10px;padding:8px;background:rgba(255,255,255,.03);border:1px solid var(--border);border-radius:2px';

      // Header con nombre
      const hdr = document.createElement('div');
      hdr.style.cssText = `font-size:.52rem;color:${color};font-family:'JetBrains Mono',monospace;letter-spacing:1px;margin-bottom:7px;font-weight:700`;
      hdr.textContent = label;
      card.appendChild(hdr);

      // Grid de thumbnails (4 slots)
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px';

      for (let i = 0; i <= 3; i++) {
        const isBase  = i === 0;
        const slotSrc = isBase ? sp.src : sp.variants?.[i-1]?.src;
        if (!slotSrc && !isBase) continue;  // slot vacío — omitir

        const thumb = document.createElement('div');
        const isActive = activeVar === i;
        thumb.style.cssText = [
          'aspect-ratio:1;border-radius:5px;cursor:pointer;overflow:hidden;',
          'display:flex;flex-direction:column;align-items:center;justify-content:center;',
          `border:2px solid ${isActive ? color : 'var(--border2)'};`,
          `background:${isActive ? color + '22' : 'rgba(255,255,255,.03)'};`,
          'transition:border-color .12s,background .12s;position:relative;',
        ].join('');
        thumb.title = SLOT_LABELS[i] + (isActive ? ' (activa)' : '');

        if (slotSrc) {
          const img = document.createElement('img');
          img.src   = slotSrc;
          img.style.cssText = 'width:100%;height:100%;object-fit:contain;pointer-events:none';
          thumb.appendChild(img);
        }

        // Label debajo
        const lbl = document.createElement('div');
        lbl.textContent = SLOT_LABELS[i];
        lbl.style.cssText = [
          'position:absolute;bottom:0;left:0;right:0;text-align:center;',
          'font-size:.36rem;padding:1px 0;',
          `background:${isActive ? color + 'cc' : 'rgba(0,0,0,.55)'};`,
          `color:${isActive ? '#000' : 'rgba(255,255,255,.7)'};`,
          'pointer-events:none;',
        ].join('');
        thumb.appendChild(lbl);

        // Click → cambiar variante
        const capturedI = i;
        thumb.onclick = () => {
          setCharPartVariant(pid, capturedI);
          build(characters[selectedChar]);  // rebuild con nuevo estado
        };

        grid.appendChild(thumb);
      }

      card.appendChild(grid);
      container.appendChild(card);
    });

    // Si ninguna parte tiene variantes, mostrar mensaje
    if (!container.children.length) {
      container.innerHTML = '<div style="font-size:.48rem;color:var(--muted);line-height:1.6;padding:4px 2px">'
        + 'Este personaje no tiene variantes de partes.<br>'
        + 'Cargalas en la pestaña <b style="color:var(--acc3)">⑤ PARTES</b> del ensamblador.</div>';
    }
  }

  // Abrir el acordeón y hacer build al seleccionar personaje
  function onCharSelect(ch) {
    build(ch);
    // Si tiene variantes, abrir el acordeón automáticamente
    if (ch) {
      const hasAny = Object.entries(ch.parts)
        .filter(([pid]) => pid !== 'head')
        .some(([, sp]) => sp?.variants?.some(v => v));
      if (hasAny) {
        const header = document.querySelector('#acc-parts .acc-header');
        const body   = document.querySelector('#acc-parts .acc-body');
        if (header && body && body.style.display === 'none') {
          accToggle(header);
        }
      }
    }
  }

  return { build, onCharSelect };
})();

function refreshRightPanel() {
  const hasChar      = selectedChar >= 0 && characters[selectedChar];
  const hasCharBlock = !!selectedBlock;
  const hasMedia     = !!selectedMedia;

  // ch accesible en todo el cuerpo de la función:
  // si hay un bloque seleccionado se usa su pista; si no, el personaje activo
  const ch = hasCharBlock
    ? characters[selectedBlock.trackIdx]
    : (hasChar ? characters[selectedChar] : null);

  // section visibility
  const show = id => { const el=document.getElementById(id); if(el) el.style.display=''; };
  const hide = id => { const el=document.getElementById(id); if(el) el.style.display='none'; };

  // char block section
  hasCharBlock ? show('prop-block-section')     : hide('prop-block-section');
  hasCharBlock ? show('prop-anim-section')      : hide('prop-anim-section');
  hasCharBlock ? show('prop-start-pos-section') : hide('prop-start-pos-section');
  hasCharBlock ? show('prop-dest-section')      : hide('prop-dest-section');

  // char scale — show whenever a character is selected
  hasChar ? show('prop-char-scale-section') : hide('prop-char-scale-section');

  // media section
  hasMedia ? show('prop-media-section') : hide('prop-media-section');

  // idle hint
  (!hasChar && !hasCharBlock && !hasMedia) ? show('prop-idle-hint') : hide('prop-idle-hint');

  // fill values
  if (hasCharBlock) {
    const { trackIdx, blockIdx } = selectedBlock;
    const bl = tlTracks[trackIdx]?.blocks[blockIdx];
    if (bl && ch) {
      document.getElementById('prop-char-name').textContent = ch.name;
      document.getElementById('prop-start').value = bl.start.toFixed(2);
      document.getElementById('prop-dur').value   = bl.dur.toFixed(2);
      document.getElementById('prop-dest-x').value = bl.destX != null ? Math.round(bl.destX) : '';
      document.getElementById('prop-dest-y').value = bl.destY != null ? Math.round(bl.destY) : '';
      const sx = bl.startX ?? bl._startX;
      const sy = bl.startY ?? bl._startY;
      document.getElementById('prop-startpos-x').value = sx != null ? Math.round(sx) : '';
      document.getElementById('prop-startpos-y').value = sy != null ? Math.round(sy) : '';
      // Fade de opacidad del bloque
      // Si es null, mostrar el valor heredado del personaje (para que el slider sea intuitivo)
      const charOp = ch.opacity != null ? ch.opacity : 1.0;
      const opS = bl.opacityStart != null ? bl.opacityStart : charOp;
      const opE = bl.opacityEnd   != null ? bl.opacityEnd   : opS;
      const opSel = document.getElementById('prop-block-opStart');
      const opEel = document.getElementById('prop-block-opEnd');
      opSel.value = Math.round(opS * 100);
      opEel.value = Math.round(opE * 100);
      document.getElementById('prop-block-opStart-val').textContent = Math.round(opS * 100) + '%';
      document.getElementById('prop-block-opEnd-val').textContent   = Math.round(opE * 100) + '%';
      // Resaltar si hay fade activo
      const hasFade = bl.opacityStart != null || bl.opacityEnd != null;
      opSel.style.opacity = hasFade ? '1' : '0.55';
      opEel.style.opacity = hasFade ? '1' : '0.55';
      // Scale fade sliders
      const charSc = ch.scale != null ? ch.scale : 1.0;
      const scS = bl.scaleStart != null ? bl.scaleStart : charSc;
      const scE = bl.scaleEnd   != null ? bl.scaleEnd   : scS;
      const scSel = document.getElementById('prop-block-scStart');
      const scEel = document.getElementById('prop-block-scEnd');
      if (scSel) scSel.value = Math.round(scS * 100);
      if (scEel) scEel.value = Math.round(scE * 100);
      if (document.getElementById('prop-block-scStart-val'))
        document.getElementById('prop-block-scStart-val').textContent = Math.round(scS * 100) + '%';
      if (document.getElementById('prop-block-scEnd-val'))
        document.getElementById('prop-block-scEnd-val').textContent   = Math.round(scE * 100) + '%';
      const hasScaleFade = bl.scaleStart != null || bl.scaleEnd != null;
      if (scSel) scSel.style.opacity = hasScaleFade ? '1' : '0.55';
      if (scEel) scEel.style.opacity = hasScaleFade ? '1' : '0.55';
      // Flip + Talk button labels
      _updateBlockFlipBtn(bl, ch);
      _updateBlockTalkBtn(bl, ch);
      // Bob del bloque
      _updateBlockBobUI(bl);

      // Llenar propiedades de animMode
      const modeSelect = document.getElementById('prop-anim-mode');
      const repsInput  = document.getElementById('prop-anim-reps');
      const speedSlider= document.getElementById('prop-anim-speed');
      const repsRow  = document.getElementById('prop-anim-reps-row');
      const speedRow = document.getElementById('prop-anim-speed-row');
      const speedVal = document.getElementById('prop-anim-speed-val');
      if (modeSelect) modeSelect.value = bl.animMode ?? 'loop';
      if (repsInput)  repsInput.value  = (bl.animReps ?? 1.0).toFixed(1);
      if (speedSlider) speedSlider.value = Math.round((bl.animSpeed ?? 2.2) * 100);
      if (speedVal) speedVal.textContent = ((bl.animSpeed ?? 2.2)).toFixed(1) + '×';
      const isReps = (bl.animMode ?? 'loop') === 'reps';
      if (repsRow)  repsRow.style.display = isReps ? '' : 'none';
      if (speedRow) speedRow.style.display = isReps ? 'none' : '';
    }
  }

  if (hasChar) {
    // Hablar + mood panel (headAnim sprites)
    _syncCharTalkMoodPanel(ch);
    // Variantes de partes — acordeón PARTES + sección interna
    _syncVariantsPanel(ch);
    ScenePartsPanel.onCharSelect(ch);

    // Mouth speed slider — only visible if character has mouth (legacy ellipse)
    const mouthSpeedRow = document.getElementById('prop-char-mouthspeed-row');
    if (mouthSpeedRow) {
      const hasMouth = !!(ch.mouth?.pos);
      mouthSpeedRow.style.display = hasMouth ? '' : 'none';
      if (hasMouth) {
        const spd = ch.mouth.speed ?? 2.8;
        const rng = document.getElementById('char-mouthspeed-range');
        const lbl = document.getElementById('char-mouthspeed-val');
        if (rng) rng.value = Math.round(spd * 10);
        if (lbl) lbl.textContent = spd.toFixed(1) + '/s';
      }
    }
  }

  if (hasMedia) _fillMediaProps();

  // anim list
  if (hasCharBlock) _buildAnimList();
}

function _fillMediaProps() {
  if (!selectedMedia) return;
  const { trackIdx, blockIdx } = selectedMedia;
  const track = mediaTracks[trackIdx];
  const bl    = track?.blocks[blockIdx];
  if (!track || !bl) return;
  document.getElementById('prop-media-name').textContent = track.name;
  document.getElementById('prop-media-start').value = bl.start.toFixed(2);
  document.getElementById('prop-media-dur').value   = bl.dur.toFixed(2);
  // Bug fix: para video la duración es derivada (trim/velocidad) — no editable
  // a mano. Para image/audio sigue siendo un campo libre como siempre.
  document.getElementById('prop-media-dur').readOnly = (track.type === 'video');
  document.getElementById('prop-media-dur').title =
    track.type === 'video' ? 'Derivada del recorte y la velocidad — editá esos campos abajo' : '';

  const imgRows   = document.getElementById('prop-media-img-rows');
  const audioRows = document.getElementById('prop-media-audio-rows');
  const videoRows = document.getElementById('prop-media-video-rows');

  // Bug fix: imgRows (posición/destino/escala/opacidad) SOLO aplica a
  // 'image'. Un video de pista siempre se renderiza como fondo completo de
  // la escena — no se posiciona ni escala como un objeto chico, así que
  // estos controles no tienen sentido para video y se ocultan.
  const showImgRows = track.type === 'image';
  imgRows.style.display   = showImgRows ? '' : 'none';
  audioRows.style.display = track.type === 'audio' ? '' : 'none';
  videoRows.style.display = track.type === 'video' ? '' : 'none';

  if (showImgRows) {
    document.getElementById('prop-media-ix').value = Math.round(bl.x || 0);
    document.getElementById('prop-media-iy').value = Math.round(bl.y || 0);
    document.getElementById('prop-media-dx').value = bl.destX != null ? Math.round(bl.destX) : '';
    document.getElementById('prop-media-dy').value = bl.destY != null ? Math.round(bl.destY) : '';
    const sc  = bl.scale      != null ? bl.scale      : 1.0;
    const op  = bl.opacity    != null ? bl.opacity    : 1.0;
    const ope = bl.opacityEnd != null ? bl.opacityEnd : op;
    document.getElementById('prop-media-scale-range').value       = Math.round(sc  * 100);
    document.getElementById('prop-media-scale-val').textContent   = Math.round(sc  * 100) + '%';
    document.getElementById('prop-media-opacity-range').value     = Math.round(op  * 100);
    document.getElementById('prop-media-opacity-val').textContent = Math.round(op  * 100) + '%';
    document.getElementById('prop-media-opacityEnd-range').value     = Math.round(ope * 100);
    document.getElementById('prop-media-opacityEnd-val').textContent = Math.round(ope * 100) + '%';
  }

  if (track.type === 'audio') {
    const vol = bl.volume != null ? bl.volume : 1.0;
    const spd = bl.speed  != null ? bl.speed  : 1.0;
    document.getElementById('prop-audio-volume-range').value    = Math.round(vol * 100);
    document.getElementById('prop-audio-volume-val').textContent = Math.round(vol * 100) + '%';
    document.getElementById('prop-audio-speed-range').value     = Math.round(spd * 100);
    document.getElementById('prop-audio-speed-val').textContent = spd.toFixed(2) + '×';
  }

  if (track.type === 'video') {
    const vol = bl.volume != null ? bl.volume : 1.0;
    const spd = bl.speed  != null ? bl.speed  : 1.0;
    document.getElementById('prop-video-volume-range').value     = Math.round(vol * 100);
    document.getElementById('prop-video-volume-val').textContent = Math.round(vol * 100) + '%';
    document.getElementById('prop-video-speed-range').value      = Math.round(spd * 100);
    document.getElementById('prop-video-speed-val').textContent  = spd.toFixed(2) + '×';

    // Trim — mostrado en segundos DEL ARCHIVO ORIGINAL, no del timeline.
    const fileDur = track.videoEl?.duration || 0;
    const trimIn  = bl.trimIn  || 0;
    const trimOut = bl.trimOut != null ? bl.trimOut : fileDur;
    document.getElementById('prop-video-trimin').value  = trimIn.toFixed(2);
    document.getElementById('prop-video-trimout').value = trimOut.toFixed(2);
    document.getElementById('prop-video-filedur').textContent =
      fileDur ? `de ${fileDur.toFixed(2)}s` : '';
  }
}

function _buildAnimList() {
  const el = document.getElementById('anim-select-list');
  if (!el) return;
  el.innerHTML = '';
  // Use trackIdx from selectedBlock to find the character
  const ch = selectedBlock ? characters[selectedBlock.trackIdx] : characters[selectedChar];
  const currentAnim = selectedBlock
    ? tlTracks[selectedBlock.trackIdx]?.blocks[selectedBlock.blockIdx]?.anim
    : null;
  if (!ch) return;

  const hdr1 = document.createElement('div');
  hdr1.style.cssText = 'font-size:.48rem;color:var(--muted);letter-spacing:2px;margin-bottom:3px';
  hdr1.textContent = 'PREDEFINIDAS';
  el.appendChild(hdr1);

  BUILTIN_PRESETS.forEach(p => {
    const item = document.createElement('div');
    item.className = 'anim-sel-item builtin' + (currentAnim === p ? ' active' : '');
    item.textContent = BUILTIN_LABELS[p];
    item.onclick = () => setBlockAnim(p);
    el.appendChild(item);
  });

  const anims = ch.animations || [];
  if (anims.length > 0) {
    const hdr2 = document.createElement('div');
    hdr2.style.cssText = 'font-size:.48rem;color:var(--muted);letter-spacing:2px;margin:6px 0 3px;border-top:1px solid var(--border);padding-top:5px';
    hdr2.textContent = 'GUARDADAS';
    el.appendChild(hdr2);
    anims.forEach(a => {
      const item = document.createElement('div');
      item.className = 'anim-sel-item saved' + (currentAnim === a.name ? ' active' : '');
      item.textContent = '🎞 ' + a.name;
      item.onclick = () => setBlockAnim(a.name);
      el.appendChild(item);
    });
  }
}

// ── applyAnimModeToBlock — DOM → bloque (inverso de updateBlockProps) ──
// Llamada desde los onchange/oninput del panel de modo de animación.
// Lee los tres controles de modo y los persiste en el bloque seleccionado.
function applyAnimModeToBlock() {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  if (!bl) return;

  const modeSelect  = document.getElementById('prop-anim-mode');
  const speedSlider = document.getElementById('prop-anim-speed');
  const repsInput   = document.getElementById('prop-anim-reps');
  const repsRow     = document.getElementById('prop-anim-reps-row');
  const speedRow    = document.getElementById('prop-anim-speed-row');
  const speedVal    = document.getElementById('prop-anim-speed-val');

  const newMode = modeSelect?.value ?? 'loop';
  bl.animMode = newMode;

  if (newMode === 'reps') {
    const reps = parseFloat(repsInput?.value ?? 1.0);
    if (!isNaN(reps)) bl.animReps = Math.max(0.5, reps);
    if (repsRow)  repsRow.style.display  = '';
    if (speedRow) speedRow.style.display = 'none';
  } else {
    const pct = parseInt(speedSlider?.value ?? 220);
    bl.animSpeed = pct / 100;
    if (speedVal) speedVal.textContent = bl.animSpeed.toFixed(1) + '×';
    if (repsRow)  repsRow.style.display  = 'none';
    if (speedRow) speedRow.style.display = '';
  }

  sceneDirty = true;
  drawTracks();
}

// Legacy aliases so existing call-sites keep working
function rebuildAnimSelectList() { refreshRightPanel(); }
function updateScaleSlider()      { refreshRightPanel(); }
function updateMediaBlockProps()  { refreshRightPanel(); }

// Slider handlers
function onScaleSliderInput(val) {
  if (selectedChar < 0 || !characters[selectedChar]) return;
  const v = Math.max(0.2, +val / 100);
  characters[selectedChar].scale = v;
  const el = document.getElementById('char-scale-val');
  if (el) el.textContent = Math.round(v*100)+'%';
  sceneDirty = true;
  renderScene();
}

function onMediaScaleInput(val) {
  if (!selectedMedia) return;
  const bl = mediaTracks[selectedMedia.trackIdx]?.blocks[selectedMedia.blockIdx];
  if (!bl) return;
  bl.scale = Math.max(0.05, +val / 100);
  document.getElementById('prop-media-scale-val').textContent = val + '%';
  sceneDirty = true;
  renderScene();
}

function onMediaOpacityInput(val) {
  if (!selectedMedia) return;
  const bl = mediaTracks[selectedMedia.trackIdx]?.blocks[selectedMedia.blockIdx];
  if (!bl) return;
  bl.opacity = +val / 100;
  document.getElementById('prop-media-opacity-val').textContent = val + '%';
  sceneDirty = true;
  renderScene();
}

function onMediaOpacityEndInput(val) {
  if (!selectedMedia) return;
  const bl = mediaTracks[selectedMedia.trackIdx]?.blocks[selectedMedia.blockIdx];
  if (!bl) return;
  bl.opacityEnd = +val / 100;
  document.getElementById('prop-media-opacityEnd-val').textContent = val + '%';
  sceneDirty = true;
  renderScene();
}

function onAudioVolumeInput(val) {
  if (!selectedMedia) return;
  const { trackIdx, blockIdx } = selectedMedia;
  const track = mediaTracks[trackIdx];
  const bl    = track?.blocks[blockIdx];
  if (!bl) return;
  bl.volume = +val / 100;
  document.getElementById('prop-audio-volume-val').textContent = val + '%';
  // Apply immediately if this block is currently active
  if (track.audioEl) {
    const active = track.blocks.find(b => playhead >= b.start && playhead < b.start + b.dur);
    if (active === bl) track.audioEl.volume = bl.volume;
  }
}

function onAudioSpeedInput(val) {
  if (!selectedMedia) return;
  const { trackIdx, blockIdx } = selectedMedia;
  const track = mediaTracks[trackIdx];
  const bl    = track?.blocks[blockIdx];
  if (!bl) return;
  bl.speed = +val / 100;
  const label = bl.speed.toFixed(2) + '×';
  document.getElementById('prop-audio-speed-val').textContent = label;
  // Apply immediately if active
  if (track.audioEl) {
    const active = track.blocks.find(b => playhead >= b.start && playhead < b.start + b.dur);
    if (active === bl) track.audioEl.playbackRate = bl.speed;
  }
}

// ── Controles de pista de VIDEO (volumen, velocidad, trim, split) ──
function onVideoVolumeInput(val) {
  if (!selectedMedia) return;
  const { trackIdx, blockIdx } = selectedMedia;
  const track = mediaTracks[trackIdx];
  const bl    = track?.blocks[blockIdx];
  if (!bl) return;
  bl.volume = +val / 100;
  document.getElementById('prop-video-volume-val').textContent = val + '%';
  if (track.videoEl) {
    const active = track.blocks.find(b => playhead >= b.start && playhead < b.start + b.dur);
    if (active === bl) track.videoEl.volume = bl.volume;
  }
}

// Bug fix: recalcula bl.dur a partir del contenido recortado (trimOut-trimIn)
// y la velocidad actual del bloque, y refresca el dibujo del timeline.
// Esto es necesario tanto al cambiar speed como al cambiar trimIn/trimOut —
// antes ninguno de los tres actualizaba el ancho visual del bloque, dejando
// el timeline mostrando una duración que ya no correspondía a la real.
function _recalcVideoBlockDur(track, bl) {
  const fileDur     = track.videoEl?.duration || 0;
  const trimIn      = bl.trimIn  || 0;
  const trimOut     = bl.trimOut != null ? bl.trimOut : fileDur;
  const contentSecs = Math.max(0.05, trimOut - trimIn);
  const speed       = bl.speed || 1.0;
  bl.dur = contentSecs / speed;

  // Si el nuevo ancho excede el timeline visible, expandirlo (mismo patrón
  // que addMediaBlock al crear el bloque).
  if (bl.start + bl.dur > tlDuration * 0.85) {
    tlDuration = (bl.start + bl.dur) * 1.3;
    tlZoom = document.getElementById('tl-tracks-wrap').clientWidth / tlDuration;
    updateTrackCanvas();
    const lbl = document.getElementById('tl-duration-lbl');
    if (lbl) lbl.textContent = Math.ceil(tlDuration) + 's';
  }
  drawRuler();
  drawTracks();
  // Refrescar el campo de duración visible en el panel si está abierto
  const durInput = document.getElementById('prop-media-dur');
  if (durInput) durInput.value = bl.dur.toFixed(2);
}

function onVideoSpeedInput(val) {
  if (!selectedMedia) return;
  const { trackIdx, blockIdx } = selectedMedia;
  const track = mediaTracks[trackIdx];
  const bl    = track?.blocks[blockIdx];
  if (!bl) return;
  bl.speed = +val / 100;
  document.getElementById('prop-video-speed-val').textContent = bl.speed.toFixed(2) + '×';
  if (track.videoEl) {
    const active = track.blocks.find(b => playhead >= b.start && playhead < b.start + b.dur);
    if (active === bl) track.videoEl.playbackRate = bl.speed;
  }
  // Bug fix: antes el ancho del bloque en el timeline no se actualizaba al
  // cambiar la velocidad, mostrando una duración que ya no era la real.
  _recalcVideoBlockDur(track, bl);
}

// Trim-in: ajusta desde qué segundo del ARCHIVO arranca el bloque.
// No puede ser mayor o igual a trimOut, ni negativo.
function onVideoTrimInChange(val) {
  if (!selectedMedia) return;
  const { trackIdx, blockIdx } = selectedMedia;
  const track = mediaTracks[trackIdx];
  const bl    = track?.blocks[blockIdx];
  if (!bl) return;
  const v = parseFloat(val);
  if (isNaN(v)) return;
  const fileDur = track.videoEl?.duration || Infinity;
  const maxIn   = (bl.trimOut != null ? bl.trimOut : fileDur) - 0.05;
  bl.trimIn = Math.max(0, Math.min(v, maxIn));
  document.getElementById('prop-video-trimin').value = bl.trimIn.toFixed(2);
  // Bug fix: el recorte cambia cuánto contenido hay que reproducir, así que
  // también debe recalcular la duración del bloque (antes quedaba fija).
  _recalcVideoBlockDur(track, bl);
  sceneDirty = true;
  renderScene();
}

// Trim-out: ajusta hasta qué segundo del ARCHIVO se reproduce.
// Vaciar el campo vuelve a "hasta el final del archivo" (trimOut=null).
function onVideoTrimOutChange(val) {
  if (!selectedMedia) return;
  const { trackIdx, blockIdx } = selectedMedia;
  const track = mediaTracks[trackIdx];
  const bl    = track?.blocks[blockIdx];
  if (!bl) return;
  const fileDur = track.videoEl?.duration || Infinity;
  if (val === '' || val == null) { bl.trimOut = null; }
  else {
    const v = parseFloat(val);
    if (isNaN(v)) return;
    const minOut = (bl.trimIn || 0) + 0.05;
    bl.trimOut = Math.max(minOut, Math.min(v, fileDur));
  }
  document.getElementById('prop-video-trimout').value =
    (bl.trimOut != null ? bl.trimOut : fileDur).toFixed(2);
  // Bug fix: mismo caso que trimIn — recalcular duración del bloque.
  _recalcVideoBlockDur(track, bl);
  sceneDirty = true;
  renderScene();
}

// Botón "Partir aquí" — divide el bloque seleccionado en el playhead actual.
function onSplitMediaBlockClick() {
  if (!selectedMedia) return;
  const { trackIdx, blockIdx } = selectedMedia;
  const ok = splitMediaBlock(trackIdx, blockIdx, playhead);
  if (ok) refreshRightPanel();
}

function onCharOpacityInput(val) {
  if (selectedChar < 0 || !characters[selectedChar]) return;
  characters[selectedChar].opacity = +val / 100;
  const el = document.getElementById('char-opacity-val');
  if (el) el.textContent = val + '%';
  // Forzar render directo — no pasar por idleLoop que podría interferir
  sceneDirty = false;
  renderScene();
}

// ── Block talking helpers ──
function _updateBlockTalkBtn(bl, ch) {
  const row = document.getElementById('prop-block-talk-row');
  const btn = document.getElementById('prop-block-talk-btn');
  if (!row || !btn) return;
  row.style.display = '';
  // Simple toggle: talking (true/null) vs not talking (false)
  const talking = bl.talking !== false;
  btn.textContent       = talking ? '💬 Hablar' : '🔇 No hablar';
  btn.style.borderColor = talking ? '#ff6060'        : 'var(--border2)';
  btn.style.color       = talking ? '#ff9999'        : 'var(--muted)';
  btn.style.background  = talking ? 'rgba(255,96,96,.08)' : 'var(--card)';
}

function toggleBlockTalking() {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  const ch = characters[trackIdx];
  if (!bl || !ch) return;
  // Simple toggle: hablar (true) ↔ no hablar (false)
  bl.talking = bl.talking === false ? true : false;
  _updateBlockTalkBtn(bl, ch);
  bl._startX = null;
  sceneDirty = true;
  renderScene();
}

// ── Block mood helpers ──
function setBlockMood(mood) {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  if (!bl) return;
  bl.mood = mood; // null = heredar currentMood del personaje
  _updateBlockMoodBtns(bl);
  bl._startX = null;
  sceneDirty = true; renderScene();
}

function _updateBlockMoodBtns(bl) {
  const mood = bl?.mood ?? null;
  const ids = ['inherit','normal','happy','sad','angry','crying'];
  const vals = [null,'normal','happy','sad','angry','crying'];
  ids.forEach((id, i) => {
    const btn = document.getElementById('bmood-' + id);
    if (!btn) return;
    const isActive = vals[i] === mood;
    btn.style.borderColor = isActive ? 'var(--acc2)' : 'var(--border2)';
    btn.style.color       = isActive ? 'var(--acc2)' : 'var(--muted)';
    btn.style.background  = isActive ? 'rgba(251,113,133,.12)' : 'var(--card)';
  });
  // Show/hide mood row only if char has headAnim
  const row = document.getElementById('prop-block-mood-row');
  if (row) {
    const ci = selectedBlock?.trackIdx ?? -1;
    const ch = characters[ci];
    const hasMoods = ch?.headAnim?.sprites && Object.values(ch.headAnim.sprites).some(s => s.some(x => x));
    row.style.display = hasMoods ? 'flex' : 'none';
  }
}

// ── Block flip helpers ──
function _updateBlockFlipBtn(bl, ch) {
  const btn = document.getElementById('prop-block-flip-btn');
  if (!btn) return;
  // flip===true means facing left (flipped), flip===false/null means facing right
  const facingLeft = bl.flip === true;
  btn.textContent   = facingLeft ? '◀ Izquierda' : '▶ Derecha';
  btn.style.borderColor = 'var(--acc)';
  btn.style.color       = 'var(--acc)';
  btn.style.background  = 'rgba(255,120,50,.08)';
}

function toggleBlockFlip() {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  const ch = characters[trackIdx];
  if (!bl || !ch) return;
  // Simple toggle: right (false) ↔ left (true)
  bl.flip = bl.flip !== true;
  _updateBlockFlipBtn(bl, ch);
  bl._startX = null;
  sceneDirty = true;
  renderScene();
}

function onBlockOpacityStartInput(val) {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  if (!bl) return;
  bl.opacityStart = +val / 100;
  // Auto-set opacityEnd to same value if it was still null (first time touching the slider)
  if (bl.opacityEnd === null || bl.opacityEnd === undefined) {
    bl.opacityEnd = bl.opacityStart;
    document.getElementById('prop-block-opEnd').value = val;
    document.getElementById('prop-block-opEnd-val').textContent = val + '%';
  }
  document.getElementById('prop-block-opStart-val').textContent = val + '%';
  document.getElementById('prop-block-opStart').style.opacity = '1';
  document.getElementById('prop-block-opEnd').style.opacity = '1';
  sceneDirty = true;
  renderScene();
}

function onBlockOpacityEndInput(val) {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  if (!bl) return;
  bl.opacityEnd = +val / 100;
  // Auto-set opacityStart to same value if it was still null
  if (bl.opacityStart === null || bl.opacityStart === undefined) {
    bl.opacityStart = bl.opacityEnd;
    document.getElementById('prop-block-opStart').value = val;
    document.getElementById('prop-block-opStart-val').textContent = val + '%';
  }
  document.getElementById('prop-block-opEnd-val').textContent = val + '%';
  document.getElementById('prop-block-opStart').style.opacity = '1';
  document.getElementById('prop-block-opEnd').style.opacity = '1';
  sceneDirty = true;
  renderScene();
}

function clearBlockOpacity() {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  if (!bl) return;
  bl.opacityStart = null;
  bl.opacityEnd   = null;
  // Restore sliders to show inherited char opacity
  const ch = characters[trackIdx];
  const charOp = ch?.opacity != null ? ch.opacity : 1.0;
  const pct = Math.round(charOp * 100);
  document.getElementById('prop-block-opStart').value = pct;
  document.getElementById('prop-block-opEnd').value   = pct;
  document.getElementById('prop-block-opStart-val').textContent = pct + '%';
  document.getElementById('prop-block-opEnd-val').textContent   = pct + '%';
  document.getElementById('prop-block-opStart').style.opacity = '0.55';
  document.getElementById('prop-block-opEnd').style.opacity   = '0.55';
  sceneDirty = true;
  renderScene();
}

function onBlockScaleStartInput(val) {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  if (!bl) return;
  bl.scaleStart = +val / 100;
  if (bl.scaleEnd === null || bl.scaleEnd === undefined) {
    bl.scaleEnd = bl.scaleStart;
    document.getElementById('prop-block-scEnd').value = val;
    document.getElementById('prop-block-scEnd-val').textContent = val + '%';
  }
  document.getElementById('prop-block-scStart-val').textContent = val + '%';
  document.getElementById('prop-block-scStart').style.opacity = '1';
  document.getElementById('prop-block-scEnd').style.opacity = '1';
  sceneDirty = true;
  renderScene();
}

function onBlockScaleEndInput(val) {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  if (!bl) return;
  bl.scaleEnd = +val / 100;
  if (bl.scaleStart === null || bl.scaleStart === undefined) {
    bl.scaleStart = bl.scaleEnd;
    document.getElementById('prop-block-scStart').value = val;
    document.getElementById('prop-block-scStart-val').textContent = val + '%';
  }
  document.getElementById('prop-block-scEnd-val').textContent = val + '%';
  document.getElementById('prop-block-scStart').style.opacity = '1';
  document.getElementById('prop-block-scEnd').style.opacity = '1';
  sceneDirty = true;
  renderScene();
}

function clearBlockScale() {
  if (!selectedBlock) return;
  const { trackIdx, blockIdx } = selectedBlock;
  const bl = tlTracks[trackIdx]?.blocks[blockIdx];
  if (!bl) return;
  bl.scaleStart = null;
  bl.scaleEnd   = null;
  const ch = characters[trackIdx];
  const charSc = ch?.scale != null ? ch.scale : 1.0;
  const pct = Math.round(charSc * 100);
  const scSel = document.getElementById('prop-block-scStart');
  const scEel = document.getElementById('prop-block-scEnd');
  if (scSel) { scSel.value = pct; scSel.style.opacity = '0.55'; }
  if (scEel) { scEel.value = pct; scEel.style.opacity = '0.55'; }
  if (document.getElementById('prop-block-scStart-val'))
    document.getElementById('prop-block-scStart-val').textContent = pct + '%';
  if (document.getElementById('prop-block-scEnd-val'))
    document.getElementById('prop-block-scEnd-val').textContent = pct + '%';
  sceneDirty = true;
  renderScene();
}



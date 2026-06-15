// ═══════════════════════════════════════════════════════════
// MEDIA TRACKS — Audio, PNG, GIF
// ═══════════════════════════════════════════════════════════

function importMediaImages(input) {
  const files = [...input.files];
  files.forEach(async file => {
    const err = await validateFile(file, 'image');
    if (err) { toast('⚠ ' + err); return; }
    const reader = new FileReader();
    reader.onload = e => {
      const src = e.target.result;
      const isGif = file.type === 'image/gif';
      const id = 'media_' + Date.now() + '_' + Math.random().toString(36).slice(2,6);
      const color = MEDIA_COLORS[mediaTracks.length % MEDIA_COLORS.length];
      const track = { id, type: 'image', name: file.name.replace(/\.[^.]+$/,''), color, src, img: null, gifFrames: null, blocks: [] };
      const img = new Image();
      img.onload = () => {
        track.img = img;
        // For GIF: we display the img tag directly (browser animates it)
        // We store natural size
        track.naturalW = img.naturalWidth;
        track.naturalH = img.naturalHeight;
        mediaTracks.push(track);
        syncLayerStack();
        rebuildTlLabels();
        updateTrackCanvas();
        drawTracks();
        toast(`✓ ${track.name} agregado`);
        // Auto-add a default block at playhead position
        addMediaBlock(mediaTracks.length - 1);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
  input.value = '';
}

function importMediaAudio(input) {
  const files = [...input.files];
  files.forEach(file => {
    const reader = new FileReader();
    reader.onload = e => {
      const src = e.target.result;
      const id = 'media_' + Date.now() + '_' + Math.random().toString(36).slice(2,6);
      const color = MEDIA_COLORS[mediaTracks.length % MEDIA_COLORS.length];
      const audio = new Audio(src);
      audio.preload = 'auto';
      const track = { id, type: 'audio', name: file.name.replace(/\.[^.]+$/,''), color, src, audioEl: audio, blocks: [] };
      audio.onloadedmetadata = () => {
        mediaTracks.push(track);
        syncLayerStack();
        rebuildTlLabels();
        updateTrackCanvas();
        drawTracks();
        toast(`✓ ${track.name} cargado (${audio.duration.toFixed(1)}s)`);
        addMediaBlock(mediaTracks.length - 1, audio.duration);
      };
    };
    reader.readAsDataURL(file);
  });
  input.value = '';
}

// Add a default block on the media track
function addMediaBlock(mti, dur) {
  const track = mediaTracks[mti];
  if (!track) return;
  const defaultDur = dur || 3;
  // Find a free start time
  let start = playhead;
  const block = {
    id: 'mbl_' + (++blockCounter),
    start, dur: defaultDur,
    // For image tracks: position/movement
    x: sceneCanvas ? sceneCanvas.width / 2 : 320,
    y: sceneCanvas ? sceneCanvas.height / 2 : 240,
    destX: null, destY: null,
    w: track.naturalW || 200,
    h: track.naturalH || 200,
    opacity: 1.0,
    opacityEnd: 1.0,   // for images: opacity at end of block (interpolated)
    scale: 1.0,
    volume: 1.0,       // for audio
    speed: 1.0,        // for audio (playbackRate)
  };
  track.blocks.push(block);
  // Expand timeline if needed
  if (block.start + block.dur > tlDuration * 0.85) {
    tlDuration = (block.start + block.dur) * 1.3;
    tlZoom = document.getElementById('tl-tracks-wrap').clientWidth / tlDuration;
    updateTrackCanvas();
    document.getElementById('tl-duration-lbl').textContent = Math.ceil(tlDuration) + 's';
  }
  drawRuler();
  drawTracks();
}

// Remove media track
function removeMediaTrack(mti) {
  if (!confirm(`¿Eliminar "${mediaTracks[mti].name}"?`)) return;
  // Stop audio if playing
  const tr = mediaTracks[mti];
  if (tr.type === 'audio' && tr.audioEl) { tr.audioEl.pause(); tr.audioEl.currentTime = 0; }
  // Remove from layerStack first
  layerStack = layerStack.filter(e => !(e.type === 'media' && e.idx === mti));
  layerStack.forEach(e => { if (e.type === 'media' && e.idx > mti) e.idx--; });
  mediaTracks.splice(mti, 1);
  selectedMedia = null;
  rebuildTlLabels();
  updateTrackCanvas();
  drawTracks();
}

// ═══════════════════════════════════════════════════════════
// RENDER MEDIA ON SCENE CANVAS
// Called from renderScene() after characters
// ═══════════════════════════════════════════════════════════
// ─── Internal: render a single image media track at current playhead ───
function _renderOneMediaTrack(ctx, track, mti) {
  track.blocks.forEach((bl, bi) => {
    if (playhead < bl.start || playhead >= bl.start + bl.dur) return;
    if (!track.img) return;
    const prog = Math.min((playhead - bl.start) / bl.dur, 1);
    // Interpolate position
    let ix = bl.x, iy = bl.y;
    if (bl.destX != null && bl.destY != null) {
      ix = bl.x + (bl.destX - bl.x) * prog;
      iy = bl.y + (bl.destY - bl.y) * prog;
    }
    const sc = (bl.scale || 1.0);
    const w = (bl.w || track.naturalW || 200) * sc;
    const h = (bl.h || track.naturalH || 200) * sc;
      // Interpolate opacity from start to end
      const opStart = bl.opacity    != null ? bl.opacity    : 1.0;
      const opEnd   = bl.opacityEnd != null ? bl.opacityEnd : opStart;
      const blAlpha = opStart + (opEnd - opStart) * prog;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, blAlpha));
      ctx.drawImage(track.img, ix - w/2, iy - h/2, w, h);
      // Selection highlight
      const isSel = selectedMedia && mediaTracks[selectedMedia.trackIdx] === track && selectedMedia.blockIdx === bi;
      if (isSel) {
        ctx.globalAlpha = 0.8;
        ctx.strokeStyle = track.color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4,3]);
        ctx.strokeRect(ix - w/2, iy - h/2, w, h);
        ctx.setLineDash([]);
        // Corner handles
        ctx.fillStyle = track.color;
        [[ix-w/2,iy-h/2],[ix+w/2,iy-h/2],[ix-w/2,iy+h/2],[ix+w/2,iy+h/2]].forEach(([hx,hy]) => {
          ctx.fillRect(hx-3,hy-3,6,6);
        });
        // Motion line
        if (bl.destX != null) {
          ctx.strokeStyle = track.color; ctx.lineWidth=1; ctx.setLineDash([4,4]);
          ctx.beginPath(); ctx.moveTo(bl.x, bl.y); ctx.lineTo(bl.destX, bl.destY); ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath(); ctx.arc(bl.destX, bl.destY, 5, 0, Math.PI*2);
          ctx.strokeStyle=track.color; ctx.stroke();
        }
      }
      ctx.restore();
    });
}

// ═══════════════════════════════════════════════════════════
// AUDIO PLAYBACK SYNC
// ═══════════════════════════════════════════════════════════
function syncAudioToPlayhead() {
  mediaTracks.forEach(track => {
    if (track.type !== 'audio' || !track.audioEl) return;
    const audio = track.audioEl;
    const active = track.blocks.find(b => playhead >= b.start && playhead < b.start + b.dur);
    if (active) {
      // Apply per-block volume and speed
      const targetVol  = active.volume != null ? active.volume : 1.0;
      const targetRate = active.speed  != null ? active.speed  : 1.0;
      if (audio.volume       !== targetVol)  audio.volume       = targetVol;
      if (audio.playbackRate !== targetRate) audio.playbackRate = targetRate;

      // offset in the audio source accounts for playback speed
      const offset = (playhead - active.start) * targetRate;
      if (playing) {
        if (audio.paused) {
          audio.currentTime = Math.min(offset, audio.duration || offset);
          audio.play().catch(() => {});
        } else {
          // Resync if drift > 0.25s (scaled by rate)
          const expectedTime = (playhead - active.start) * targetRate;
          if (Math.abs(audio.currentTime - expectedTime) > 0.25) {
            audio.currentTime = Math.min(expectedTime, audio.duration || expectedTime);
          }
        }
      } else {
        audio.pause();
        audio.currentTime = Math.min(offset, audio.duration || offset);
      }
    } else {
      audio.pause();
      audio.volume       = 1.0;
      audio.playbackRate = 1.0;
      if (!playing) audio.currentTime = 0;
    }
  });
}

// Stop all audio
function stopAllAudio() {
  mediaTracks.forEach(track => {
    if (track.type === 'audio' && track.audioEl) {
      track.audioEl.pause();
      track.audioEl.currentTime = 0;
    }
  });
}

// ═══════════════════════════════════════════════════════════
// MEDIA BLOCK PROPERTIES (right panel)
// ═══════════════════════════════════════════════════════════
function applyMediaBlockProps() {
  if (!selectedMedia) return;
  const { trackIdx, blockIdx } = selectedMedia;
  const track = mediaTracks[trackIdx];
  const bl = track?.blocks[blockIdx];
  if (!bl) return;
  const start = parseFloat(document.getElementById('prop-media-start').value);
  const dur   = parseFloat(document.getElementById('prop-media-dur').value);
  if (!isNaN(start)) bl.start = Math.max(0, start);
  if (!isNaN(dur))   bl.dur   = Math.max(0.1, dur);
  if (track.type === 'image') {
    const ix = parseFloat(document.getElementById('prop-media-ix').value);
    const iy = parseFloat(document.getElementById('prop-media-iy').value);
    const dx = parseFloat(document.getElementById('prop-media-dx').value);
    const dy = parseFloat(document.getElementById('prop-media-dy').value);
    if (!isNaN(ix)) bl.x = ix;
    if (!isNaN(iy)) bl.y = iy;
    bl.destX = isNaN(dx) || document.getElementById('prop-media-dx').value==='' ? null : dx;
    bl.destY = isNaN(dy) || document.getElementById('prop-media-dy').value==='' ? null : dy;
  }
  drawTracks();
  sceneDirty = true;
  renderScene();
}

// Mark destination on canvas for selected media block
function setMediaBlockDest(mx, my) {
  if (!selectedMedia) return false;
  const { trackIdx, blockIdx } = selectedMedia;
  const bl = mediaTracks[trackIdx]?.blocks[blockIdx];
  if (!bl) return false;
  bl.destX = mx; bl.destY = my;
  document.getElementById('prop-media-dx').value = Math.round(mx);
  document.getElementById('prop-media-dy').value = Math.round(my);
  drawTracks();
  toast(`Destino media marcado (${Math.round(mx)}, ${Math.round(my)})`);
  return true;
}

// Check if click hit a media image on canvas
function mediaAtPoint(mx, my) {
  for (let mti = mediaTracks.length - 1; mti >= 0; mti--) {
    const track = mediaTracks[mti];
    if (track.type !== 'image') continue;
    track.blocks.forEach((bl, bi) => {
      if (playhead < bl.start || playhead >= bl.start + bl.dur) return;
    });
    for (let bi = track.blocks.length - 1; bi >= 0; bi--) {
      const bl = track.blocks[bi];
      if (playhead < bl.start || playhead >= bl.start + bl.dur) continue;
      const prog = (playhead - bl.start) / bl.dur;
      const ix = bl.destX != null ? bl.x + (bl.destX-bl.x)*prog : bl.x;
      const iy = bl.destY != null ? bl.y + (bl.destY-bl.y)*prog : bl.y;
      const sc = bl.scale || 1.0;
      const w = (bl.w || 200) * sc;
      const h = (bl.h || 200) * sc;
      if (mx >= ix-w/2 && mx <= ix+w/2 && my >= iy-h/2 && my <= iy+h/2) {
        return { trackIdx: mti, blockIdx: bi };
      }
    }
  }
  return null;
}

// Dragging for media images on canvas
let mediaDragging = null;

function onMediaMouseDown(mx, my) {
  const hit = mediaAtPoint(mx, my);
  if (!hit) return false;
  const bl = mediaTracks[hit.trackIdx].blocks[hit.blockIdx];
  selectedMedia = hit;
  selectedBlock = null;
  selectedChar  = -1;
  mediaDragging = { ...hit, startX: mx, startY: my, origX: bl.x, origY: bl.y };
  rebuildCharList();
  refreshRightPanel();
  drawTracks();
  return true;
}

function onMediaMouseMove(mx, my) {
  if (!mediaDragging) return false;
  const bl = mediaTracks[mediaDragging.trackIdx]?.blocks[mediaDragging.blockIdx];
  if (!bl) return false;
  bl.x = mediaDragging.origX + (mx - mediaDragging.startX);
  bl.y = mediaDragging.origY + (my - mediaDragging.startY);
  sceneDirty = true;
  renderScene();
  return true;
}

function onMediaMouseUp() {
  if (mediaDragging) { updateMediaBlockProps(); mediaDragging = null; return true; }
  return false;
}

// ═══════════════════════════════════════════════════════════

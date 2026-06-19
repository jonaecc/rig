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

// Importa un video como PISTA de media en el timeline (no como fondo de escena).
// A diferencia de loadBackgroundVideo, este video se posiciona/escala como una
// imagen y tiene volumen/velocidad propios editables como el audio.
async function importMediaVideo(input) {
  const files = [...input.files];
  for (const file of files) {
    const err = await validateFile(file, 'video');
    if (err) { toast('⚠ ' + err); continue; }

    const id = 'media_' + Date.now() + '_' + Math.random().toString(36).slice(2,6);
    const color = MEDIA_COLORS[mediaTracks.length % MEDIA_COLORS.length];

    // Igual que bgVideo: el archivo NO se serializa como base64 (sería
    // demasiado grande). Usamos Object URL y la guardamos en el track para
    // poder revocarla cuando se elimine la pista (mismo patrón que aplicamos
    // al arreglar el leak de memoria del video de fondo).
    const url = URL.createObjectURL(file);
    const vid = document.createElement('video');
    vid.src = url;
    vid.muted = false;        // el audio del clip se controla por bloque (volume)
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.loop = false;         // el loop de un clip en pista lo controla su bloque, no el elemento

    const track = {
      id, type: 'video', name: file.name.replace(/\.[^.]+$/, ''), color,
      src: null,              // nunca se serializa el archivo en sí
      _objectUrl: url,        // para poder revocarla al eliminar la pista
      videoEl: vid,
      naturalW: 0, naturalH: 0,
      blocks: [],
    };

    await new Promise(resolve => {
      vid.onloadedmetadata = () => {
        track.naturalW = vid.videoWidth  || 200;
        track.naturalH = vid.videoHeight || 200;
        mediaTracks.push(track);
        syncLayerStack();
        rebuildTlLabels();
        updateTrackCanvas();
        drawTracks();
        toast(`✓ ${track.name} cargado (${vid.duration.toFixed(1)}s)`);
        // El bloque por defecto dura lo mismo que el archivo completo
        // (trimIn=0, trimOut=null → todo el clip).
        addMediaBlock(mediaTracks.length - 1, vid.duration);
        resolve();
      };
      vid.onerror = () => {
        URL.revokeObjectURL(url);
        toast(`⚠ No se pudo cargar "${file.name}"`);
        resolve();
      };
    });
  }
  input.value = '';
}

// Add a default block on the media track
function addMediaBlock(mti, dur) {
  const track = mediaTracks[mti];
  if (!track) return;
  const defaultDur = dur || 3;
  // Find a free start time
  let start = playhead;
  const isVideo = track.type === 'video';
  const block = {
    id: 'mbl_' + (++blockCounter),
    start, dur: defaultDur,
    // Posición/movimiento/escala/opacidad SOLO aplican a tracks tipo 'image'.
    // Un video de pista siempre se renderiza como fondo completo (pantalla
    // entera) — no tiene sentido posicionarlo como un objeto chico, así que
    // estos campos quedan sin usar para video (ver render.js / _renderOneMediaTrack).
    x: isVideo ? null : (sceneCanvas ? sceneCanvas.width / 2 : 320),
    y: isVideo ? null : (sceneCanvas ? sceneCanvas.height / 2 : 240),
    destX: null, destY: null,
    w: isVideo ? null : (track.naturalW || 200),
    h: isVideo ? null : (track.naturalH || 200),
    opacity: isVideo ? null : 1.0,
    opacityEnd: isVideo ? null : 1.0,
    scale: isVideo ? null : 1.0,
    volume: 1.0,       // for audio/video
    speed: 1.0,        // for audio/video (playbackRate)
    // Recorte del archivo origen — solo aplica a video.
    // trimIn/trimOut son segundos DENTRO DEL ARCHIVO (no del timeline).
    // trimOut=null significa "hasta el final del archivo".
    trimIn:  isVideo ? 0    : null,
    trimOut: isVideo ? null : null,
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

// Divide un bloque de video en dos en el tiempo `atTime` (absoluto del timeline).
// El primer bloque conserva su trimIn y termina antes; el segundo bloque
// arranca con el trimIn correspondiente al punto exacto del archivo donde
// el primero cortó, preservando continuidad de contenido sin saltos.
function splitMediaBlock(mti, blockIdx, atTime) {
  const track = mediaTracks[mti];
  const bl = track?.blocks[blockIdx];
  if (!track || !bl) return false;
  if (track.type !== 'video') { toast('⚠ Solo se pueden partir bloques de video'); return false; }

  const blEnd = bl.start + bl.dur;
  // El punto de corte debe quedar estrictamente dentro del bloque —
  // si está muy cerca de un extremo, el segundo trozo quedaría con
  // duración casi nula y rompería el slider de propiedades.
  const MIN = 0.1;
  if (atTime <= bl.start + MIN || atTime >= blEnd - MIN) {
    toast('⚠ Elegí un punto de corte dentro del bloque');
    return false;
  }

  const speed = bl.speed || 1.0;
  // Cuántos segundos del ARCHIVO se reprodujeron hasta el punto de corte,
  // considerando la velocidad del bloque.
  const fileSecondsElapsed = (atTime - bl.start) * speed;
  const cutInFile = (bl.trimIn || 0) + fileSecondsElapsed;

  const firstDur  = atTime - bl.start;
  const secondDur = blEnd - atTime;

  // Segundo bloque: copia de propiedades visuales, nuevo start/dur/trimIn.
  const second = {
    ...bl,
    id: 'mbl_' + (++blockCounter),
    start: atTime,
    dur: secondDur,
    trimIn: cutInFile,
    trimOut: bl.trimOut,   // conserva el límite original si lo había
  };

  // Primer bloque: se acorta y su trimOut pasa a ser el punto de corte.
  bl.dur = firstDur;
  bl.trimOut = cutInFile;

  track.blocks.splice(blockIdx + 1, 0, second);
  invalidateBlockCache?.();
  drawTracks();
  drawRuler();
  toast('✓ Bloque partido en dos');
  return true;
}

// Remove media track
function removeMediaTrack(mti) {
  if (!confirm(`¿Eliminar "${mediaTracks[mti].name}"?`)) return;
  const tr = mediaTracks[mti];
  // Stop audio if playing
  if (tr.type === 'audio' && tr.audioEl) { tr.audioEl.pause(); tr.audioEl.currentTime = 0; }
  // Bug fix (mismo patrón aplicado al video de fondo): pausar el <video> y
  // revocar su Object URL para no leakear el archivo en memoria.
  if (tr.type === 'video' && tr.videoEl) {
    tr.videoEl.pause();
    tr.videoEl.src = '';
    if (tr._objectUrl) URL.revokeObjectURL(tr._objectUrl);
  }
  // Remove from layerStack first
  layerStack = layerStack.filter(e => !(e.type === 'media' && e.idx === mti));
  layerStack.forEach(e => { if (e.type === 'media' && e.idx > mti) e.idx--; });
  mediaTracks.splice(mti, 1);
  selectedMedia = null;
  rebuildTlLabels();
  updateTrackCanvas();
  drawTracks();
}

// Elimina un BLOQUE individual de un media track (a diferencia de
// removeMediaTrack, que elimina el track completo con todos sus bloques).
// Usado por la tecla Suprimir/Delete cuando hay un bloque de media
// seleccionado — necesario sobre todo para descartar los trozos no
// deseados que quedan tras partir (split) un video.
function deleteSelectedMediaBlock() {
  if (!selectedMedia) return;
  const { trackIdx, blockIdx } = selectedMedia;
  const track = mediaTracks[trackIdx];
  const bl    = track?.blocks[blockIdx];
  if (!track || !bl) return;

  const wasActive = playhead >= bl.start && playhead < bl.start + bl.dur;

  // Si el bloque eliminado era el activo en el playhead, pausar el
  // audio/video correspondiente para que no siga sonando/reproduciéndose
  // un contenido que ya no existe en el timeline.
  if (wasActive) {
    if (track.type === 'audio' && track.audioEl) track.audioEl.pause();
    if (track.type === 'video' && track.videoEl) track.videoEl.pause();
  }

  track.blocks.splice(blockIdx, 1);
  selectedMedia = null;
  refreshRightPanel?.();
  drawTracks();
  drawRuler();
  sceneDirty = true;
  renderScene();
  toast('🗑 Bloque eliminado');
}

// ═══════════════════════════════════════════════════════════
// RENDER MEDIA ON SCENE CANVAS
// Called from renderScene() after characters
// ═══════════════════════════════════════════════════════════
// ─── Internal: render a single image media track at current playhead ───
// Nota: los tracks tipo 'video' YA NO se dibujan aquí — se renderizan como
// fondo completo de la escena en render.js (junto a bgVideo/bgImage), no
// como un objeto posicionable. Ver _drawActiveVideoTrackBackground().
function _renderOneMediaTrack(ctx, track, mti) {
  if (track.type !== 'image') return;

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

// ─── Busca el bloque de video de pista activo en el playhead actual ───
// Si hay varios tracks de video con un bloque activo simultáneamente, se
// usa el que esté más arriba en layerStack (consistente con el z-order del
// resto de la escena) — el último encontrado en orden de stack gana.
function _getActiveVideoTrackBlock() {
  const stack = layerStack.length
    ? layerStack
    : [
        ...characters.map((_,i) => ({ type:'char',  idx:i })),
        ...mediaTracks.map((_,i) => ({ type:'media', idx:i })),
      ];
  let found = null;
  stack.forEach(entry => {
    if (entry.type !== 'media') return;
    const track = mediaTracks[entry.idx];
    if (!track || track.type !== 'video') return;
    const active = track.blocks.find(b => playhead >= b.start && playhead < b.start + b.dur);
    if (active) found = { track, block: active };
  });
  return found;
}

// ─── Dibuja el video de pista activo como fondo completo de la escena ───
// Llamado desde render.js junto al resto de lógica de fondo (bgVideo/bgImage).
// Reutiliza el mismo patrón de frame-cache anti-parpadeo que ya se usa para
// el video de fondo: si el frame en vivo no está listo (readyState<2
// transitorio), se reusa la última copia válida en vez de no dibujar nada
// (lo que dejaría ver lo que hubiera quedado debajo — gris o el bg anterior).
function _drawActiveVideoTrackBackground(ctx, W, H) {
  const active = _getActiveVideoTrackBlock();
  if (!active) return false;
  const vid = active.track.videoEl;
  if (!vid) return false;

  if (vid.readyState >= 2) {
    if (!vid._frameCache) vid._frameCache = document.createElement('canvas');
    const fc = vid._frameCache;
    if (fc.width !== vid.videoWidth || fc.height !== vid.videoHeight) {
      fc.width  = vid.videoWidth  || 1;
      fc.height = vid.videoHeight || 1;
    }
    fc.getContext('2d').drawImage(vid, 0, 0, fc.width, fc.height);
    ctx.drawImage(vid, 0, 0, W, H);
    return true;
  } else if (vid._frameCache) {
    ctx.drawImage(vid._frameCache, 0, 0, W, H);
    return true;
  }
  return false;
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
// VIDEO TRACK PLAYBACK SYNC (pistas de video en el timeline,
// distinto del video de FONDO que maneja background.js)
// ═══════════════════════════════════════════════════════════
// awaitSeek=true (usado durante export/generateFrames): pausa todos los
// videos activos y devuelve una Promise que se resuelve cuando TODOS los
// frames objetivo ya fueron decodificados (evento 'seeked'), igual patrón
// que syncBgVideo — necesario para que renderScene() capture el frame
// correcto en cada cuadro exportado, no uno a medio decodificar.
function syncVideoTracksToPlayhead(awaitSeek = false) {
  const seekPromises = [];

  mediaTracks.forEach(track => {
    if (track.type !== 'video' || !track.videoEl) return;
    const vid = track.videoEl;
    const active = track.blocks.find(b => playhead >= b.start && playhead < b.start + b.dur);

    if (active) {
      const targetVol  = active.volume != null ? active.volume : 1.0;
      const targetRate = active.speed  != null ? active.speed  : 1.0;
      if (vid.volume       !== targetVol)  vid.volume       = targetVol;
      if (vid.playbackRate !== targetRate) vid.playbackRate = targetRate;

      // currentTime dentro del ARCHIVO: trimIn + tiempo transcurrido del
      // bloque (escalado por velocidad), limitado por trimOut si existe.
      const trimIn  = active.trimIn  || 0;
      const trimOut = active.trimOut != null ? active.trimOut : vid.duration;
      const elapsed = (playhead - active.start) * targetRate;
      const target  = Math.min(trimIn + elapsed, trimOut);

      if (awaitSeek) {
        // Modo render: siempre pausado, siempre esperar el seek exacto.
        vid.pause();
        const delta = Math.abs(vid.currentTime - target);
        if (delta > 0.01) {
          seekPromises.push(new Promise(resolve => {
            let timer;
            const onSeeked = () => {
              clearTimeout(timer);
              vid.removeEventListener('seeked', onSeeked);
              vid.removeEventListener('error', onSeeked);
              resolve();
            };
            vid.addEventListener('seeked', onSeeked, { once: true });
            vid.addEventListener('error', onSeeked, { once: true });
            vid.currentTime = target;
            timer = setTimeout(resolve, 400);
          }));
        }
      } else if (playing) {
        if (vid.paused) {
          vid.currentTime = target;
          vid.play().catch(() => {});
        } else if (Math.abs(vid.currentTime - target) > 0.25) {
          vid.currentTime = target;
        }
        // Si llegó al trimOut antes de que termine el bloque (por velocidad
        // alta), pausar para no seguir reproduciendo más allá del recorte.
        if (vid.currentTime >= trimOut - 0.02) vid.pause();
      } else {
        vid.pause();
        vid.currentTime = target;
      }
    } else {
      vid.pause();
      vid.volume       = 1.0;
      vid.playbackRate = 1.0;
    }
  });

  if (awaitSeek) return Promise.all(seekPromises);
}

// Detiene todas las pistas de video (igual que stopAllAudio)
function stopAllMediaVideos() {
  mediaTracks.forEach(track => {
    if (track.type === 'video' && track.videoEl) {
      track.videoEl.pause();
      track.videoEl.currentTime = track.blocks[0]?.trimIn || 0;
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
  if (!isNaN(start)) bl.start = Math.max(0, start);

  if (track.type === 'video') {
    // Bug fix: la duración de un bloque de video es una DERIVADA de
    // (trimOut-trimIn)/speed, no un valor libre — si se permitiera editarla
    // directamente quedaría inconsistente con el contenido real que se
    // reproduce (el video se cortaría antes de tiempo o se congelaría).
    // El campo prop-media-dur se muestra de solo lectura para video; los
    // únicos caminos válidos para cambiar la duración son trim y velocidad
    // (ver _recalcVideoBlockDur en panel.js).
  } else {
    const dur = parseFloat(document.getElementById('prop-media-dur').value);
    if (!isNaN(dur)) bl.dur = Math.max(0.1, dur);
  }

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

// Check if click hit a media image or video on canvas
// Check if click hit a media image on canvas.
// Bug fix: 'video' ya NO es un objeto posicionable (ver addMediaBlock) —
// siempre se renderiza como fondo completo de la escena, así que no tiene
// x/y/w/h y no puede "clickearse" en un área del canvas. Solo 'image' sigue
// siendo seleccionable de esta forma.
function mediaAtPoint(mx, my) {
  for (let mti = mediaTracks.length - 1; mti >= 0; mti--) {
    const track = mediaTracks[mti];
    if (track.type !== 'image') continue;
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

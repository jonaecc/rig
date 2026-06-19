
// ════════════════════════════════════════════════════════════════
// WEBCODECS RENDERER
// ════════════════════════════════════════════════════════════════

let _renderCancelled = false;

function openRenderModal() {
  const hasWebCodecs = typeof VideoEncoder !== 'undefined';
  const hasMp4Muxer  = typeof Mp4Muxer    !== 'undefined';
  const canDoMp4     = hasWebCodecs && hasMp4Muxer;

  // Si el browser no puede hacer MP4, forzar PNG y deshabilitar la opción
  const fmtSelect = document.getElementById('render-format');
  if (fmtSelect) {
    const mp4Opt = fmtSelect.querySelector('option[value="mp4"]');
    if (mp4Opt) {
      mp4Opt.disabled = !canDoMp4;
      mp4Opt.textContent = canDoMp4 ? 'MP4 / H.264' : 'MP4 / H.264 (no disponible en este browser)';
    }
    if (!canDoMp4) fmtSelect.value = 'png';
  }

  onRenderFormatChange();
  setRenderStatus('Listo para exportar.', 0);
  document.getElementById('render-start-btn').disabled = false;
  document.getElementById('render-modal').classList.add('open');
}

// Actualiza la UI del modal según el formato seleccionado
function onRenderFormatChange() {
  const fmt          = document.getElementById('render-format')?.value ?? 'png';
  const mp4Opts      = document.getElementById('render-mp4-options');
  const pngInfo      = document.getElementById('render-png-info');
  const startBtn     = document.getElementById('render-start-btn');
  const hasWebCodecs = typeof VideoEncoder !== 'undefined';
  const hasMp4Muxer  = typeof Mp4Muxer    !== 'undefined';

  if (mp4Opts) mp4Opts.style.display = fmt === 'mp4' ? '' : 'none';
  if (pngInfo) pngInfo.style.display = fmt === 'png' ? '' : 'none';

  if (fmt === 'mp4') {
    const compatWarn   = document.getElementById('render-compat-warn');
    const mp4MuxWarn   = document.getElementById('render-mp4muxer-warn');
    if (compatWarn)  compatWarn.style.display  = hasWebCodecs ? 'none' : '';
    if (mp4MuxWarn)  mp4MuxWarn.style.display  = (hasWebCodecs && !hasMp4Muxer) ? '' : 'none';
    if (startBtn)    startBtn.textContent       = '▶ EXPORTAR MP4';
  } else {
    if (startBtn)    startBtn.textContent       = '▶ EXPORTAR PNGs (ZIP)';
  }
}

function closeRenderModal() {
  document.getElementById('render-modal').classList.remove('open');
}

function cancelRender() {
  _isRendering = false;
  _renderCancelled = true;
  _isRendering = false;
  setRenderStatus('Cancelado.', 0);
  document.getElementById('render-start-btn').disabled = false;
  closeRenderModal();
}

function setRenderStatus(msg, pct) {
  document.getElementById('render-status').textContent = msg;
  document.getElementById('render-bar').style.width = pct + '%';
}

async function startRender() {
  _isRendering = true;
  const fmt = document.getElementById('render-format')?.value ?? 'png';
  if (fmt === 'mp4' && typeof VideoEncoder !== 'undefined' && typeof Mp4Muxer !== 'undefined') {
    await renderWithWebCodecs();
  } else {
    await renderFallbackZip();
  }
}

// ─────────────────────────────────────────────────────────────
// FRAME GENERATOR — drives animation state frame by frame
// ─────────────────────────────────────────────────────────────
async function* generateFrames(renderFps, totalFrames, outW, outH) {
  const wasPlaying = playing;
  if (wasPlaying) { playing = false; if (animRAF) { cancelAnimationFrame(animRAF); animRAF = null; } }

  // Snapshot current state to restore after render
  const savedPlayhead = playhead;
  const savedStates   = characters.map(ch => ({
    x: ch.x, y: ch.y, flip: ch.flip, mouthTalking: ch.mouthTalking,
    animState: { ...ch.animState, params: { ...ch.animState.params } },
  }));

  // Canvas de exportación — dimensiones exactas de salida, sin DPR
  // Renderizamos DIRECTAMENTE aquí, no copiamos desde sceneCanvas.
  // Copiar sceneCanvas causaba blur porque su tamaño físico incluye
  // el DPR multiplicado (ej: 1600×1200 para un canvas CSS 800×600 en
  // pantalla DPR=2), de modo que drawImage tomaba el canvas completo
  // —incluyendo la zona vacía— y el contenido quedaba comprimido al
  // 50% antes de escalar a la resolución de salida.
  let offscreen, offCtx;
  if (typeof OffscreenCanvas !== 'undefined') {
    offscreen = new OffscreenCanvas(outW, outH);
    offCtx = offscreen.getContext('2d', { willReadFrequently: false, alpha: false });
  } else {
    offscreen = document.createElement('canvas');
    offscreen.width = outW; offscreen.height = outH;
    offCtx = offscreen.getContext('2d', { willReadFrequently: false, alpha: false });
  }
  offCtx.imageSmoothingEnabled = true;
  offCtx.imageSmoothingQuality = 'high';

  // Guardamos el canvas/ctx de escena y los reemplazamos temporalmente
  // para que renderScene() dibuje en el offscreen de exportación.
  // Esto garantiza que todo el pipeline de calidad (escala por transform,
  // imageSmoothingQuality high, etc.) opere a la resolución de salida.
  const _savedCanvas = sceneCanvas;
  const _savedCTX    = sceneCTX;
  // Escala del offscreen: ratio entre salida y tamaño CSS del canvas
  const dpr      = window.devicePixelRatio || 1;
  const cssCW    = sceneCanvas.width  / dpr;
  const cssCH    = sceneCanvas.height / dpr;
  const exportSX = outW / cssCW;   // factor escala horizontal
  const exportSY = outH / cssCH;   // factor escala vertical

  // Apuntar sceneCanvas / sceneCTX al offscreen para la duración del render
  // eslint-disable-next-line no-global-assign
  sceneCanvas = offscreen;
  // eslint-disable-next-line no-global-assign
  sceneCTX    = offCtx;
  // Aplicar transform equivalente al setTransform(dpr) del canvas real,
  // pero escalado a la resolución de salida (sin DPR — el offscreen ya
  // tiene las dimensiones físicas finales exactas).
  offCtx.setTransform(exportSX, 0, 0, exportSY, 0, 0);

  for (let fi = 0; fi < totalFrames; fi++) {
    if (_renderCancelled) break;
    const t = fi / renderFps;
    playhead = t;

    // Resolve each character state at time t
    characters.forEach((ch, ci) => {
      const track = tlTracks[ci];
      if (!track) { ch.animState.t = t; return; }
      const sorted = [...track.blocks].sort((a, b) => a.start - b.start);
      const active = sorted.find(b => t >= b.start && t < b.start + b.dur);
      if (active) {
        const prev  = sorted.slice().reverse().find(b => b.start + b.dur <= active.start);
        const sx    = active.startX ?? prev?.destX ?? savedStates[ci].x;
        const sy    = active.startY ?? prev?.destY ?? savedStates[ci].y;

        // Flip + talking
        if (active.flip    != null) ch.flip         = active.flip;
        else                        ch.flip         = savedStates[ci].flip;
        if (active.talking != null) ch.mouthTalking = active.talking;
        else                        ch.mouthTalking = false;
        
        // Animation (t relative to block start) MUST be evaluated first for root motion
        const tRel  = t - active.start;
        const aname = active.anim || 'idle';
        const saved = ch.animations.find(a => a.name === aname);
        if (saved) {
          const rawKfs = (saved.keyframes && saved.keyframes.length >= 2) ? saved.keyframes : null;
          if (rawKfs && !saved._normalizedKFs) saved._normalizedKFs = normalizeKFs(rawKfs);
          const kfs = saved._normalizedKFs ?? null;
          ch.animState = { preset: aname, basePreset: saved.preset || 'walk', t: tRel, params: saved.params || PRESETS[saved.preset] || PRESETS['walk'], keyframes: kfs };
        } else if (PRESETS[aname]) {
          ch.animState = { preset: aname, basePreset: aname, t: tRel, params: PRESETS[aname], keyframes: null };
        } else {
          ch.animState.t = tRel;
          ch.animState.keyframes = null;
        }

        // Position
        if (active.destX != null) {
          const prog = Math.min((t - active.start) / active.dur, 1);
          const rm = calcRootMotion(ch, active, prog, sx, sy);
          ch.x = rm.rx;
          ch.y = rm.ry;
        } else { ch.x = sx; ch.y = sy; }
      } else {
        // Between blocks or before first
        const prev = sorted.slice().reverse().find(b => b.start + b.dur <= t);
        if (prev) {
          if (prev.destX  != null) { ch.x = prev.destX; ch.y = prev.destY; }
          if (prev.flip   != null)  ch.flip         = prev.flip;
          if (prev.talking!= null)  ch.mouthTalking = prev.talking;
          else                      ch.mouthTalking = false;
        } else {
          ch.x = savedStates[ci].x; ch.y = savedStates[ci].y;
          ch.flip = savedStates[ci].flip; ch.mouthTalking = false;
        }
        ch.animState = { preset: 'idle', basePreset: 'idle', t, params: PRESETS['idle'] };
      }
    });

    sceneDirty = true;
    await syncBgVideo(playhead, true);
    await syncVideoTracksToPlayhead(true);
    renderScene();   // dibuja directo en offCtx/offscreen via sceneCanvas swap
    yield offscreen;

    if (fi % 8 === 0) await new Promise(r => setTimeout(r, 0));
  }

  // Restaurar canvas/ctx de escena al original
  // eslint-disable-next-line no-global-assign
  sceneCanvas = _savedCanvas;
  // eslint-disable-next-line no-global-assign
  sceneCTX    = _savedCTX;

  // Restore
  playhead = savedPlayhead;
  characters.forEach((ch, ci) => {
    ch.x = savedStates[ci].x; ch.y = savedStates[ci].y;
    ch.flip = savedStates[ci].flip; ch.mouthTalking = savedStates[ci].mouthTalking;
    ch.animState = savedStates[ci].animState;
  });
  applyTimelineStateAtPlayhead();
  sceneDirty = true;
  renderScene();
  _drawPlayheadOnOverlay?.();
  if (!idleRAF) idleRAF = requestAnimationFrame(idleLoop);
}

// ─────────────────────────────────────────────────────────────
// PATH A: WebCodecs → H.264 → MP4
// ─────────────────────────────────────────────────────────────
async function renderWithWebCodecs() {
  _renderCancelled = false;
  document.getElementById('render-start-btn').disabled = true;
  setRenderStatus('Iniciando encoder…', 0);

  const [outW, outH] = document.getElementById('render-res').value.split('x').map(Number);
  const renderFps    = parseInt(document.getElementById('render-fps').value);
  const bitrate      = parseInt(document.getElementById('render-bitrate').value);
  const duration     = getMaxBlockEnd() || tlDuration;
  const totalFrames  = Math.ceil(duration * renderFps);
  const frameDurUs   = Math.round(1_000_000 / renderFps);

  const { Muxer, ArrayBufferTarget } = Mp4Muxer;
  const target = new ArrayBufferTarget();
  const muxer  = new Muxer({
    target,
    video: { codec: 'avc', width: outW, height: outH },
    fastStart: 'in-memory',
  });

  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error:  e => setRenderStatus('❌ Error encoder: ' + e.message, 0),
  });
  // H.264 High Profile (avc1.640028):
  // - Desactiva el deblock filter agresivo de Baseline que borroneaba líneas finas
  // - Admite B-frames para mejor compresión al mismo bitrate
  // - Compatible con todos los reproductores modernos
  // avc1.PPCCLL → PP=64 (High), CC=00 (constraints), LL=28 (level 4.0 = hasta 1080p30)
  encoder.configure({
    codec:        'avc1.640028',
    width:        outW,
    height:       outH,
    bitrate,
    framerate:    renderFps,
    latencyMode:  'quality',
  });

  let fi = 0;
  for await (const offscreen of generateFrames(renderFps, totalFrames, outW, outH)) {
    if (_renderCancelled) break;
    const bmp        = await createImageBitmap(offscreen);
    const videoFrame = new VideoFrame(bmp, { timestamp: fi * frameDurUs, duration: frameDurUs });
    encoder.encode(videoFrame, { keyFrame: fi % renderFps === 0 });  // keyframe every 1s
    videoFrame.close(); bmp.close();
    fi++;
    setRenderStatus(`Renderizando ${fi} / ${totalFrames} frames…`, Math.round(fi / totalFrames * 90));
  }

  if (_renderCancelled) { _isRendering = false; encoder.close(); document.getElementById('render-start-btn').disabled = false; return; }

  setRenderStatus('Finalizando…', 94);
  await encoder.flush();
  encoder.close();
  muxer.finalize();

  const blob = new Blob([target.buffer], { type: 'video/mp4' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a'); a.href = url; a.download = 'animacion.mp4'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  setRenderStatus(`✅ ${fi} frames @ ${renderFps}fps (${outW}×${outH})`, 100);
  _isRendering = false;
  document.getElementById('render-start-btn').disabled = false;
  toast('✅ Video exportado');
}

// ─────────────────────────────────────────────────────────────
// PATH B: Fallback PNG ZIP (Firefox / Safari)
// ─────────────────────────────────────────────────────────────
async function renderFallbackZip() {
  _renderCancelled = false;
  document.getElementById('render-start-btn').disabled = true;
  const [outW, outH] = document.getElementById('render-res').value.split('x').map(Number);
  const renderFps    = parseInt(document.getElementById('render-fps').value);
  const duration     = getMaxBlockEnd() || tlDuration;
  const totalFrames  = Math.ceil(duration * renderFps);
  const hasJSZip     = typeof JSZip !== 'undefined';
  const zip          = hasJSZip ? new JSZip() : null;
  setRenderStatus(`Exportando ${totalFrames} frames…`, 0);
  let fi = 0;
  for await (const offscreen of generateFrames(renderFps, totalFrames, outW, outH)) {
    if (_renderCancelled) break;
    const blob = await new Promise(r => offscreen.toBlob(r, 'image/png'));
    if (zip) zip.file(`frame_${String(fi).padStart(6,'0')}.png`, blob);
    fi++;
    setRenderStatus(`Frame ${fi} / ${totalFrames}…`, Math.round(fi / totalFrames * 85));
  }
  if (!_renderCancelled && zip) {
    setRenderStatus('Comprimiendo ZIP…', 90);
    const content = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(content);
    const a = document.createElement('a'); a.href = url; a.download = 'frames.zip'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setRenderStatus(`✅ ${fi} frames exportados`, 100);
    toast('✅ Frames exportados');
  }
  _isRendering = false;
  document.getElementById('render-start-btn').disabled = false;
}

// ── TOAST ──
// toastTimer movido arriba
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

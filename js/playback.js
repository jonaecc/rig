
function stopPlayback() {
  if (!playing && playhead === 0) return;

  // Kill BOTH loops immediately — complete stop
  playing = false;
  if (animRAF) { cancelAnimationFrame(animRAF); animRAF = null; }
  if (idleRAF) { cancelAnimationFrame(idleRAF); idleRAF = null; }

  document.getElementById('play-btn').textContent = '▶';

  characters.forEach(ch => {
    if (ch._playOriginX != null) {
      ch.x    = ch._playOriginX;
      ch.y    = ch._playOriginY;
      ch.flip = ch._playOriginFlip !== undefined ? ch._playOriginFlip : ch.flip;
    }
    ch._playOriginX    = null;
    ch._playOriginY    = null;
    ch._playOriginFlip = undefined;
    ch.mouthTalking    = false;
    // Freeze to idle — keep t running so mouth animation stays alive
    ch.animState = { preset: 'idle', basePreset: 'idle', t: ch.animState.t,
                     params: { ...PRESETS['idle'], bob: 0, arm: 0, leg: 0 } };
  });

  tlTracks.forEach(track => {
    if (track) track.blocks.forEach(b => { b._startX = null; b._startY = null; b._liveEndX = null; b._liveEndY = null; });
  });

  stopAllAudio();
  stopAllMediaVideos();
  if (bgVideo) { bgVideo.pause(); bgVideo.currentTime = 0; }
  playhead = 0;
  invalidateBlockCache();
  updateTimeDisplay();
  sceneDirty = true;
  renderScene();
  _drawPlayheadOnOverlay?.();
  // idleLoop NOT restarted — fully static until user interacts
}

// Aplica al canvas la posición y animación que corresponde al playhead actual
// (para preview estático cuando está pausado o en idle)
function applyTimelineStateAtPlayhead() {
  // Capturar posición ORIGINAL de cada personaje ANTES de mutar ninguno.
  // Esto evita que el fallback de un personaje lea la posición ya modificada
  // por el personaje anterior en el mismo forEach, haciendo que todos
  // "arranquen desde el mismo punto" cuando falta startX/startY en el bloque.
  const _preX    = characters.map(ch => ch._playOriginX    ?? ch.x);
  const _preY    = characters.map(ch => ch._playOriginY    ?? ch.y);
  const _preFlip = characters.map(ch => ch._playOriginFlip !== undefined ? ch._playOriginFlip : ch.flip);

  characters.forEach((ch, ci) => {
    const track = tlTracks[ci];
    if (!track) return;

    const sortedBlocks = getSortedBlocks(ci);  // usa caché — O(1) en lugar de O(n log n)
    const active = sortedBlocks.find(b => playhead >= b.start && playhead < b.start + b.dur);

    if (active) {
      // === BLOQUE ACTIVO ===
      // Fallback: destino del bloque anterior → origen propio del personaje (snapshot
      // pre-mutación). NUNCA leer ch.x aquí porque ya pudo ser modificado por otro
      // personaje en esta misma iteración.
      const prevBlock = sortedBlocks.slice().reverse().find(b => b.start + b.dur <= active.start);
      const fallbackX = prevBlock?.destX ?? _preX[ci];
      const fallbackY = prevBlock?.destY ?? _preY[ci];

      // FIX: En bloques encadenados ADYACENTES (sin brecha entre ellos), usar la
      // posición visual real del último frame del bloque anterior (_liveEndX/Y) como
      // punto de inicio, en lugar del destX/destY configurado en el wizard.
      //
      // Raíz del bug: el wizard guarda block2.startX = block1.destX (punto de
      // trayectoria), pero calcRootMotion devuelve block1.destX + offX al final
      // del bloque (con el offset de animación). El personaje termina en destX+offX
      // pero block2 arrancaba desde destX → salto visible.
      //
      // Con _liveEndX/Y como prioridad, block2 parte exactamente desde donde
      // block1 terminó visualmente, sin salto.
      //
      // Solo para bloques adyacentes: si hay una brecha, el personaje ya descansó
      // en destX (por el código de lastFinished) y el siguiente bloque debe partir
      // desde ese mismo punto, no desde una posición obsoleta de _liveEndX.
      const isAdjacentChain = prevBlock != null &&
        Math.abs((prevBlock.start + prevBlock.dur) - active.start) < 0.001 &&
        prevBlock._liveEndX != null;

      const startX = isAdjacentChain ? prevBlock._liveEndX : (active.startX ?? fallbackX);
      const startY = isAdjacentChain ? prevBlock._liveEndY : (active.startY ?? fallbackY);

      if (active.flip !== null && active.flip !== undefined) {
        ch.flip = active.flip;
      }
      if (active.talking !== null && active.talking !== undefined) {
        ch.mouthTalking = active.talking;
      } else {
        ch.mouthTalking = false;
      }
      // Mood de cabeza
      if (active.mood !== undefined && active.mood !== null) {
        ch.currentMood = active.mood;
      }

      // Setear animación con t RELATIVO al inicio del bloque.
      // NO llamar applyAnimToChar (resetearía t=0 perdiendo la fase correcta).
      const tRel = playhead - active.start;
      const animName = active.anim || ((active.destX != null || active.destY != null) ? 'walk' : 'idle');
      const saved = ch.animations.find(a => a.name === animName);

      if (saved) {
        const p      = saved.params || PRESETS[saved.preset] || PRESETS['walk'];
        const rawKfs = (saved.keyframes && saved.keyframes.length >= 2) ? saved.keyframes : null;
        // Cache: normalizeKFs es O(n log n), guardarlo en saved para no recalcular cada frame
        if (rawKfs && !saved._normalizedKFs) saved._normalizedKFs = normalizeKFs(rawKfs);
        const kfs = saved._normalizedKFs ?? null;
        ch.animState = {
          preset:     animName,
          basePreset: saved.preset || animName,
          t:          tRel,
          params:     p,
          keyframes:  kfs,
        };
      } else if (PRESETS[animName]) {
        ch.animState = {
          preset: animName, basePreset: animName,
          t: tRel, params: PRESETS[animName], keyframes: null,
        };
      }

      // Calcular posición (usando root motion si existe)
      if (active.destX != null && active.destY != null) {
        const prog = Math.min((playhead - active.start) / active.dur, 1);
        const rm = calcRootMotion(ch, active, prog, startX, startY);
        ch.x = rm.rx;
        ch.y = rm.ry;
      } else {
        ch.x = startX;
        ch.y = startY;
      }
      // FIX: Registrar posición real en cada frame del bloque activo.
      // El bloque siguiente lee _liveEndX/Y como punto de partida, garantizando
      // continuidad perfecta incluso si el offset de animación introduce una
      // pequeña desviación respecto al destX/destY configurado.
      active._liveEndX = ch.x;
      active._liveEndY = ch.y;
    } 
    else {
      // === NO HAY BLOQUE ACTIVO → buscar el último bloque terminado ===
      const lastFinished = [...sortedBlocks].findLast(b => b.start + b.dur <= playhead);

      if (lastFinished) {
        if (lastFinished.destX != null && lastFinished.destY != null) {
          ch.x = lastFinished.destX;
          ch.y = lastFinished.destY;
        }
        if (lastFinished.flip !== null && lastFinished.flip !== undefined) {
          ch.flip = lastFinished.flip;
        }
      } 
      else {
        // No hay bloque activo y no hay bloque anterior terminado:
        // restaurar posición y flip originales capturados antes de mutar (snapshot por personaje).
        // _preX[ci] / _preY[ci] ya reflejan _playOriginX si está disponible,
        // o ch.x/ch.y tal como estaban antes de entrar al forEach.
        ch.x    = _preX[ci];
        ch.y    = _preY[ci];
        ch.flip = _preFlip[ci];
      }

      if (ch.animState.preset !== 'idle') {
        ch.animState.preset = 'idle';
        ch.animState.basePreset = 'idle';
        ch.animState.params = PRESETS['idle'];
      }
    }
  });
}

// Pre-sorted block cache — rebuilt only when tracks change
// (avoids re-sorting on every frame which is O(n log n) per character)
let _sortedBlocksCache = [];
let _sortedBlocksDirty = true;
function invalidateBlockCache() { _sortedBlocksDirty = true; }
function getSortedBlocks(ci) {
  if (_sortedBlocksDirty) {
    _sortedBlocksCache = tlTracks.map(tr =>
      tr ? [...tr.blocks].sort((a, b) => a.start - b.start) : []
    );
    _sortedBlocksDirty = false;
  }
  return _sortedBlocksCache[ci] || [];
}


function accToggle(btn) {
  const section = btn.parentElement;
  const body    = btn.nextElementSibling;
  const arrow   = btn.querySelector('.acc-arrow');
  const open    = body.style.display !== 'none';

  // Si es un acc-compact y lo estamos abriendo, cerrar los otros acc-compact
  if (!open && section.classList.contains('acc-compact')) {
    document.querySelectorAll('.acc-section.acc-compact').forEach(s => {
      if (s === section) return;
      const b = s.querySelector('.acc-body');
      const a = s.querySelector('.acc-arrow');
      const h = s.querySelector('.acc-header');
      if (b) b.style.display = 'none';
      if (a) a.textContent = '▸';
      if (h) h.classList.remove('open');
      s.classList.remove('acc-open');
    });
  }

  body.style.display = open ? 'none' : '';
  arrow && (arrow.textContent = open ? '▸' : '▾');
  btn.classList.toggle('open', !open);
  // acc-open en el section controla si el primario toma flex:1
  section.classList.toggle('acc-open', !open);
}

function togglePlay() {

  playing = !playing;
  document.getElementById('play-btn').textContent = playing ? '⏸' : '▶';

  if (playing) {
    if (idleRAF) { cancelAnimationFrame(idleRAF); idleRAF = null; }
    if (animRAF) { cancelAnimationFrame(animRAF); animRAF = null; }

    playLastTS = null;
    _animLastRender = 0;

    // Guardar origen una sola vez
    characters.forEach(ch => {
      if (ch._playOriginX == null) {
        ch._playOriginX = ch.x;
        ch._playOriginY = ch.y;
        ch._playOriginFlip = ch.flip;
      }
    });

    // Forzar una primera actualización visible
    applyTimelineStateAtPlayhead();
    if (bgVideo) bgVideo.play().catch(() => {});
    syncBgVideo(playhead);
    syncVideoTracksToPlayhead();
    renderScene();
    _drawPlayheadOnOverlay();

    animRAF = requestAnimationFrame(animLoop);
  } else {
    if (animRAF) { cancelAnimationFrame(animRAF); animRAF = null; }
    if (idleRAF) { cancelAnimationFrame(idleRAF); idleRAF = null; }

    if (bgVideo) bgVideo.pause();
    applyTimelineStateAtPlayhead();
    sceneDirty = false;
    syncBgVideo(playhead);
    syncVideoTracksToPlayhead();
    renderScene();
    _drawPlayheadOnOverlay();

    idleLastTS = 0;
    idleRAF = requestAnimationFrame(idleLoop);
  }
}

function animLoop(ts) {
  if (!playing) {
    animRAF = null;
    return;
  }

  if (_qualityFrameMs > 0 && ts - _animLastRender < _qualityFrameMs) {
    animRAF = requestAnimationFrame(animLoop);
    return;
  }
  _animLastRender = ts;

  if (!playLastTS) playLastTS = ts;
  const dt = Math.min((ts - playLastTS) / 1000, 0.1);
  playLastTS = ts;

  playhead += dt;

  const maxEnd = getMaxBlockEnd();
  if (maxEnd > 0 && playhead >= maxEnd) {
    playhead = 0;
    tlTracks.forEach(track => {
      if (track) track.blocks.forEach(b => {
        b._startX = null;
        b._startY = null;
      });
    });
  }

  applyTimelineStateAtPlayhead();
  updateTimeDisplay();
  syncBgVideo(playhead);   // sincronizar video de fondo
  renderScene();
  syncAudioToPlayhead();
  syncVideoTracksToPlayhead();   // sincronizar pistas de video del timeline
  _drawPlayheadOnOverlay();  // solo el overlay — no redibuja regla ni tracks

  if (Math.floor(playhead * 10) % 10 === 0) {
  }

  animRAF = requestAnimationFrame(animLoop);
}

function getMaxBlockEnd() {
  let max = 0;
  tlTracks.forEach(tr => tr.blocks.forEach(b => { max = Math.max(max, b.start + b.dur); }));
  mediaTracks.forEach(tr => tr.blocks.forEach(b => { max = Math.max(max, b.start + b.dur); }));
  return max || tlDuration;
}


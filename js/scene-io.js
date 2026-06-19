// ═══════════════════════════════════════════════════════════
// SAVE / LOAD SCENE
// ═══════════════════════════════════════════════════════════
function buildSaveData(nameOverride) {
  if (typeof characters === 'undefined') return null;
  return {
    version: 3,
    format: 'nano_scene',
    name: nameOverride || window._sceneCurrentName || '',
    saved: new Date().toISOString().slice(0, 19).replace('T', ' '),
    canvasWidth:  sceneCanvas?.width  || 640,
    canvasHeight: sceneCanvas?.height || 480,
    bgSrc,
    bgVideoSrc,
    layerStack: layerStack.map(e => ({ ...e })),
    tlDuration,
    characters: characters.map(ch => ({
      id: ch.id, name: ch.name, color: ch.color,
      x: ch.x, y: ch.y, scale: ch.scale,
      opacity:     ch.opacity     ?? 1.0,
      visible:     ch.visible,
      flip:        ch.flip,
      layerOrder:  ch.layerOrder,
      animSpeed:   ch.animSpeed   ?? 1.0,
      bobEnabled:  ch.bobEnabled  !== false,
      bobHeight:   ch.bobHeight   ?? null,
      currentMood: ch.currentMood ?? 'normal',
      animState: { ...ch.animState, t: 0 },
      animations: ch.animations,
      parts: Object.fromEntries(
        Object.entries(ch.parts).map(([pid, pd]) => [pid, {
          src:   pd.src, w: pd.w, h: pd.h,
          pivot: pd.pivot, attach: pd.attach, scale: pd.scale,
          label: pd.label, color: pd.color,
          activeVariant: pd.activeVariant ?? 0,
          variants: (pd.variants ?? []).map(v => v ? { src:v.src, w:v.w, h:v.h } : null),
        }])
      ),
      ffdPerPart: ch.ffdPerPart ?? {},
    })),
    tracks: tlTracks.map(tr => ({
      charId: tr.charId,
      blocks: tr.blocks.map(b => ({
        id: b.id, start: b.start, dur: b.dur,
        anim: b.anim,
        destX: b.destX, destY: b.destY,
        flip:         b.flip         ?? null,
        talking:      b.talking      ?? null,
        startX:       b.startX       ?? null,
        startY:       b.startY       ?? null,
        opacityStart: b.opacityStart ?? null,
        opacityEnd:   b.opacityEnd   ?? null,
        scaleStart:   b.scaleStart   ?? null,
        scaleEnd:     b.scaleEnd     ?? null,
        animMode:     b.animMode     ?? 'loop',
        animSpeed:    b.animSpeed    ?? 2.2,
        animReps:     b.animReps     ?? 1.0,
        bobEnabled:   b.bobEnabled   ?? null,
        bobHeight:    b.bobHeight    ?? null,
        offsetScale:  b._offsetScale ?? null,
      })),
    })),
    mediaTracks: mediaTracks.map(mt => ({
      id: mt.id, type: mt.type, name: mt.name, color: mt.color,
      src: mt.src,
      naturalW: mt.naturalW, naturalH: mt.naturalH,
      blocks: mt.blocks.map(b => ({
        id: b.id, start: b.start, dur: b.dur,
        x: b.x, y: b.y, destX: b.destX, destY: b.destY,
        w: b.w, h: b.h,
        scale: b.scale, opacity: b.opacity, opacityEnd: b.opacityEnd,
        volume: b.volume, speed: b.speed,
        trimIn: b.trimIn ?? null, trimOut: b.trimOut ?? null,
      })),
    })),
  };
}

function saveScene() {
  const data = buildSaveData();
  if (!data) { toast('⚠ No hay escena para exportar'); return; }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  const safeName = (window._sceneCurrentName || 'escena').replace(/[^a-zA-Z0-9_\-]/g, '_');
  a.href = url; a.download = `${safeName}_${new Date().toISOString().slice(0,10)}.rfscene`;
  a.click(); URL.revokeObjectURL(url);
  toast('✓ Escena exportada');
}

function loadSceneFile() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.rfscene,.json';
  inp.onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = async ev => {
      try {
        const data = JSON.parse(ev.target.result);
        if (data.format !== 'nano_scene') { toast('⚠ Formato incorrecto'); return; }
        await restoreScene(data);
      } catch(err) { toast('⚠ Error: ' + err.message); }
    };
    reader.readAsText(file);
  };
  inp.click();
}

async function restoreScene(data) {
  // Bug fix: limpiar las pistas de audio/video de la escena ANTERIOR antes
  // de descartar mediaTracks — mismo leak que en clearScene: sin esto, los
  // archivos de video/audio ya cargados quedan retenidos en memoria.
  mediaTracks.forEach(tr => {
    if (tr.type === 'audio' && tr.audioEl) { tr.audioEl.pause(); tr.audioEl.src = ''; }
    if (tr.type === 'video' && tr.videoEl) {
      tr.videoEl.pause();
      tr.videoEl.src = '';
      if (tr._objectUrl) URL.revokeObjectURL(tr._objectUrl);
    }
  });
  characters = []; tlTracks = []; mediaTracks = []; layerStack = [];
  selectedChar = -1; selectedBlock = null; selectedMedia = null;

  // Stop existing bg video if any
  if (bgVideo) { bgVideo.pause(); bgVideo.src = ''; bgVideo = null; bgVideoSrc = null; }

  if (data.bgSrc) {
    bgSrc = data.bgSrc;
    const img = new Image(); img.onload = () => { bgImage = img; renderScene(); }; img.src = bgSrc;
  } else { bgImage = null; bgSrc = null; }

  // Restore bg video if serialized (small videos only)
  if (data.bgVideoSrc) {
    bgVideoSrc = data.bgVideoSrc;
    const vid = document.createElement('video');
    vid.src = bgVideoSrc; vid.loop = true; vid.muted = true; vid.playsInline = true; vid.preload = 'auto';
    vid.onloadeddata = () => { bgVideo = vid; _updateBgVideoBtn(); renderScene(); };
  }

  if (data.tlDuration) tlDuration = data.tlDuration;

  // Pre-alojar el array con null para preservar el orden original.
  // Cada Promise escribe en su índice fijo (charIdx), así la carrera de
  // carga de imágenes NO puede desordenar qué personaje queda en qué slot.
  // Esto es crítico: applyTimelineStateAtPlayhead asume characters[i] ↔ tlTracks[i].
  const charDefs = data.characters || [];
  characters = new Array(charDefs.length).fill(null);

  const charPromises = charDefs.map((cd, charIdx) => {
    return new Promise(res => {
      const parts = {};
      const pEntries = Object.entries(cd.parts || {});
      let loaded = 0;

      function _placeChar() {
        // Escribir SIEMPRE en el índice original — no hacer push()
        characters[charIdx] = {
          id: cd.id, name: cd.name, color: cd.color,
          parts, layerOrder: cd.layerOrder || Object.keys(parts),
          animations: cd.animations || [],
          x: cd.x, y: cd.y, scale: cd.scale || 1,
          opacity:     cd.opacity     != null ? cd.opacity : 1.0,
          visible:     cd.visible     !== false,
          flip:        cd.flip        || false,
          animSpeed:   cd.animSpeed   ?? 1.0,
          bobEnabled:  cd.bobEnabled  !== false,
          bobHeight:   cd.bobHeight   ?? null,
          currentMood: cd.currentMood ?? 'normal',
          animState: cd.animState || { preset:'idle', t:0, params: { bob:0, speed:0.7, tilt:0, arm:0, leg:0, head:0 } },
          mouthTalking: false,
          headAnim: null,
          ffdPerPart: cd.ffdPerPart ?? {},
        };
        res();
      }

      if (pEntries.length === 0) { _placeChar(); return; }

      pEntries.forEach(([pid, pd]) => {
        const img = new Image();
        img.onload = () => {
          const variantObjs = [null, null, null];
          const varPs = (pd.variants || []).map((v, i) => {
            if (!v?.src) return Promise.resolve();
            return new Promise(vr => {
              const vi = new Image();
              vi.onload  = () => { variantObjs[i] = { img:vi, src:v.src, w:v.w||vi.naturalWidth, h:v.h||vi.naturalHeight }; vr(); };
              vi.onerror = () => vr();
              vi.src = v.src;
            });
          });
          Promise.all(varPs).then(() => {
            parts[pid] = { ...pd, img, variants: variantObjs, activeVariant: pd.activeVariant ?? 0 };
            if (++loaded === pEntries.length) _placeChar();
          });
        };
        img.onerror = () => {
          parts[pid] = { ...pd, img: null, variants:[null,null,null], activeVariant:0 };
          if (++loaded === pEntries.length) _placeChar();
        };
        img.src = pd.src;
      });
    });
  });

  await Promise.all(charPromises);
  // Eliminar slots que quedaron null (por si alguna promesa falló silenciosamente)
  characters = characters.filter(ch => ch !== null);
  {
    const data_ref = data;  // closure-safe
    // Construir tlTracks alineado a characters[] por charId, no por posición.
    // Esto protege contra cualquier desalineación que pudiera ocurrir por
    // cargas parciales o filtrado de nulls.
    const rawTracks = (data_ref.tracks || []).map(tr => ({
      charId: tr.charId,
      blocks: (tr.blocks || []).map(b => ({
        ...b,
        flip:         b.flip         ?? null,
        talking:      b.talking      ?? null,
        startX:       b.startX       ?? null,
        startY:       b.startY       ?? null,
        opacityStart: b.opacityStart ?? null,
        opacityEnd:   b.opacityEnd   ?? null,
        scaleStart:   b.scaleStart   ?? null,
        scaleEnd:     b.scaleEnd     ?? null,
        animMode:     b.animMode     ?? 'loop',
        animSpeed:    b.animSpeed    ?? 2.2,
        animReps:     b.animReps     ?? 1.0,
        bobEnabled:   b.bobEnabled   ?? null,
        bobHeight:    b.bobHeight    ?? null,
        // FIX: restaurar la escala congelada del offset de animación.
        // Bloques guardados antes de este fix no tienen el campo → null,
        // y calcRootMotion cae a ch.scale (comportamiento legacy).
        _offsetScale: b.offsetScale  ?? null,
        _startX: null, _startY: null, _startFlip: null,
      })),
    }));
    // Re-ordenar tracks para que tlTracks[i].charId === characters[i].id
    tlTracks = characters.map(ch =>
      rawTracks.find(tr => tr.charId === ch.id) ?? { charId: ch.id, blocks: [] }
    );
    // Restore mediaTracks
    let _unrestoredVideoCount = 0;
    const mtPromises = (data.mediaTracks || []).map(mt => new Promise(res => {
      if (mt.type === 'image') {
        const img = new Image();
        img.onload = () => {
          mediaTracks.push({ ...mt, img, blocks: mt.blocks || [] });
          res();
        };
        img.onerror = () => { mediaTracks.push({ ...mt, img: null, blocks: mt.blocks || [] }); res(); };
        img.src = mt.src;
      } else if (mt.type === 'audio') {
        const audio = new Audio(mt.src);
        audio.preload = 'auto';
        mediaTracks.push({ ...mt, audioEl: audio, blocks: mt.blocks || [] });
        res();
      } else if (mt.type === 'video') {
        // El archivo de video nunca se serializa en el .rfscene (igual que
        // el video de fondo) porque sería demasiado grande como base64.
        // No hay forma de reconstruir el <video> — se omite la pista y se
        // avisa al usuario en vez de perderla en silencio.
        _unrestoredVideoCount++;
        res();
      } else { res(); }
    }));
    await Promise.all(mtPromises);
    // Asegurar que haya un track por personaje
    while (tlTracks.length < characters.length) tlTracks.push({ charId: characters[tlTracks.length]?.id, blocks: [] });

    tlZoom = document.getElementById('tl-tracks-wrap').clientWidth / tlDuration;
    // Restore layerStack (validates saved indices against loaded arrays)
    if (data.layerStack && data.layerStack.length) {
      layerStack = data.layerStack.filter(e =>
        (e.type === 'char'  && e.idx < characters.length) ||
        (e.type === 'media' && e.idx < mediaTracks.length)
      );
    }
    syncLayerStack();  // add anything missing from the saved stack
    rebuildCharList();
    rebuildTlLabels();
    updateTrackCanvas();
    drawRuler();
    drawTracks();
    renderScene();
    // Restart idle loop so the loaded scene animates immediately
    if (animRAF) { cancelAnimationFrame(animRAF); animRAF = null; }
    if (idleRAF) { cancelAnimationFrame(idleRAF); idleRAF = null; }
    playing = false;
    idleLastTS = 0;
    idleRAF = requestAnimationFrame(idleLoop);
    if (_unrestoredVideoCount > 0) {
      toast(`✓ Escena cargada — ⚠ ${_unrestoredVideoCount} video(s) de pista no se restauraron (volvé a importarlos)`);
    } else {
      toast('✓ Escena cargada');
    }
  }
}

function clearScene() {
  if (!confirm('¿Limpiar toda la escena?')) return;
  stopAllAudio();
  stopAllMediaVideos();
  if (bgVideo) { bgVideo.pause(); bgVideo.src = ''; bgVideo = null; bgVideoSrc = null; }
  _updateBgVideoBtn();
  // Bug fix: pausar y revocar Object URLs de las pistas de video/audio ANTES
  // de descartar mediaTracks — sin esto el archivo de cada video importado
  // queda retenido en memoria indefinidamente (mismo leak que tuvimos con
  // el video de fondo, ahora también presente en las pistas del timeline).
  mediaTracks.forEach(tr => {
    if (tr.type === 'audio' && tr.audioEl) { tr.audioEl.pause(); tr.audioEl.src = ''; }
    if (tr.type === 'video' && tr.videoEl) {
      tr.videoEl.pause();
      tr.videoEl.src = '';
      if (tr._objectUrl) URL.revokeObjectURL(tr._objectUrl);
    }
  });
  characters = []; tlTracks = []; mediaTracks = []; layerStack = [];
  selectedChar = -1; selectedBlock = null; selectedMedia = null;
  bgImage = null; bgSrc = null; playing = false;
  document.getElementById('play-btn').textContent = '▶';
  updateMediaBlockProps();
  rebuildCharList();
  updateTrackCanvas();
  drawRuler();
  drawTracks();
  renderScene();
}

function setFps(v) { fps = Math.max(1, Math.min(60, v)); }


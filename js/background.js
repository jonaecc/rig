// ═══════════════════════════════════════════════════════════
// BACKGROUND (imagen y video)
// ═══════════════════════════════════════════════════════════
async function loadBackground(input) {
  const file = input.files[0]; if (!file) return;
  const err = await validateFile(file, 'image');
  if (err) { toast('⚠ ' + err); input.value = ''; return; }
  const reader = new FileReader();
  reader.onload = e => {
    bgSrc = e.target.result;
    const img = new Image();
    img.onload = () => { bgImage = img; renderScene(); toast('✓ Fondo cargado'); };
    img.src = bgSrc;
    // Clear any video bg
    if (bgVideo) { bgVideo.pause(); bgVideo.src = ''; bgVideo = null; bgVideoSrc = null; }
    _updateBgVideoBtn();
  };
  reader.readAsDataURL(file);
  input.value = '';
}

async function loadBackgroundVideo(input) {
  const file = input.files[0]; if (!file) return;
  const err = await validateFile(file, 'video');
  if (err) { toast('⚠ ' + err); input.value = ''; return; }
  bgVideoFile = file;
  const url = URL.createObjectURL(file);
  const vid = document.createElement('video');
  vid.src = url;
  vid.loop = true;
  vid.muted = true;           // muted so autoplay works
  vid.playsInline = true;
  vid.preload = 'auto';
  vid.onloadeddata = () => {
    bgVideo = vid;
    bgVideoSrc = null;        // demasiado grande para serializar como base64
    // Clear image bg
    bgImage = null; bgSrc = null;
    renderScene();
    toast('✓ Video de fondo cargado — se sincroniza con el play');
    _updateBgVideoBtn();
  };
  vid.onerror = () => toast('⚠ No se pudo cargar el video de fondo');
  input.value = '';
}

function clearBackgroundVideo() {
  if (bgVideo) { bgVideo.pause(); bgVideo.src = ''; bgVideo = null; bgVideoSrc = null; bgVideoFile = null; }
  _updateBgVideoBtn();
  renderScene();
  toast('✓ Video de fondo eliminado');
}

function _updateBgVideoBtn() {
  const btn = document.getElementById('bg-video-btn');
  if (!btn) return;
  if (bgVideo) {
    btn.innerHTML = '🎥 VIDEO BG <span class="bg-video-badge" onclick="clearBackgroundVideo();event.stopPropagation()">✕ quitar</span>';
    btn.style.borderColor = 'rgba(239,68,68,.5)';
    btn.style.color = '#f87171';
  } else {
    btn.innerHTML = '🎥 VIDEO BG';
    btn.style.borderColor = '';
    btn.style.color = '';
  }
}

// Sincroniza el video de fondo con el playhead durante export/preview.
// Durante el render devuelve una Promise que se resuelve cuando el frame
// está realmente decodificado (evento 'seeked'). En preview (awaitSeek=false)
// funciona como antes — dispara el seek sin esperar.
function syncBgVideo(t, awaitSeek = false) {
  if (!bgVideo) return awaitSeek ? Promise.resolve() : undefined;
  const dur = bgVideo.duration;
  if (!dur || isNaN(dur)) return awaitSeek ? Promise.resolve() : undefined;
  const target = t % dur;
  const delta  = Math.abs(bgVideo.currentTime - target);

  if (delta <= 0.01) return awaitSeek ? Promise.resolve() : undefined; // ya está en el frame correcto

  if (!awaitSeek) {
    bgVideo.currentTime = target;
    return;
  }

  // Modo render: esperar a que el browser decodifique el frame antes de continuar
  return new Promise(resolve => {
    const onSeeked = () => {
      bgVideo.removeEventListener('seeked', onSeeked);
      bgVideo.removeEventListener('error', onSeeked);
      resolve();
    };
    bgVideo.addEventListener('seeked', onSeeked, { once: true });
    bgVideo.addEventListener('error', onSeeked, { once: true });
    bgVideo.currentTime = target;
    // Timeout de seguridad: si 'seeked' no llega en 400 ms, continuar igual
    setTimeout(resolve, 400);
  });
}

// ═══════════════════════════════════════════════════════════
// LAYER STACK — orden de capas / z-order
// ═══════════════════════════════════════════════════════════

// Reconstruye layerStack preservando el orden existente.
// Llámalo cada vez que se agrega o elimina un personaje / media track.
function syncLayerStack() {
  // Keep existing entries that are still valid
  const newStack = [];
  // First pass: keep old entries in order, skip stale ones
  layerStack.forEach(entry => {
    if (entry.type === 'char') {
      if (entry.idx < characters.length) newStack.push({ ...entry });
    } else if (entry.type === 'media') {
      if (entry.idx < mediaTracks.length) newStack.push({ ...entry });
    }
  });
  // Second pass: add any newly added chars/media not yet in the stack
  characters.forEach((_, i) => {
    if (!newStack.find(e => e.type === 'char' && e.idx === i))
      newStack.push({ type: 'char', idx: i });
  });
  mediaTracks.forEach((_, i) => {
    if (!newStack.find(e => e.type === 'media' && e.idx === i))
      newStack.push({ type: 'media', idx: i });
  });
  layerStack = newStack;
}


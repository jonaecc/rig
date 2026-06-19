// ═══════════════════════════════════════════════════════════
// BACKGROUND (imagen y video)
// ═══════════════════════════════════════════════════════════

// URL de objeto activa para el video de fondo.
// Se guarda aquí para poder revocarla antes de crear una nueva
// y evitar el leak de memoria que ocurre cuando createObjectURL
// nunca se revoca. (Bug: la URL anterior se perdía sin revocar.)
let _bgVideoObjectUrl = null;

// Libera el elemento de video actual y revoca su Object URL.
// Llamar SIEMPRE antes de asignar un nuevo bgVideo.
function _clearBgVideoElement() {
  if (bgVideo) {
    bgVideo.pause();
    bgVideo.src = '';   // detiene la descarga / decodificación
    bgVideo = null;
    bgVideoSrc  = null;
    bgVideoFile = null;
  }
  // Bug fix: revocar la URL del blob para liberar la memoria del archivo.
  // Sin esto cada video cargado queda retenido hasta cerrar la pestaña.
  if (_bgVideoObjectUrl) {
    URL.revokeObjectURL(_bgVideoObjectUrl);
    _bgVideoObjectUrl = null;
  }
}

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
    // Bug fix: usar el helper centralizado para limpiar bgVideo Y revocar su URL.
    // Antes solo hacía bgVideo.src='' sin revocar, dejando el blob en memoria.
    _clearBgVideoElement();
    _updateBgVideoBtn();
  };
  reader.readAsDataURL(file);
  input.value = '';
}

async function loadBackgroundVideo(input) {
  const file = input.files[0]; if (!file) return;
  const err = await validateFile(file, 'video');
  if (err) { toast('⚠ ' + err); input.value = ''; return; }

  // Bug fix: limpiar el video anterior (y revocar su URL) ANTES de crear el nuevo
  // elemento. Sin esto, si el usuario carga un segundo video antes de que el
  // primero termine de cargar, ambos onloadeddata quedan pendientes y el que
  // resuelve último sobreescribe bgVideo dejando el otro activo sin referencia.
  _clearBgVideoElement();

  bgVideoFile = file;
  const url = URL.createObjectURL(file);
  _bgVideoObjectUrl = url;   // guardar para poder revocar después

  const vid = document.createElement('video');
  vid.src = url;
  vid.loop = true;
  vid.muted = true;           // muted so autoplay works
  vid.playsInline = true;
  vid.preload = 'auto';

  // Bug fix: 'error' en un <video> puede disparar por problemas transitorios
  // de red/buffering durante una carga normal, no solo por un archivo roto.
  // Antes, el handler de error llamaba _clearBgVideoElement() incondicionalmente,
  // lo que podía revocar la URL y anular bgVideo justo cuando onloadeddata estaba
  // por asignarlo — dejando el video "cargado" pero invisible para siempre.
  // Ahora solo limpiamos si el video NUNCA llegó a cargar ningún frame.
  let _loaded = false;

  vid.onloadeddata = () => {
    _loaded = true;
    bgVideo = vid;
    bgVideoSrc = null;        // demasiado grande para serializar como base64
    // Clear image bg
    bgImage = null; bgSrc = null;
    renderScene();
    // Bug fix: en algunos navegadores onloadeddata puede disparar con el frame
    // aún no completamente decodificado para drawImage (readyState fluctúa).
    // 'canplay' garantiza que hay un frame válido — forzamos un segundo render
    // como red de seguridad para que el fondo no quede en negro.
    vid.addEventListener('canplay', () => { sceneDirty = true; renderScene(); }, { once: true });
    toast('✓ Video de fondo cargado — se sincroniza con el play');
    _updateBgVideoBtn();
  };
  vid.onerror = () => {
    if (_loaded) return;   // ya estaba funcionando — ignorar error tardío/transitorio
    _clearBgVideoElement();
    toast('⚠ No se pudo cargar el video de fondo');
  };
  input.value = '';
}

function clearBackgroundVideo() {
  // Bug fix: usar el helper para revocar la URL además de limpiar el elemento.
  _clearBgVideoElement();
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
    // Bug fix: guardar el timer para cancelarlo si 'seeked' llega antes del timeout.
    // Sin esto, el setTimeout llamaba resolve() sobre una Promise ya resuelta,
    // acumulando closures colgantes durante todo el render.
    let timer;
    const onSeeked = () => {
      clearTimeout(timer);
      bgVideo.removeEventListener('seeked', onSeeked);
      bgVideo.removeEventListener('error', onSeeked);
      resolve();
    };
    bgVideo.addEventListener('seeked', onSeeked, { once: true });
    bgVideo.addEventListener('error', onSeeked, { once: true });
    bgVideo.currentTime = target;
    // Timeout de seguridad: si 'seeked' no llega en 400 ms, continuar igual
    timer = setTimeout(resolve, 400);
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


let toastTimer; // hoisted — evita TDZ error desde engine.js


// ═══════════════════════════════════════════════════════════
// NANO SCENE — Compositor de escenas
// ═══════════════════════════════════════════════════════════

// ── Paleta de colores por personaje ──
const CHAR_COLORS = ['#ff7832','#a78bfa','#fbbf24','#38bdf8','#ff3e6c','#4ade80','#fb923c','#e879f9'];

const BUILTIN_PRESETS = ['walk','idle'];
const BUILTIN_LABELS  = {
  walk:'🚶 Caminar', idle:'😐 Idle'
};

// ── Estado global ──
let characters   = [];   // { id, name, color, parts, layerOrder, animations, x, y, scale, visible, flip }
let tlTracks     = [];   // por personaje: [{ charId, blocks:[{id,start,dur,anim,destX,destY}] }]
let selectedChar = -1;
let selectedBlock= null; // { trackIdx, blockIdx }
let bgImage      = null;
let bgSrc        = null;
let bgVideo      = null;   // HTMLVideoElement for background video
let bgVideoSrc   = null;   // base64 src of bg video (for save/load – may be null if too large)
let bgVideoFile  = null;   // original File reference (for playback only, not serialized)
// layerStack defines the render order AND timeline row order.
// Each entry: { type: 'char'|'media', idx: number }
// 'char' idx → characters[idx] / tlTracks[idx]
// 'media' idx → mediaTracks[idx]
let layerStack   = [];     // ordered list of layer descriptors
let playhead     = 0;    // segundos
let playing      = false;
let _isRendering = false;  // true durante export — suprime UI overlay
let fps          = 24;
let tlDuration   = 10;   // segundos visibles en la timeline
let tlZoom       = 1;    // px por segundo
let canvasMode   = 'position'; // 'position' | 'mark'
let dragging     = null; // { charIdx, startX, startY, origX, origY }
let tlDragging   = null; // { type:'block'|'resize', trackIdx, blockIdx, startMX, origStart, origDur }
let playRAF      = null;
let playLastTS   = null;
let blockCounter = 0;
let sceneCanvas, sceneCTX;

// ── Media tracks (audio, PNG, GIF) ──
let mediaTracks   = [];
let selectedMedia = null; // { trackIdx, blockIdx } within mediaTracks
let mediaWizardActive = false;
let mediaWizardTrack  = -1;
const MEDIA_COLORS = ['#38bdf8','#4ade80','#fb923c','#e879f9','#fbbf24','var(--acc)'];

// ── Wizard state (guided animation setup) ──
// Steps: 0=idle, 1=char selected (ask start anim), 2=positioned, 3=action+duration set, 4=pick destination
let wizardStep     = 0;
let wizardBlock    = null;  // block being built
let wizardCharIdx  = -1;
let wizardStartPos = null;  // { x, y } — posición inicial capturada en el paso 2, independiente por personaje

// ── Perf: dirty flags ──
let sceneDirty  = true;
let tracksDirty = true;
let tlRulerCvs, tlRulerCTX;
let tlTracksCvs, tlTracksCTX;
let tlRulerPhCvs, tlRulerPhCTX;
let tlTracksPhCvs, tlTracksPhCTX;

// PRESETS — parámetros procedurales + ángulos por parte (compatibles con rig v6)
const PRESETS = {
  walk:  { bob:12, speed:2.2, tilt:3, arm:18, leg:22, head:4,
           uarm_r:25, farm_r:20, uarm_l:-20, farm_l:30,
           thigh_r:22, shin_r:32, thigh_l:-28, shin_l:5 },
  idle:  { bob:3,  speed:0.7, tilt:0, arm:4,  leg:2,  head:2,
           uarm_r:-8, farm_r:15, uarm_l:8, farm_l:15,
           thigh_r:5, shin_r:5, thigh_l:-5, shin_l:5 },
};

// ── Init ──
window.addEventListener('load', () => {
  sceneCanvas  = document.getElementById('scene-canvas');
  sceneCTX     = sceneCanvas.getContext('2d', { willReadFrequently: false, alpha: false });
  tlRulerCvs   = document.getElementById('tl-ruler-canvas');
  tlRulerCTX   = tlRulerCvs.getContext('2d');
  tlTracksCvs  = document.getElementById('tl-tracks-canvas');
  tlTracksCTX  = tlTracksCvs.getContext('2d');
  // Overlay canvases — solo para el playhead, dibujados en cada frame
  tlRulerPhCvs = document.getElementById('tl-ruler-ph');
  tlRulerPhCTX = tlRulerPhCvs.getContext('2d');
  tlTracksPhCvs= document.getElementById('tl-tracks-ph');
  tlTracksPhCTX= tlTracksPhCvs.getContext('2d');

  resizeCanvases();
  window.addEventListener('resize', resizeCanvases);

  sceneCanvas.addEventListener('mousedown', onSceneMouseDown);
  sceneCanvas.addEventListener('mousemove', onSceneMouseMove);
  sceneCanvas.addEventListener('mouseup',   onSceneMouseUp);

  // Delete key: remove selected block, media block, or character
  document.addEventListener('keydown', e => {
    if (e.key === 'Delete' || e.key === 'Supr') {
      if (document.activeElement && ['INPUT','TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (selectedBlock) {
        deleteSelectedBlock();
        toast('🗑 Bloque eliminado');
      } else if (selectedMedia) {
        // Bug fix / feature: antes no había forma de borrar un bloque de
        // media individual con teclado — solo se podía eliminar el track
        // completo desde su botón ✕. Esto es especialmente necesario para
        // descartar trozos no deseados tras partir (split) un video.
        deleteSelectedMediaBlock();
      } else if (selectedChar >= 0) {
        removeChar(selectedChar);
      }
    }
  });

  tlRulerCvs.addEventListener('mousedown',  onRulerMouseDown);
  tlTracksCvs.addEventListener('mousedown', onTracksMouseDown);
  tlTracksCvs.addEventListener('mousemove', onTracksMouseMove);
  tlTracksCvs.addEventListener('mouseup',   onTracksMouseUp);
  document.addEventListener('mouseup',      onGlobalMouseUp);

  renderScene();
  drawRuler(); drawTracks();  // initial full render
  _drawPlayheadOnOverlay?.();  // initial playhead position
  // Start idle loop so scene is live immediately on load
  idleRAF = requestAnimationFrame(idleLoop);
});

function resizeCanvases() {
  const dpr  = window.devicePixelRatio || 1;
  const wrap = document.getElementById('canvas-wrap');
  const W = wrap.clientWidth;
  const H = wrap.clientHeight - 32; // modeBar

  // Scene canvas — tamaño físico × DPR, tamaño CSS igual
  sceneCanvas.width  = Math.round(W * dpr);
  sceneCanvas.height = Math.round(H * dpr);
  sceneCanvas.style.width  = W + 'px';
  sceneCanvas.style.height = H + 'px';
  sceneCTX.setTransform(dpr, 0, 0, dpr, 0, 0);

  const rulerWrap = document.getElementById('tl-tracks-wrap');
  const tlW = rulerWrap.clientWidth;
  tlZoom = tlW / tlDuration;

  // Timeline ruler — DPR
  tlRulerCvs.width  = Math.round(tlW * dpr);
  tlRulerCvs.height = Math.round(32 * dpr);
  tlRulerCvs.style.width  = tlW + 'px';
  tlRulerCvs.style.height = '32px';
  tlRulerCTX.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (tlRulerPhCvs) {
    tlRulerPhCvs.width  = Math.round(tlW * dpr);
    tlRulerPhCvs.height = Math.round(32 * dpr);
    tlRulerPhCvs.style.width  = tlW + 'px';
    tlRulerPhCvs.style.height = '32px';
    tlRulerPhCTX.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  updateTrackCanvas();
  drawRuler();
  drawTracks();
  renderScene();
}

function updateTrackCanvas() {
  const dpr  = window.devicePixelRatio || 1;
  const tlW  = document.getElementById('tl-tracks-wrap').clientWidth;
  const totalRows = layerStack.length || ((characters.length || 0) + (mediaTracks.length || 0));
  const cssW = Math.max(tlW, tlDuration * tlZoom + 80);
  const cssH = Math.max(36 * (totalRows || 1) + 4, 80);

  tlTracksCvs.width  = Math.round(cssW * dpr);
  tlTracksCvs.height = Math.round(cssH * dpr);
  tlTracksCvs.style.width  = cssW + 'px';
  tlTracksCvs.style.height = cssH + 'px';
  tlTracksCTX.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (tlTracksPhCvs) {
    tlTracksPhCvs.width  = Math.round(cssW * dpr);
    tlTracksPhCvs.height = Math.round(cssH * dpr);
    tlTracksPhCvs.style.width  = cssW + 'px';
    tlTracksPhCvs.style.height = cssH + 'px';
    tlTracksPhCTX.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}


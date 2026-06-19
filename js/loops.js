// ═══════════════════════════════════════════════════════════
// IDLE PREVIEW LOOP (when not playing) — throttled to 30fps max
// ═══════════════════════════════════════════════════════════
let idleRAF = null;
let animRAF = null;
let idleLastTS = 0;
// ── Calidad de renderizado adaptativa ──
// high: sin límite de FPS, patches activos, sombra activa
// mid:  cap 30fps playback, patches activos
// low:  cap 20fps, patches desactivados, sombra desactivada (móvil/PC lento)
let _qualityMode = 'high';
let _qualityFrameMs = 0;   // high default: sin throttle, 60fps nativo
function setQuality(q) {
  _qualityMode = q;
  _qualityFrameMs = q === 'high' ? 0 : q === 'mid' ? 1000/30 : 1000/20;
  // En modo low desactivar patches automáticamente

  if (patchChk) patchChk.checked = (q !== 'low');
  sceneDirty = true; renderScene();
}
let _animLastRender = 0;


const IDLE_FPS = 12;   // Reduced: idle only needs ~12fps for smooth bob
let _lastRenderHash = '';  // track scene state to skip redundant renders
function idleLoop(ts) {
  if (playing) { idleRAF = null; return; }  // animLoop took over, stop idle

  const interval = 1000 / IDLE_FPS;
  if (ts - idleLastTS >= interval) {
    const idleDt = Math.min((ts - idleLastTS) / 1000, 0.1);
    idleLastTS = ts;

    let hasMotion = false;

    characters.forEach(ch => {
      // Regla definitiva: si el personaje tiene un bloque activo en el
      // playhead actual, NO avanzar t — el timeline controla el estado.
      const track = tlTracks.find(tr => tr.charId === ch.id);
      const hasActiveBlock = track?.blocks?.some(
        b => playhead >= b.start && playhead < b.start + b.dur
      );
      if (hasActiveBlock) return;

      // Sin bloque activo: avanzar t solo si hay movimiento visible
      const p = ch.animState.params;
      const hasMovement = p && (p.bob > 0 || p.arm > 0 || p.head > 0
                              || p.leg > 0 || ch.mouthTalking);
      if (hasMovement) {
        ch.animState.t += idleDt;
        hasMotion = true;
      }
    });

    // Bug fix: si hay un video de fondo cargado pero su frame todavía no está
    // listo para drawImage (readyState < 2), forzar reintentos de render hasta
    // que lo esté. Sin esto, si el primer renderScene() de onloadeddata corría
    // antes de que el navegador tuviera el frame decodificado, el canvas quedaba
    // en negro para siempre porque hasMotion y sceneDirty volvían a false.
    const bgVideoNotReady = bgVideo && bgVideo.readyState < 2;
    if (bgVideoNotReady) hasMotion = true;  // reutiliza la rama de render de abajo

    // Render: solo si hay movimiento real o dirty flag pendiente
    if (hasMotion || sceneDirty) {
      if (sceneDirty && !hasMotion) {
        // Cambio visual sin movimiento (ej: selección de personaje pausado)
        // Re-aplicar estado del timeline para mostrar el frame correcto
        applyTimelineStateAtPlayhead();
      }
      sceneDirty = false;
      renderScene();
      _drawPlayheadOnOverlay();
    }
  }
  idleRAF = requestAnimationFrame(idleLoop);
}
// Nota: el idleLoop ya arranca en DOMContentLoaded — no duplicar aquí


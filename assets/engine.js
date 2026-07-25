// RigFlow — engine.js
// RigDefs · FKEngine · FFDRenderer
// Núcleo algorítmico — no modificar sin autorización

// ════════════════════════════════════════════════════════════════
// MODULE: RigDefs
// Definición estática del esqueleto — nunca mutable
// ════════════════════════════════════════════════════════════════
const RigDefs = (() => {
  const PARTS = [
    { id:'torso',   label:'TORSO',        color:'#5599ff', parent:null,      pivotHint:'centro cadera',      attachHint:'—' },
    { id:'head',    label:'HEAD',         color:'#ff6060', parent:'torso',   pivotHint:'base del cuello',    attachHint:'en torso: cuello' },
    { id:'uarm_r',  label:'BRAZO R',      color:'#44ffaa', parent:'torso',   pivotHint:'hombro derecho',     attachHint:'en torso: hombro R', angleMin:-90,  angleMax:90 },
    { id:'farm_r',  label:'ANTEBRAZO R',  color:'#22cc88', parent:'uarm_r',  pivotHint:'codo derecho',       attachHint:'en brazo R: extremo',angleMin:0,    angleMax:140 },
    { id:'uarm_l',  label:'BRAZO L',      color:'#ff55cc', parent:'torso',   pivotHint:'hombro izquierdo',   attachHint:'en torso: hombro L', angleMin:-90,  angleMax:90 },
    { id:'farm_l',  label:'ANTEBRAZO L',  color:'#cc33aa', parent:'uarm_l',  pivotHint:'codo izquierdo',     attachHint:'en brazo L: extremo',angleMin:-140, angleMax:0 },
    { id:'thigh_r', label:'MUSLO R',      color:'#ffaa44', parent:'torso',   pivotHint:'cadera derecha',     attachHint:'en torso: cadera R', angleMin:-50,  angleMax:70 },
    { id:'shin_r',  label:'TIBIA R',      color:'#cc8822', parent:'thigh_r', pivotHint:'rodilla derecha',    attachHint:'en muslo R: extremo',angleMin:0,    angleMax:130 },
    { id:'thigh_l', label:'MUSLO L',      color:'#aa55ff', parent:'torso',   pivotHint:'cadera izquierda',   attachHint:'en torso: cadera L', angleMin:-70,  angleMax:50 },
    { id:'shin_l',  label:'TIBIA L',      color:'#8833dd', parent:'thigh_l', pivotHint:'rodilla izquierda',  attachHint:'en muslo L: extremo',angleMin:-130, angleMax:0 },
  ];

  const FK_ORDER = ['torso','head','uarm_r','farm_r','uarm_l','farm_l','thigh_r','shin_r','thigh_l','shin_l'];

  function getPart(id) { return PARTS.find(p => p.id === id); }

  function clampAngle(partId, deg) {
    const p = getPart(partId);
    if (!p || p.angleMin == null) return deg;
    return Math.max(p.angleMin, Math.min(p.angleMax, deg));
  }

  return { PARTS, FK_ORDER, getPart, clampAngle };
})();


// ════════════════════════════════════════════════════════════════
// MODULE: FKEngine
// Forward kinematics — calcula worldJoints dado un set de ángulos
// ════════════════════════════════════════════════════════════════
const FKEngine = (() => {
  const CW = 600, CH = 640;

  // Computa las posiciones de mundo de todas las joints dado:
  //  - angles: { partId → angleDeg }
  //  - stageX, stageY: posición del torso en canvas
  //  - bob: desplazamiento vertical del bob
  //  - finalScaleX/Y: escala squash/stretch
  //  - tiltAng: ángulo del torso
  function compute(angles, stageX, stageY, bob, finalScaleX, finalScaleY, tiltAng) {
    const ts  = RigState.get('torso');
    const tsc = ts.scale || 1.0;

    // MISMA fórmula que nano_scene_v4 original:
    // tScale = (baseH / ts.h) * tsc,  donde baseH = CH * 0.38
    const baseH  = CH * 0.38;
    const tScale = (baseH / ts.h) * tsc;

    const tdw = ts.w * tScale * finalScaleX;
    const tdh = ts.h * tScale * finalScaleY;
    const tox = stageX - tdw / 2;
    const toy = stageY + bob - tdh * 0.52;

    // Pivot del torso en canvas
    const tpivX = ts.pivot ? tox + ts.pivot.x * tScale * finalScaleX : stageX;
    const tpivY = ts.pivot ? toy + ts.pivot.y * tScale * finalScaleY : stageY;

    // Esquina top-left del torso respecto a su pivot (para drawImage)
    const toxS = tpivX - (ts.pivot ? ts.pivot.x * tScale * finalScaleX : tdw/2);
    const toyS = tpivY - (ts.pivot ? ts.pivot.y * tScale * finalScaleY : tdh/2);

    const worldJoints = {};
    worldJoints.torso = {
      ax: tpivX, ay: tpivY, tipX: tpivX, tipY: tpivY,
      worldAngle: tiltAng,
      ppx: ts.pivot ? ts.pivot.x * tScale * finalScaleX : tdw/2,
      ppy: ts.pivot ? ts.pivot.y * tScale * finalScaleY : tdh/2,
      pw: tdw, ph: tdh,
      rad: tiltAng * Math.PI / 180,
      tox: toxS, toy: toyS,
    };

    RigDefs.FK_ORDER.forEach(partId => {
      if (partId === 'torso') return;
      const sp = RigState.get(partId);
      if (!sp.img) return;
      const partDef = RigDefs.getPart(partId);
      const parentId = partDef.parent;
      const sc = sp.scale || 1.0;

      // Dimensiones de la parte — misma fórmula que el original:
      // pw = sp.w * tScale * sc / tsc  (con squash/stretch en finalScaleX/Y)
      const pw = sp.w * tScale * sc / tsc * finalScaleX;
      const ph = sp.h * tScale * sc / tsc * finalScaleY;

      // Pivot offset local (en canvas px)
      const ppx = sp.pivot ? sp.pivot.x * tScale * sc / tsc * finalScaleX : pw / 2;
      const ppy = sp.pivot ? sp.pivot.y * tScale * sc / tsc * finalScaleY : 0;

      // Posición del attach point (ax, ay) en canvas
      // Para hijos del torso: tox + attach.x * tScale / tsc  (fórmula del original)
      // Para hijos de otra parte: tipX/tipY del parent joint
      let ax, ay, parentAngle = 0;
      const parentJoint = parentId !== 'torso' ? worldJoints[parentId] : null;

      if (parentJoint) {
        ax = parentJoint.tipX;
        ay = parentJoint.tipY;
        parentAngle = parentJoint.worldAngle;
      } else if (sp.attach) {
        // Hijo directo del torso: attach está en coords del PNG del torso
        // tox + attach.x * tScale / tsc — luego rotado por el tilt del torso
        const rawAx = tox + sp.attach.x * tScale / tsc * finalScaleX;
        const rawAy = toy + sp.attach.y * tScale / tsc * finalScaleY;
        // Rotar alrededor del pivot del torso
        const tRad  = tiltAng * Math.PI / 180;
        const dax   = rawAx - tpivX, day = rawAy - tpivY;
        ax = tpivX + dax * Math.cos(tRad) - day * Math.sin(tRad);
        ay = tpivY + dax * Math.sin(tRad) + day * Math.cos(tRad);
        parentAngle = tiltAng;
      } else {
        ax = tpivX; ay = tpivY;
      }

      const worldAngle = parentAngle + (angles[partId] ?? 0);
      const rad = worldAngle * Math.PI / 180;

      // Tip del hueso = donde se conecta el siguiente joint
      // Si tiene un hijo con attach, el tip es la posición de ese attach
      // Si no, el tip es el extremo inferior del PNG (ph - ppy a lo largo del hueso)
      const childDef    = RigDefs.PARTS.find(cp => cp.parent === partId && RigState.get(cp.id)?.img);
      const childAttach = childDef ? RigState.get(childDef.id).attach : null;
      let localTipDX, localTipDY;
      if (childAttach) {
        // Attach del hijo en coords locales de esta parte
        const csc = RigState.get(childDef.id).scale || 1.0;
        localTipDX = childAttach.x * tScale * sc / tsc * finalScaleX - ppx;
        localTipDY = childAttach.y * tScale * sc / tsc * finalScaleY - ppy;
      } else {
        localTipDX = 0;
        localTipDY = ph - ppy;
      }
      const tipX = ax + localTipDX * Math.cos(rad) - localTipDY * Math.sin(rad);
      const tipY = ay + localTipDX * Math.sin(rad) + localTipDY * Math.cos(rad);

      worldJoints[partId] = { ax, ay, tipX, tipY, worldAngle, ppx, ppy, pw, ph, rad };
    });

    return { worldJoints, tScale, tsc, tox, toy, tpivX, tpivY, finalScaleX, finalScaleY };
  }

  // Layout sin ángulos — para el editor de ensamblado
  // Usa la MISMA fórmula de escala que FKEngine.compute y que el
  // nano_scene_v4 original: tScale = (baseH / torso.h) * tsc * charScale
  // Todas las partes hijas: pw = sp.w * tScale * sc / tsc
  // attach en canvas:       tox + sp.attach.x * tScale / tsc
  // pivot offset:           sp.pivot.x * tScale * sc / tsc
  function computeAssembledLayout() {
    const ts = RigState.get('torso');
    if (!ts.img) return null;

    const tsc    = ts.scale || 1.0;
    const baseH  = CH * 0.38;                        // altura de referencia del torso en canvas
    const tScale = (baseH / ts.h) * tsc;             // misma fórmula que FKEngine.compute
    const tdw    = ts.w * tScale;
    const tdh    = ts.h * tScale;

    // Posición del torso: centrado horizontalmente, 48% vertical (igual que FK)
    const stageX = CW / 2;
    const stageY = CH * 0.48;
    const tox    = stageX - tdw / 2;
    const toy    = stageY - tdh * 0.52;

    const tpivCX = ts.pivot ? tox + ts.pivot.x * tScale : stageX;
    const tpivCY = ts.pivot ? toy + ts.pivot.y * tScale : stageY;

    const layout = {
      torso: { ox:tox, oy:toy, dw:tdw, dh:tdh, tScale, tsc, pivCX:tpivCX, pivCY:tpivCY }
    };

    ['head','uarm_r','farm_r','uarm_l','farm_l','thigh_r','shin_r','thigh_l','shin_l'].forEach(partId => {
      const sp = RigState.get(partId);
      if (!sp.img) return;
      const partDef  = RigDefs.getPart(partId);
      const parentId = partDef.parent;
      const pl       = layout[parentId];
      if (!pl) return;

      const sc = sp.scale || 1.0;
      const pw = sp.w * tScale * sc / tsc;
      const ph = sp.h * tScale * sc / tsc;

      // ── Posición del attach en canvas ─────────────────────────
      // Hijos directos del torso: attach en coords del PNG del torso
      //   attachCX = tox + attach.x * tScale / tsc
      // Hijos de segundo nivel (farm_r, shin_r...): attach en coords
      //   del PNG del PADRE (uarm_r, thigh_r...)
      //   attachCX = pl.ox + attach.x * tScale * parentSc / tsc
      // Sin attach: usar pivot del padre como fallback
      let attachCX = pl.pivCX, attachCY = pl.pivCY;
      if (sp.attach) {
        if (parentId === 'torso') {
          attachCX = tox + sp.attach.x * tScale / tsc;
          attachCY = toy + sp.attach.y * tScale / tsc;
        } else {
          const parentSc = pl.partSc || 1.0;
          attachCX = pl.ox + sp.attach.x * tScale * parentSc / tsc;
          attachCY = pl.oy + sp.attach.y * tScale * parentSc / tsc;
        }
      }

      const pivOffX = sp.pivot ? sp.pivot.x * tScale * sc / tsc : pw / 2;
      const pivOffY = sp.pivot ? sp.pivot.y * tScale * sc / tsc : 0;

      layout[partId] = {
        ox: attachCX - pivOffX,
        oy: attachCY - pivOffY,
        dw: pw, dh: ph,
        tScale, tsc,
        scale:   tScale / tsc,
        partSc:  sc,
        pivCX:   attachCX,
        pivCY:   attachCY,
        parentId,
      };
    });
    return layout;
  }

  return { compute, computeAssembledLayout, CW, CH };
})();


// ════════════════════════════════════════════════════════════════


// ════════════════════════════════════════════════════════════════
// MODULE: FFDRenderer  v4 — DQS + Adaptive Mesh + WebGL
// ════════════════════════════════════════════════════════════════
const FFDRenderer = (() => {
  let _enabled      = false;
  let _meshRes      = 5;
  let _blendZone    = 0.40;
  let _blendPower   = 2.0;
  let _overlapPct   = 0.08;
  let _overlapAlpha = 0.55;
  let _useWebGL     = true;

  // Fase 1: qué tanto crece la blendZone cuando el ángulo del pliegue es pronunciado
  let _angleAdapt    = 0.6;
  // Fase 2: fuerza del abultamiento lateral (bulge) cerca del pliegue
  let _bulgeStrength = 0.18;

  // Fase 3: correctivos por pose ("Smart Bones") — { partId: [{angleDeg, points:[{t,s,dx,dy}]}] }
  const _poseCorrectives = {};
  let _sculptMode    = false;
  let _sculptPartId  = null;
  // Buffer de edición en vivo (antes de "Guardar correctivo")
  let _pendingPartId   = null;
  let _pendingAngleDeg = 0;
  let _pendingPoints   = [];

  // FFD por parte: toggle individual independiente del global
  const _partEnabled = {};
  RigDefs.FK_ORDER.forEach(id => { _partEnabled[id] = true; });

  function setEnabled(v)              { _enabled = v; }
  function isEnabled()                { return _enabled; }
  function setPartEnabled(partId, v)  { _partEnabled[partId] = v; }
  function isEnabledForPart(partId)   { return _enabled && (_partEnabled[partId] !== false); }
  function getPartEnabled()           { return { ..._partEnabled }; }

  // ════════════════════════════════════════════════════════════════
  // DUAL QUATERNION SKINNING
  // Un dual quaternion representa una rotación + traslación como
  // q = q_rot + ε * q_trans, donde ε² = 0.
  // La interpolación DLB (Dual Linear Blending) evita el
  // candy-wrapper artifact de LBS porque la interpolación de
  // cuaterniones preserva el volumen.
  // ════════════════════════════════════════════════════════════════

  // Crea un dual quaternion a partir de ángulo + traslación
  // rad: ángulo de rotación (radianes)
  // tx, ty: traslación en canvas
  // Retorna { rw, rx, ry, rz, dw, dx, dy, dz }
  // Para rotación 2D: eje = Z, por lo que rx=ry=0
  function _makeDQ(rad, tx, ty) {
    const half = rad / 2;
    const cH = Math.cos(half), sH = Math.sin(half);
    // Quaternion de rotación: q_rot = (cos(θ/2), 0, 0, sin(θ/2))
    const rw = cH, rx = 0, ry = 0, rz = sH;
    // Quaternion de traslación dual: q_dual = 0.5 * t * q_rot
    // donde t = (0, tx, ty, 0) como quaternion puro
    // q_dual = 0.5 * (tx*i + ty*j) * (rw + rz*k)
    const dw = 0.5 * (-tx * rx - ty * ry);          // = 0
    const dx = 0.5 * ( tx * rw + ty * rz);
    const dy = 0.5 * (-tx * rz + ty * rw);
    const dz = 0.5 * ( tx * ry - ty * rx);          // = 0
    return { rw, rx, ry, rz, dw, dx, dy, dz };
  }

  // Interpola dos dual quaternions con peso w (0=A, 1=B)
  // Usa DLB (Dual Linear Blending): blend lineal + renormalización
  function _blendDQ(A, B, w) {
    // Si el producto escalar de las partes reales es negativo,
    // negar B para tomar el camino corto (antipodal flip)
    const dot = A.rw*B.rw + A.rx*B.rx + A.ry*B.ry + A.rz*B.rz;
    const sign = dot < 0 ? -1 : 1;
    const wa = 1 - w, wb = w * sign;
    const rw = wa*A.rw + wb*B.rw;
    const rx = wa*A.rx + wb*B.rx;
    const ry = wa*A.ry + wb*B.ry;
    const rz = wa*A.rz + wb*B.rz;
    const dw = wa*A.dw + wb*B.dw;
    const dx = wa*A.dx + wb*B.dx;
    const dy = wa*A.dy + wb*B.dy;
    const dz = wa*A.dz + wb*B.dz;
    // Renormalizar la parte real
    const len = Math.hypot(rw, rx, ry, rz) || 1;
    return {
      rw: rw/len, rx: rx/len, ry: ry/len, rz: rz/len,
      dw: dw/len, dx: dx/len, dy: dy/len, dz: dz/len,
    };
  }

  // Aplica un dual quaternion a un punto 2D (lx, ly)
  // Para 2D: extraemos la rotación (ángulo) y traslación del DQ
  function _applyDQ(dq, lx, ly) {
    // Ángulo de rotación desde la parte real: θ = 2*atan2(rz, rw)
    const rad = 2 * Math.atan2(dq.rz, dq.rw);
    // Traslación: t = 2 * q_dual * conj(q_rot)
    // Para 2D: tx = 2*(dq.dx*dq.rw - dq.dy*dq.rz + dq.dw*dq.rx - dq.dz*dq.ry)
    //          ty = 2*(dq.dy*dq.rw + dq.dx*dq.rz - dq.dw*dq.ry - dq.dz*dq.rx)
    // Simplificado para rx=ry=0:
    const tx = 2 * (dq.dx*dq.rw - dq.dy*dq.rz);
    const ty = 2 * (dq.dy*dq.rw + dq.dx*dq.rz);
    const cosR = Math.cos(rad), sinR = Math.sin(rad);
    return {
      cx: tx + lx*cosR - ly*sinR,
      cy: ty + lx*sinR + ly*cosR,
    };
  }

  // ════════════════════════════════════════════════════════════════
  // MALLA ADAPTATIVA
  // Genera una lista de filas con diferente densidad de subdivisión.
  // La zona cerca del pivot (blendZone) recibe más filas;
  // las zonas rígidas reciben menos.
  // Retorna array de valores v ∈ [0,1] para las coordenadas de fila.
  // ════════════════════════════════════════════════════════════════
  function _adaptiveRows(rows, blendZone) {
    // Densidad base + acumulación en la zona de blend
    // Distribuimos 60% de filas en la zona blendZone y 40% en el resto
    const vs = [0];
    const denseCount = Math.max(2, Math.round(rows * 0.6));
    const sparseCount = Math.max(1, rows - denseCount);
    // Zona densa: [0 .. blendZone]
    for (let i = 1; i <= denseCount; i++) {
      vs.push((i / denseCount) * blendZone);
    }
    // Zona dispersa: [blendZone .. 1]
    for (let i = 1; i <= sparseCount; i++) {
      vs.push(blendZone + (i / sparseCount) * (1 - blendZone));
    }
    // Eliminar duplicados y ordenar
    return [...new Set(vs.map(v => parseFloat(v.toFixed(6))))].sort((a,b)=>a-b);
  }

  // ════════════════════════════════════════════════════════════════
  // WEBGL RENDERER
  // Un canvas WebGL2 oculto renderiza la malla skinned y el
  // resultado se blitea al canvas 2D de animación.
  // Shaders GLSL:
  //   vertex: aplica la transformación DQ interpolada
  //   fragment: muestrea la textura del PNG
  // ════════════════════════════════════════════════════════════════
  let _gl = null;
  let _glCanvas = null;
  let _glProg = null;
  let _glReady = false;
  let _texCache = new Map();   // img.src → WebGLTexture

  const _VS = `#version 300 es
precision highp float;
in vec2 a_pos;
in vec2 a_uv;
out vec2 v_uv;
uniform vec2 u_canvasSize;
void main() {
  vec2 clip = (a_pos / u_canvasSize) * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  v_uv = a_uv;
}`;

  const _FS = `#version 300 es
precision mediump float;
in vec2 v_uv;
out vec4 fragColor;
uniform sampler2D u_tex;
uniform float u_alpha;
void main() {
  fragColor = texture(u_tex, v_uv) * u_alpha;
}`;

  function _initWebGL() {
    if (_glReady) return true;
    try {
      _glCanvas = document.createElement('canvas');
      _glCanvas.width  = 600;
      _glCanvas.height = 640;
      _gl = _glCanvas.getContext('webgl2', { premultipliedAlpha: false, alpha: true });
      if (!_gl) return false;
      const gl = _gl;

      function _compileShader(src, type) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          console.warn('FFD WebGL shader error:', gl.getShaderInfoLog(s));
          return null;
        }
        return s;
      }
      const vs = _compileShader(_VS, gl.VERTEX_SHADER);
      const fs = _compileShader(_FS, gl.FRAGMENT_SHADER);
      if (!vs || !fs) return false;
      _glProg = gl.createProgram();
      gl.attachShader(_glProg, vs); gl.attachShader(_glProg, fs);
      gl.linkProgram(_glProg);
      if (!gl.getProgramParameter(_glProg, gl.LINK_STATUS)) {
        console.warn('FFD WebGL link error:', gl.getProgramInfoLog(_glProg));
        return false;
      }
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      _glReady = true;
      return true;
    } catch(e) {
      console.warn('FFD WebGL init failed, falling back to 2D:', e);
      return false;
    }
  }

  function _getOrCreateTexture(img) {
    if (_texCache.has(img.src)) return _texCache.get(img.src);
    const gl = _gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    _texCache.set(img.src, tex);
    return tex;
  }

  // Renderiza la malla via WebGL y blitea al ctx 2D
  function _renderMeshWebGL(ctx2d, img, positions, uvs, alpha) {
    const gl = _gl;
    const cW = ctx2d.canvas.width  || 600;
    const cH = ctx2d.canvas.height || 640;
    if (_glCanvas.width !== cW || _glCanvas.height !== cH) {
      _glCanvas.width  = cW;
      _glCanvas.height = cH;
    }
    gl.viewport(0, 0, cW, cH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(_glProg);

    const posLoc = gl.getAttribLocation(_glProg, 'a_pos');
    const uvLoc  = gl.getAttribLocation(_glProg, 'a_uv');
    const szLoc  = gl.getUniformLocation(_glProg, 'u_canvasSize');
    const texLoc = gl.getUniformLocation(_glProg, 'u_tex');
    const alpLoc = gl.getUniformLocation(_glProg, 'u_alpha');

    const dpr = window.devicePixelRatio || 1;
    gl.uniform2f(szLoc, cW / dpr, cH / dpr);
    gl.uniform1i(texLoc, 0);
    gl.uniform1f(alpLoc, alpha ?? 1.0);

    const imgW = img.naturalWidth, imgH = img.naturalHeight;

    // Construir arrays de vértices (triangulados)
    const posArr = [], uvArr = [];
    const rows = positions.length - 1;
    for (let r = 0; r < rows; r++) {
      const cols = positions[r].length - 1;
      for (let c = 0; c < cols; c++) {
        const p00=positions[r][c],   p10=positions[r][c+1];
        const p01=positions[r+1][c], p11=positions[r+1][c+1];
        const u00=uvs[r][c],         u10=uvs[r][c+1];
        const u01=uvs[r+1][c],       u11=uvs[r+1][c+1];
        // Tri 1
        posArr.push(p00.cx,p00.cy, p10.cx,p10.cy, p01.cx,p01.cy);
        uvArr.push(u00.u/imgW,u00.v/imgH, u10.u/imgW,u10.v/imgH, u01.u/imgW,u01.v/imgH);
        // Tri 2
        posArr.push(p10.cx,p10.cy, p11.cx,p11.cy, p01.cx,p01.cy);
        uvArr.push(u10.u/imgW,u10.v/imgH, u11.u/imgW,u11.v/imgH, u01.u/imgW,u01.v/imgH);
      }
    }

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(posArr), gl.STREAM_DRAW);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvArr), gl.STREAM_DRAW);
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, _getOrCreateTexture(img));
    gl.drawArrays(gl.TRIANGLES, 0, posArr.length / 2);

    gl.deleteBuffer(posBuf);
    gl.deleteBuffer(uvBuf);

    // Blitear el canvas WebGL al canvas 2D
    ctx2d.drawImage(_glCanvas, 0, 0);
  }

  // ════════════════════════════════════════════════════════════════
  // SKINNED MESH con DQS
  // ════════════════════════════════════════════════════════════════

  function _xform(lx, ly, ax, ay, rad) {
    return {
      cx: ax + lx * Math.cos(rad) - ly * Math.sin(rad),
      cy: ay + lx * Math.sin(rad) + ly * Math.cos(rad),
    };
  }

  function _boneWeight(distNorm, bZone) {
    if (distNorm >= bZone) return 1.0;
    const t = distNorm / bZone;
    const s = t * t * (3 - 2 * t);
    return Math.pow(s, 1 / _blendPower);
  }

  // ── Fase 1: blend zone adaptativo al ángulo del pliegue ──────────
  function _normalizeAngleDeg(deg) {
    let d = deg % 360;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return d;
  }

  function _effectiveBZone(partId, partDef, bendDeg) {
    const baseBZone = partId === 'head' ? 0.12 : _blendZone;
    if (!partDef || _angleAdapt <= 0) return baseBZone;
    const range = Math.max(Math.abs(partDef.angleMax ?? 90), Math.abs(partDef.angleMin ?? -90)) || 90;
    const angleFactor = Math.min(1, Math.abs(bendDeg) / range);
    // Crecimiento pequeño y acotado (máx +0.08 absoluto). Un bZone demasiado
    // grande en ángulos extremos hace que CADA fila de la malla rote con un
    // peso distinto sobre una diferencia angular enorme — el resultado no es
    // un pliegue suave sino un corte/tijera visible (la punta de la parte
    // deja de ser 100% rígida). Mantener el crecimiento chico preserva
    // siempre una zona rígida al final de la parte.
    const maxGrowth = 0.08;
    return baseBZone + maxGrowth * angleFactor * _angleAdapt;
  }

  // ── Fase 2: curva de campana confinada a la blend zone (para el bulge) ──
  function _bellCurve(t, bZone) {
    if (t <= 0 || t >= bZone) return 0;
    return Math.sin(Math.PI * t / bZone);
  }

  // ── Fase 3: sampler genérico por distancia inversa sobre un set de puntos (t,s,dx,dy) ──
  function _sampleRawPoints(points, t, s) {
    let dx = 0, dy = 0, wSum = 0;
    for (const pt of points) {
      const dt = t - pt.t, ds = s - pt.s;
      const w = 1 / (dt*dt + ds*ds + 0.0025);
      dx += pt.dx * w; dy += pt.dy * w; wSum += w;
    }
    if (wSum <= 0) return { dx: 0, dy: 0 };
    return { dx: dx / wSum, dy: dy / wSum };
  }

  // Combina todos los correctivos guardados de una parte, ponderando por
  // cercanía angular al pliegue actual (se desvanece a 0 más allá de ±45°)
  function _sampleCorrectives(partId, bendDeg, t, s) {
    const list = _poseCorrectives[partId];
    if (!list || !list.length) return { dx: 0, dy: 0 };
    let dx = 0, dy = 0, totalAngW = 0;
    for (const corr of list) {
      const angDist = Math.abs(_normalizeAngleDeg(bendDeg - corr.angleDeg));
      if (angDist > 45) continue;
      const angW = 1 - (angDist / 45);
      if (!corr.points || !corr.points.length) continue;
      const avg = _sampleRawPoints(corr.points, t, s);
      dx += avg.dx * angW; dy += avg.dy * angW; totalAngW += angW;
    }
    const norm = Math.max(1, totalAngW);
    return { dx: dx / norm, dy: dy / norm };
  }

  function _buildSkinnedMesh(partId, joint, worldJoints) {
    const { ax, ay, rad, pw, ph, ppx, ppy } = joint;
    const cols = _meshRes;

    const partDef     = RigDefs.getPart(partId);
    const parentId    = partDef?.parent;
    const parentJoint = parentId ? worldJoints[parentId] : null;
    const pRad        = parentJoint ? parentJoint.rad : 0;

    // Ángulo local del pliegue (esta parte respecto a su padre) — usado por Fases 1-3
    const bendDeg = _normalizeAngleDeg((rad - pRad) * 180 / Math.PI);
    const bendRad = bendDeg * Math.PI / 180;

    // Eje anatómico en espacio local
    let axisLx = 0, axisLy = 1;
    const childDef = RigDefs.PARTS.find(cp => cp.parent === partId);
    const childJoint = childDef ? worldJoints[childDef.id] : null;
    if (childJoint) {
      // Calcular la dirección del hijo en el espacio local del joint
      const dx = childJoint.ax - ax;
      const dy = childJoint.ay - ay;
      const cosR = Math.cos(rad);
      const sinR = Math.sin(rad);
      axisLx = dx * cosR + dy * sinR;
      axisLy = -dx * sinR + dy * cosR;
    } else {
      // Si no tiene hijo, el eje va desde el pivot al centro de la imagen de la parte (en espacio local escalado)
      axisLx = (pw / 2) - ppx;
      axisLy = (ph / 2) - ppy;
      if (axisLx === 0 && axisLy === 0) {
        axisLy = 1; // Fallback al eje vertical por defecto si el pivot está exactamente en el centro
      }
    }
    const axisLen = Math.hypot(axisLx, axisLy) || 1;
    axisLx /= axisLen; axisLy /= axisLen;
    // Eje perpendicular al anatómico — usado por el bulge (Fase 2) y los correctivos (Fase 3)
    const perpLx = -axisLy, perpLy = axisLx;

    const corners = [
      { lx:-ppx, ly:-ppy }, { lx:pw-ppx, ly:-ppy },
      { lx:-ppx, ly:ph-ppy }, { lx:pw-ppx, ly:ph-ppy },
    ];
    const maxProj = Math.max(...corners.map(c => c.lx*axisLx + c.ly*axisLy), 0.001);
    const maxPerp = Math.max(...corners.map(c => Math.abs(c.lx*perpLx + c.ly*perpLy)), 0.001);

    // Fase 1: blend zone adaptada al ángulo del pliegue (en vez de un valor fijo)
    const bZone = _effectiveBZone(partId, partDef, bendDeg);
    const rowVs = _adaptiveRows(_meshRes, bZone);

    // Dual quaternions para los dos huesos
    const dqB = _makeDQ(rad, ax, ay);
    const dqA = _makeDQ(pRad, ax, ay);

    const canDeform      = !!(parentJoint && partId !== 'torso');
    const hasCorrectives = !!(_poseCorrectives[partId] && _poseCorrectives[partId].length);
    const hasPending      = (partId === _pendingPartId && _pendingPoints.length > 0);

    const verts = [];
    const vertLocal = [];
    for (let ri = 0; ri < rowVs.length; ri++) {
      const row = [];
      const rowLocal = [];
      for (let c = 0; c <= cols; c++) {
        const lx = (c / cols) * pw - ppx;
        const ly = rowVs[ri] * ph - ppy;

        if (!canDeform) {
          row.push(_xform(lx, ly, ax, ay, rad));
          rowLocal.push({ lx, ly, t:0, s:0 });
          continue;
        }

        // Peso DQS basado en proyección axial
        const proj     = lx * axisLx + ly * axisLy;
        const projNorm = Math.max(0, proj / maxProj);
        const perp     = lx * perpLx + ly * perpLy;
        const perpNorm = maxPerp > 0.001 ? perp / maxPerp : 0;
        const w        = _boneWeight(projNorm, bZone);

        // Fase 2: bulge lateral — empuja el vértice hacia afuera del eje anatómico
        // cerca del pliegue, proporcional a qué tan doblada está la articulación
        let lx2 = lx, ly2 = ly;
        if (_bulgeStrength > 0) {
          const bell = _bellCurve(projNorm, bZone);
          const bulgeFactor = 1 + _bulgeStrength * bell * Math.abs(Math.sin(bendRad));
          const perpComp2 = perp * bulgeFactor;
          lx2 = proj*axisLx + perpComp2*perpLx;
          ly2 = proj*axisLy + perpComp2*perpLy;
        }

        // Fase 3: correctivos por pose — offsets esculpidos a mano por el usuario
        let lx3 = lx2, ly3 = ly2;
        if (hasPending) {
          const pend = _sampleRawPoints(_pendingPoints, projNorm, perpNorm);
          lx3 += pend.dx; ly3 += pend.dy;
        }
        if (hasCorrectives) {
          const corr = _sampleCorrectives(partId, bendDeg, projNorm, perpNorm);
          lx3 += corr.dx; ly3 += corr.dy;
        }

        // Blend DQ entre padre (w=0) y propio (w=1)
        const dqBlended = _blendDQ(dqA, dqB, w);
        row.push(_applyDQ(dqBlended, lx3, ly3));
        rowLocal.push({ lx, ly, t:projNorm, s:perpNorm });
      }
      verts.push(row);
      vertLocal.push(rowLocal);
    }
    return { verts, rowVs, vertLocal, bendDeg };
  }

  function _buildUVs(imgW, imgH, rowVs) {
    const cols = _meshRes;
    const uvs = [];
    for (const v of rowVs) {
      const row = [];
      for (let c = 0; c <= cols; c++) {
        row.push({ u: (c/cols)*imgW, v: v*imgH });
      }
      uvs.push(row);
    }
    return uvs;
  }

  // ── Canvas 2D fallback (para cuando WebGL no está disponible) ──
  function _drawTriangle(ctx, img, imgW, imgH,
    dx0,dy0, dx1,dy1, dx2,dy2,
    sx0,sy0, sx1,sy1, sx2,sy2
  ) {
    const det = (sx1-sx0)*(sy2-sy0) - (sx2-sx0)*(sy1-sy0);
    if (Math.abs(det) < 0.001) return;
    const a = ((dx1-dx0)*(sy2-sy0) - (dx2-dx0)*(sy1-sy0)) / det;
    const b = ((dx2-dx0)*(sx1-sx0) - (dx1-dx0)*(sx2-sx0)) / det;
    const c = dx0 - a*sx0 - b*sy0;
    const d = ((dy1-dy0)*(sy2-sy0) - (dy2-dy0)*(sy1-sy0)) / det;
    const e = ((dy2-dy0)*(sx1-sx0) - (dy1-dy0)*(sx2-sx0)) / det;
    const f = dy0 - d*sx0 - e*sy0;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(dx0,dy0); ctx.lineTo(dx1,dy1); ctx.lineTo(dx2,dy2);
    ctx.closePath(); ctx.clip();
    ctx.transform(a, d, b, e, c, f);
    ctx.drawImage(img, 0, 0, imgW, imgH);
    ctx.restore();
  }

  function _renderMesh2D(ctx, img, verts, uvs, alpha) {
    const imgW = img.naturalWidth, imgH = img.naturalHeight;
    if (alpha !== undefined && alpha !== 1) ctx.globalAlpha = alpha;
    for (let r = 0; r < verts.length - 1; r++) {
      const cols = verts[r].length - 1;
      for (let c = 0; c < cols; c++) {
        const v00=verts[r][c],   v10=verts[r][c+1];
        const v01=verts[r+1][c], v11=verts[r+1][c+1];
        const u00=uvs[r][c],     u10=uvs[r][c+1];
        const u01=uvs[r+1][c],   u11=uvs[r+1][c+1];
        _drawTriangle(ctx, img, imgW, imgH,
          v00.cx,v00.cy, v10.cx,v10.cy, v01.cx,v01.cy,
          u00.u, u00.v,  u10.u, u10.v,  u01.u, u01.v);
        _drawTriangle(ctx, img, imgW, imgH,
          v10.cx,v10.cy, v11.cx,v11.cy, v01.cx,v01.cy,
          u10.u, u10.v,  u11.u, u11.v,  u01.u, u01.v);
      }
    }
    if (alpha !== undefined && alpha !== 1) ctx.globalAlpha = 1;
  }

  function _renderOverlap(ctx, img, verts, uvs, overlapCount) {
    const imgW = img.naturalWidth, imgH = img.naturalHeight;
    ctx.globalAlpha = _overlapAlpha;
    for (let r = 0; r < Math.min(overlapCount, verts.length-1); r++) {
      const cols = verts[r].length - 1;
      for (let c = 0; c < cols; c++) {
        const v00=verts[r][c],   v10=verts[r][c+1];
        const v01=verts[r+1][c], v11=verts[r+1][c+1];
        const u00=uvs[r][c],     u10=uvs[r][c+1];
        const u01=uvs[r+1][c],   u11=uvs[r+1][c+1];
        _drawTriangle(ctx, img, imgW, imgH,
          v00.cx,v00.cy, v10.cx,v10.cy, v01.cx,v01.cy,
          u00.u, u00.v,  u10.u, u10.v,  u01.u, u01.v);
        _drawTriangle(ctx, img, imgW, imgH,
          v10.cx,v10.cy, v11.cx,v11.cy, v01.cx,v01.cy,
          u10.u, u10.v,  u11.u, u11.v,  u01.u, u01.v);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ── Fase 3: API de correctivos por pose ──────────────────────────
  function getMeshInfo(partId, joint, worldJoints) {
    return _buildSkinnedMesh(partId, joint, worldJoints);
  }

  function bendAngleFor(partId, worldJoints) {
    const partDef = RigDefs.getPart(partId);
    const joint = worldJoints?.[partId];
    const parentJoint = partDef?.parent ? worldJoints?.[partDef.parent] : null;
    if (!joint || !parentJoint) return 0;
    return _normalizeAngleDeg((joint.rad - parentJoint.rad) * 180 / Math.PI);
  }

  function isSculptMode()        { return _sculptMode; }
  function setSculptMode(v)      { _sculptMode = !!v; if (!_sculptMode) { _sculptPartId = null; discardPending(); } }
  function getSculptPart()       { return _sculptPartId; }
  function setSculptPart(id)     { if (id !== _sculptPartId) discardPending(); _sculptPartId = id; }

  // Actualiza (o crea) el offset en vivo de un vértice mientras se arrastra —
  // no queda guardado hasta llamar a commitPending()
  function stagePointDelta(partId, bendDeg, ri, c, t, s, dx, dy) {
    if (partId !== _pendingPartId) { _pendingPoints = []; }
    _pendingPartId = partId; _pendingAngleDeg = bendDeg;
    let pt = _pendingPoints.find(p => p.ri === ri && p.c === c);
    if (!pt) { pt = { ri, c, t, s, dx:0, dy:0 }; _pendingPoints.push(pt); }
    pt.dx = dx; pt.dy = dy;
  }

  function getPendingPoints() { return _pendingPoints; }

  function commitPending() {
    if (!_pendingPartId || !_pendingPoints.length) return false;
    saveCorrective(_pendingPartId, _pendingAngleDeg, _pendingPoints.map(p => ({ t:p.t, s:p.s, dx:p.dx, dy:p.dy })));
    _pendingPoints = [];
    return true;
  }

  function discardPending() { _pendingPoints = []; }

  // Guarda o actualiza (si ya hay uno a <5° de este ángulo) un correctivo
  function saveCorrective(partId, bendDeg, points) {
    if (!points || !points.length) return;
    if (!_poseCorrectives[partId]) _poseCorrectives[partId] = [];
    const list = _poseCorrectives[partId];
    const idx = list.findIndex(c => Math.abs(_normalizeAngleDeg(c.angleDeg - bendDeg)) < 5);
    const entry = { angleDeg: bendDeg, points };
    if (idx >= 0) list[idx] = entry; else list.push(entry);
  }

  // Elimina el correctivo más cercano (dentro de ±10°) al ángulo dado
  function deleteCorrectiveNear(partId, bendDeg) {
    const list = _poseCorrectives[partId];
    if (!list) return false;
    const idx = list.findIndex(c => Math.abs(_normalizeAngleDeg(c.angleDeg - bendDeg)) < 10);
    if (idx >= 0) { list.splice(idx, 1); return true; }
    return false;
  }

  function getCorrectivesForPart(partId) { return _poseCorrectives[partId] || []; }

  // Para exportar/importar el personaje completo
  function getPoseCorrectives() { return JSON.parse(JSON.stringify(_poseCorrectives)); }
  function setPoseCorrectives(data) {
    Object.keys(_poseCorrectives).forEach(k => delete _poseCorrectives[k]);
    if (data && typeof data === 'object') {
      Object.entries(data).forEach(([k, v]) => { if (Array.isArray(v)) _poseCorrectives[k] = v; });
    }
  }

  // ── API pública ───────────────────────────────────────────────
  function drawPart(ctx, partId, joint, img, sp, worldJoints) {
    if (!img || !joint) return;
    // La cabeza siempre se dibuja con rotación rígida — sin deformación de malla
    if (partId === 'head') {
      const { ax, ay, ppx, ppy, pw, ph, rad } = joint;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(rad);
      ctx.translate(-ax, -ay);
      ctx.drawImage(img, ax - ppx, ay - ppy, pw, ph);
      ctx.restore();
      return;
    }
    const wj = worldJoints ?? window._worldJoints ?? {};
    const { verts, rowVs } = _buildSkinnedMesh(partId, joint, wj);
    const uvs = _buildUVs(img.naturalWidth, img.naturalHeight, rowVs);

    // Intentar WebGL; si falla, usar Canvas 2D
    const webglOk = _useWebGL && _initWebGL();
    if (webglOk) {
      _renderMeshWebGL(ctx, img, verts, uvs, 1.0);
    } else {
      _renderMesh2D(ctx, img, verts, uvs);
    }

    // Soft overlap (siempre en 2D, es una franja pequeña)
    const partDef = RigDefs.getPart(partId);
    if (partDef?.parent && _overlapPct > 0) {
      const overlapCount = Math.max(1, Math.ceil(_overlapPct * rowVs.length));
      _renderOverlap(ctx, img, verts, uvs, overlapCount);
    }
  }

  // Invalida la caché de texturas WebGL cuando se carga una nueva imagen
  function invalidateTexCache(src) {
    if (_texCache.has(src)) {
      const gl = _gl;
      if (gl) gl.deleteTexture(_texCache.get(src));
      _texCache.delete(src);
    }
  }

  // ── UI ────────────────────────────────────────────────────────
  function buildUI() {
    const topBtns = document.querySelector('.top-btns');
    if (!topBtns || document.getElementById('ffd-toggle-btn')) return;

    const sep = document.createElement('div');
    sep.className = 'sep';
    topBtns.insertBefore(sep, topBtns.firstChild);

    const btn = document.createElement('button');
    btn.id = 'ffd-toggle-btn';
    btn.className = 'top-btn';
    btn.title = 'FFD v4 — Dual Quaternion Skinning + Adaptive Mesh + WebGL';
    btn.textContent = '◈ FFD';
    _applyBtnStyle(btn, false);
    btn.onclick = () => {
      _enabled = !_enabled;
      _applyBtnStyle(btn, _enabled);
      _updatePanel();
      _redrawHost();
      _notify(_enabled ? '◈ FFD v4 ON — DQS + WebGL' : '◈ FFD OFF — modo clásico PNG');
    };
    topBtns.insertBefore(btn, topBtns.firstChild);

    const panel = document.createElement('div');
    panel.id = 'ffd-panel';
    panel.style.cssText = [
      'display:none;position:absolute;top:56px;right:0;z-index:200;',
      'background:rgba(15,15,20,.97);border:1px solid rgba(148,163,184,.2);',
      'border-radius:4px;padding:14px 16px;min-width:252px;',
      'box-shadow:0 8px 32px rgba(0,0,0,.6);',
    ].join('');
    panel.innerHTML = `
      <div style="font-size:.55rem;letter-spacing:3px;color:#a8b3cf;margin-bottom:12px">◈ FFD CONFIG</div>
      <div style="display:flex;flex-direction:column;gap:9px">
        <div>
          <div style="display:flex;justify-content:space-between;font-size:.6rem;color:#a8b3cf;margin-bottom:3px">
            <span>Resolución malla</span><b id="ffd-res-val" style="color:#27d7c4">4×4</b></div>
          <input type="range" id="ffd-res" min="2" max="8" step="1" value="4"
            style="width:100%;accent-color:#27d7c4" oninput="FFDRenderer._setRes(+this.value)">
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;font-size:.6rem;color:#a8b3cf;margin-bottom:3px">
            <span>Zona de blend</span><b id="ffd-zone-val" style="color:#aa55ff">40%</b></div>
          <input type="range" id="ffd-zone" min="10" max="80" step="5" value="40"
            style="width:100%;accent-color:#aa55ff" oninput="FFDRenderer._setZone(this.value/100)">
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;font-size:.6rem;color:#a8b3cf;margin-bottom:3px">
            <span>Suavidad curva</span><b id="ffd-power-val" style="color:#ff55cc">media</b></div>
          <input type="range" id="ffd-power" min="10" max="50" step="5" value="20"
            style="width:100%;accent-color:#ff55cc" oninput="FFDRenderer._setPower(this.value/10)">
        </div>
        <div style="border-top:1px solid rgba(148,163,184,.13);padding-top:9px">
          <div style="font-size:.52rem;letter-spacing:2px;color:#a8b3cf;margin-bottom:7px">ÁNGULOS PRONUNCIADOS</div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:.6rem;color:#a8b3cf;margin-bottom:3px">
              <span>Adaptación angular</span><b id="ffd-angleadapt-val" style="color:#5ecbff">60%</b></div>
            <input type="range" id="ffd-angleadapt" min="0" max="100" step="5" value="60"
              style="width:100%;accent-color:#5ecbff" oninput="FFDRenderer._setAngleAdapt(this.value/100)">
          </div>
          <div style="margin-top:7px">
            <div style="display:flex;justify-content:space-between;font-size:.6rem;color:#a8b3cf;margin-bottom:3px">
              <span>Fuerza de bulge</span><b id="ffd-bulge-val" style="color:#ff9d5e">30%</b></div>
            <input type="range" id="ffd-bulge" min="0" max="100" step="5" value="30"
              style="width:100%;accent-color:#ff9d5e" oninput="FFDRenderer._setBulgeStrength(this.value/100*0.6)">
          </div>
        </div>
        <div style="border-top:1px solid rgba(148,163,184,.13);padding-top:9px">
          <div style="font-size:.52rem;letter-spacing:2px;color:#a8b3cf;margin-bottom:7px">SOFT OVERLAP</div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:.6rem;color:#a8b3cf;margin-bottom:3px">
              <span>Extensión</span><b id="ffd-ovlap-val" style="color:#ffaa44">8%</b></div>
            <input type="range" id="ffd-ovlap" min="0" max="25" step="1" value="8"
              style="width:100%;accent-color:#ffaa44" oninput="FFDRenderer._setOverlap(this.value/100)">
          </div>
          <div style="margin-top:7px">
            <div style="display:flex;justify-content:space-between;font-size:.6rem;color:#a8b3cf;margin-bottom:3px">
              <span>Opacidad overlap</span><b id="ffd-alpha-val" style="color:#44ffaa">55%</b></div>
            <input type="range" id="ffd-alpha" min="15" max="80" step="5" value="55"
              style="width:100%;accent-color:#44ffaa" oninput="FFDRenderer._setAlpha(this.value/100)">
          </div>
        </div>
        <div style="border-top:1px solid rgba(148,163,184,.13);padding-top:9px">
          <div style="font-size:.52rem;letter-spacing:2px;color:#a8b3cf;margin-bottom:7px">CORRECTIVOS POR POSE</div>
          <div style="font-size:.56rem;color:rgba(168,179,207,.75);line-height:1.4;margin-bottom:7px">
            Congelá un frame en el editor de animación, activá escultura, clickeá una extremidad
            y arrastrá sus puntos. Se guardan atados al ángulo actual.
          </div>
          <button type="button" id="ffd-sculpt-btn"
            style="width:100%;padding:6px;font-size:.6rem;letter-spacing:1px;border-radius:4px;
                   border:1px solid rgba(255,228,94,.4);color:#ffe45e;background:transparent;cursor:pointer;margin-bottom:6px"
            onclick="FFDRenderer._sculptToggle(this)">✎ Escultura: OFF</button>
          <div style="display:flex;gap:6px">
            <button type="button"
              style="flex:1;padding:6px;font-size:.58rem;border-radius:4px;border:1px solid rgba(68,255,170,.4);
                     color:#44ffaa;background:transparent;cursor:pointer"
              onclick="FFDRenderer._sculptSave()">💾 Guardar</button>
            <button type="button"
              style="flex:1;padding:6px;font-size:.58rem;border-radius:4px;border:1px solid rgba(148,163,184,.4);
                     color:#a8b3cf;background:transparent;cursor:pointer"
              onclick="FFDRenderer._sculptDiscardBtn()">↺ Descartar</button>
          </div>
          <button type="button"
            style="width:100%;margin-top:6px;padding:6px;font-size:.58rem;border-radius:4px;border:1px solid rgba(255,90,90,.4);
                   color:#ff8a8a;background:transparent;cursor:pointer"
            onclick="FFDRenderer._sculptDelete()">🗑 Borrar correctivo de este ángulo</button>
        </div>
      </div>`;
    document.querySelector('.topbar').style.position = 'relative';
    document.querySelector('.topbar').appendChild(panel);

    document.addEventListener('click', e => {
      if (!btn.contains(e.target) && !panel.contains(e.target))
        panel.style.display = 'none';
    });
  }

  function _applyBtnStyle(btn, on) {
    btn.style.cssText = on
      ? 'border-color:rgba(170,85,255,.7);color:#cc88ff;background:rgba(170,85,255,.12);'
      : 'border-color:rgba(170,85,255,.3);color:#aa55ff;';
  }

  function _updatePanel() {
    const panel = document.getElementById('ffd-panel');
    if (!panel) return;
    panel.style.display = (_enabled && panel.style.display === 'none') ? 'block' : 'none';
  }

  // Notifica al usuario usando el sistema de toasts disponible en cada página
  function _notify(msg) {
    if (typeof UI !== 'undefined' && UI.toast) UI.toast(msg);
    else if (typeof toast === 'function') toast(msg);
  }

  // Redibuja el host solo si aplica: el editor de personajes necesita un
  // redraw explícito del frame congelado; el compilador de escenas ya
  // redibuja su propio loop y no lo necesita.
  function _redrawHost() {
    if (typeof AnimRenderer !== 'undefined' && typeof App !== 'undefined' && App.mode === 'preview') {
      AnimRenderer.drawFrozenFrame();
    }
  }

  function _redraw() {
    if (_enabled) _redrawHost();
  }

  function _setRes(v) {
    _meshRes = Math.max(2, Math.min(16, v));
    const el = document.getElementById('ffd-res-val');
    const approxRows = Math.round(_meshRes * 1.6);
    if (el) el.textContent = `${_meshRes} base (~${approxRows} adapt)`;
    _redraw();
  }

  function _toggleWebGL(forceVal) {
    _useWebGL = (forceVal !== undefined) ? !!forceVal : !_useWebGL;
    const btn = document.getElementById('ffd-webgl-btn');
    if (btn) {
      btn.textContent = _useWebGL ? 'ON' : 'OFF';
      btn.style.background = _useWebGL ? 'rgba(39,215,196,.1)' : 'rgba(255,255,255,.04)';
      btn.style.color = _useWebGL ? '#27d7c4' : '#a8b3cf';
      btn.style.borderColor = _useWebGL ? 'rgba(39,215,196,.4)' : 'rgba(148,163,184,.2)';
    }
    // Invalidar caché de texturas al cambiar de modo
    _texCache.clear();
    _redraw();
    _notify(_useWebGL ? '◈ WebGL ON — render GPU' : '◈ WebGL OFF — Canvas 2D');
  }

  function _setZone(v) {
    _blendZone = Math.max(0.1, Math.min(0.85, parseFloat(v)));
    const el = document.getElementById('ffd-zone-val');
    if (el) el.textContent = Math.round(_blendZone*100)+'%';
    _redraw();
  }

  function _setPower(v) {
    _blendPower = Math.max(1, Math.min(5, parseFloat(v)));
    const LABELS = [[1,'lineal'],[1.5,'suave'],[2,'media'],[3,'cúbica'],[4,'muy suave'],[5,'máx']];
    const label = LABELS.reduce((a,b) => Math.abs(b[0]-_blendPower)<Math.abs(a[0]-_blendPower)?b:a)[1];
    const el = document.getElementById('ffd-power-val');
    if (el) el.textContent = label;
    _redraw();
  }

  function _setOverlap(v) {
    _overlapPct = Math.max(0, Math.min(0.25, parseFloat(v)));
    const el = document.getElementById('ffd-ovlap-val');
    if (el) el.textContent = Math.round(_overlapPct*100)+'%';
    _redraw();
  }

  function _setAlpha(v) {
    _overlapAlpha = Math.max(0.15, Math.min(0.8, parseFloat(v)));
    const el = document.getElementById('ffd-alpha-val');
    if (el) el.textContent = Math.round(_overlapAlpha*100)+'%';
    _redraw();
  }

  function _setAngleAdapt(v) {
    _angleAdapt = Math.max(0, Math.min(1, parseFloat(v)));
    const el = document.getElementById('ffd-angleadapt-val');
    if (el) el.textContent = Math.round(_angleAdapt*100)+'%';
    _redraw();
  }

  function _setBulgeStrength(v) {
    _bulgeStrength = Math.max(0, Math.min(0.6, parseFloat(v)));
    const el = document.getElementById('ffd-bulge-val');
    if (el) el.textContent = Math.round((_bulgeStrength/0.6)*100)+'%';
    _redraw();
  }

  // ── Wrappers de UI para el modo escultura (Fase 3) ──────────────
  function _sculptToggle(btn) {
    const on = !_sculptMode;
    setSculptMode(on);
    if (btn) {
      btn.textContent = on ? '✎ Escultura: ON' : '✎ Escultura: OFF';
      btn.style.background  = on ? 'rgba(255,228,94,.18)' : 'transparent';
      btn.style.borderColor = on ? 'rgba(255,228,94,.7)'  : 'rgba(255,228,94,.4)';
    }
    _notify(on
      ? '✎ Escultura activa — clickeá una extremidad posada y arrastrá sus puntos'
      : '✎ Escultura desactivada');
    _redrawHost();
  }

  function _sculptSave() {
    const ok = commitPending();
    _notify(ok ? '✓ Correctivo guardado para esta pose' : '⚠ Arrastrá al menos un punto antes de guardar');
    _redrawHost();
  }

  function _sculptDiscardBtn() {
    discardPending();
    _notify('Cambios sin guardar descartados');
    _redrawHost();
  }

  function _sculptDelete() {
    if (!_sculptPartId || !window._worldJoints) {
      _notify('⚠ Activá escultura y seleccioná una extremidad primero');
      return;
    }
    const bendDeg = bendAngleFor(_sculptPartId, window._worldJoints);
    const ok = deleteCorrectiveNear(_sculptPartId, bendDeg);
    _notify(ok ? '🗑 Correctivo eliminado' : 'No hay correctivo guardado cerca de este ángulo');
    _redrawHost();
  }

  return {
    setEnabled, isEnabled, setPartEnabled, isEnabledForPart, getPartEnabled,
    drawPart, buildUI, invalidateTexCache,
    _setRes, _setZone, _setPower, _setOverlap, _setAlpha, _toggleWebGL,
    _setAngleAdapt, _setBulgeStrength,
    _sculptToggle, _sculptSave, _sculptDiscardBtn, _sculptDelete,
    // Fase 3 — correctivos por pose
    getMeshInfo, bendAngleFor,
    isSculptMode, setSculptMode, getSculptPart, setSculptPart,
    stagePointDelta, getPendingPoints, commitPending, discardPending,
    saveCorrective, deleteCorrectiveNear, getCorrectivesForPart,
    getPoseCorrectives, setPoseCorrectives,
  };
})();



// ── MFMenu: solo CSS, sin dependencias ───────────────────────────
const MFMenu = {
  toggle(id) {
    const panel = document.getElementById(id + '-panel');
    if (!panel) return;
    const isOpen = panel.classList.contains('open');
    document.querySelectorAll('.mf-dd-panel.open').forEach(p => p.classList.remove('open'));
    if (!isOpen) panel.classList.add('open');
  },
  close() {
    document.querySelectorAll('.mf-dd-panel.open').forEach(p => p.classList.remove('open'));
  },
};
document.addEventListener('click', e => {
  if (!e.target.closest('.mf-dropdown')) MFMenu.close();
});

// ── Autoguardado + biblioteca: todo dentro de DOMContentLoaded ───
document.addEventListener('DOMContentLoaded', () => {

  let _sceneLocalId = null;
  let _isDirty      = false;

  function _getSceneData() {
    try { return typeof buildSaveData === 'function' ? buildSaveData() : null; }  // buildSaveData definida en scope global
    catch(e) { console.warn('[MF] _getSceneData:', e); return null; }
  }

  function saveSceneToLibrary() {
    // Verificar que haya datos antes de abrir el modal
    const probe = _getSceneData();
    if (!probe) { toast('⚠ No hay escena para guardar'); return; }
    const input = document.getElementById('save-scene-name');
    if (input) input.value = window._sceneCurrentName || probe.name || '';
    const overlay = document.getElementById('modal-save-scene');
    if (overlay) { overlay.style.display = 'flex'; setTimeout(() => input && input.focus(), 80); }
  }
  window._mfSaveScene = saveSceneToLibrary;

  window._mfConfirmSaveScene = async function() {
    const input = document.getElementById('save-scene-name');
    const name  = input ? input.value.trim() : '';
    if (!name) {
      if (input) { input.style.borderColor = '#fb7185'; setTimeout(() => input.style.borderColor = '', 1200); }
      return;
    }
    window._sceneCurrentName = name;
    const data = _getSceneData();
    if (!data) { toast('⚠ No hay escena para guardar'); _mfCloseSceneModal(); return; }
    data.name = name;
    try {
      if (_sceneLocalId) data._localId = _sceneLocalId;
      const id = await LocalDB.saveScene(data);
      _sceneLocalId = id; _isDirty = false;
      _mfCloseSceneModal();
      toast('✓ Guardada como "' + name + '"');
    } catch(e) { toast('⚠ Error al guardar: ' + (e.message || e)); }
  };

  function _mfCloseSceneModal() {
    const overlay = document.getElementById('modal-save-scene');
    if (overlay) overlay.style.display = 'none';
  }
  window._mfCloseSceneModal = _mfCloseSceneModal;

  async function _autosave() {
    if (!_isDirty) return;
    const data = _getSceneData();
    if (!data) return;
    try {
      if (_sceneLocalId) data._localId = _sceneLocalId;
      await LocalDB.setAutosave('scene', data);
      _isDirty = false;
    } catch(e) { console.warn('[MF] scene autosave:', e); }
  }

  document.addEventListener('mouseup',  () => { _isDirty = true; });
  document.addEventListener('touchend', () => { _isDirty = true; });
  setInterval(_autosave, 30000);
  window.addEventListener('beforeunload', _autosave);

  async function _restoreAutosave() {
    try {
      const saved = await LocalDB.getAutosave('scene');
      if (!saved || !saved.characters?.length) return;
      const elapsed = saved._autosavedAt
        ? Math.round((Date.now() - new Date(saved._autosavedAt)) / 60000) : null;
      const t = elapsed === null ? '' : elapsed < 1 ? ' · hace menos de 1 min' : ` · hace ${elapsed} min`;
      const n = saved.characters.length;
      _showPrompt(saved, `${n} personaje${n !== 1 ? 's' : ''}${t}`);
    } catch(e) { console.warn('[MF] scene restore error:', e); }
  }

  function _showPrompt(data, subtitle) {
    document.getElementById('mf-scene-restore')?.remove();
    const p = document.createElement('div');
    p.id = 'mf-scene-restore';
    p.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:var(--card2);border:1px solid rgba(255,120,50,.4);padding:12px 18px;z-index:9999;display:flex;align-items:center;gap:14px;font-family:Instrument Sans,sans-serif;font-size:.78rem;color:var(--text);box-shadow:0 8px 28px rgba(0,0,0,.6);min-width:340px;max-width:90vw';
    p.innerHTML = `
      <div style="flex:1;line-height:1.4"><span style="color:var(--acc);font-weight:600">Escena sin guardar</span>
      <span style="color:rgba(232,230,224,.4);font-size:.72rem"> — ${subtitle}</span></div>
      <button id="mf-sr-yes" style="background:var(--acc);border:none;color:#0d0d0f;padding:6px 14px;font-family:'JetBrains Mono',monospace;font-size:.62rem;font-weight:700;letter-spacing:1px;cursor:pointer">RESTAURAR</button>
      <button id="mf-sr-no" style="background:none;border:1px solid rgba(232,230,224,.2);color:rgba(232,230,224,.45);padding:6px 10px;cursor:pointer;font-size:.72rem">✕</button>`;
    document.body.appendChild(p);
    document.getElementById('mf-sr-yes').onclick = () => {
      p.remove();
      try {
        if (typeof loadSceneData === 'function') {
          loadSceneData(data);
          if (data._localId) _sceneLocalId = data._localId;
          toast('✓ Escena restaurada');
        }
      } catch(e) { toast('⚠ Error al restaurar'); }
    };
    document.getElementById('mf-sr-no').onclick = () => p.remove();
  }

  const _openJSON = sessionStorage.getItem('mf_open_scene');
  if (_openJSON) {
    sessionStorage.removeItem('mf_open_scene');
    try {
      const _parsed = JSON.parse(_openJSON);
      // Validar estructura mínima antes de usar
      if (
        typeof _parsed !== 'object' || _parsed === null ||
        typeof _parsed.name !== 'string' ||
        typeof _parsed.characters !== 'object' || _parsed.characters === null
      ) {
        console.warn('[MF] open scene from session: estructura inválida, descartando');
      } else {
        const data = _parsed;
        if (data.name) window._sceneCurrentName = data.name;
        if (typeof loadSceneData === 'function') {
          loadSceneData(data);
          if (data._localId) _sceneLocalId = data._localId;
          toast('✓ Escena abierta desde biblioteca');
        }
      }
    } catch(e) { console.warn('[MF] open scene from session:', e); }
  } else {
    setTimeout(_restoreAutosave, 1500);
  }

  // ── Biblioteca de personajes: cargar al panel lateral al iniciar ──
  async function _loadLibraryToPanel() {
    try {
      const list = await LocalDB.listCharacters();
      if (!list || !list.length) return;

      // Construir el panel de biblioteca si no existe
      const charList = document.getElementById('char-list');
      if (!charList) return;

      // Contenedor de biblioteca — separado de los personajes en escena
      const existing = document.getElementById('char-library-section');
      if (existing) existing.remove();

      const section = document.createElement('div');
      section.id = 'char-library-section';
      section.style.cssText = 'margin-top:8px;border-top:1px solid var(--border);padding-top:8px;';

      const label = document.createElement('div');
      label.style.cssText = 'font-family:"JetBrains Mono",monospace;font-size:.52rem;letter-spacing:.12em;color:var(--muted2);padding:0 4px 6px;text-transform:uppercase;';
      label.textContent = 'BIBLIOTECA';
      section.appendChild(label);

      list.forEach(meta => {
        const btn = document.createElement('button');
        btn.style.cssText = [
          'width:100%;text-align:left;background:transparent;',
          'border:1px solid var(--border);padding:6px 8px;cursor:pointer;',
          'font-family:"JetBrains Mono",monospace;font-size:.6rem;color:var(--muted);',
          'display:flex;align-items:center;gap:7px;margin-bottom:3px;',
          'transition:border-color .15s,color .15s;',
        ].join('');

        // Usar textContent para los datos de usuario — evita XSS
        const iconSpan = document.createElement('span');
        iconSpan.style.cssText = 'font-size:.75rem;opacity:.5';
        iconSpan.textContent = '⊕';

        const nameSpan = document.createElement('span');
        nameSpan.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        nameSpan.textContent = meta.name;

        const metaSpan = document.createElement('span');
        metaSpan.style.cssText = 'color:var(--muted2);font-size:.52rem;flex-shrink:0';
        metaSpan.textContent = `${meta.partCount}p · ${meta.animCount}a`;

        btn.appendChild(iconSpan);
        btn.appendChild(nameSpan);
        btn.appendChild(metaSpan);

        btn.title = `Añadir "${meta.name}" a la escena`;
        btn.addEventListener('mouseenter', () => {
          btn.style.borderColor = 'rgba(255,120,50,.4)';
          btn.style.color = 'var(--text)';
        });
        btn.addEventListener('mouseleave', () => {
          btn.style.borderColor = 'var(--border)';
          btn.style.color = 'var(--muted)';
        });

        btn.addEventListener('click', async () => {
          btn.disabled = true;
          btn.style.opacity = '.4';
          try {
            const data = await LocalDB.loadCharacter(meta.id);
            if (!data) { toast('⚠ No se pudo cargar el personaje'); return; }
            // Validar formato
            const isValid = data.format === 'nano_rig_character'
                         || data.format === 'rigflow_character'
                         || (data.version && data.version.startsWith('nanorig-'))
                         || data.format === 'nano_rig_animations'
                         || data.parts;
            if (!isValid) { toast(`⚠ Formato de "${meta.name}" no reconocido`); return; }
            loadCharacter(data, meta.name);
          } catch(e) {
            toast('⚠ Error al cargar: ' + (e.message || e));
          } finally {
            btn.disabled = false;
            btn.style.opacity = '1';
          }
        });

        section.appendChild(btn);
      });

      charList.appendChild(section);
    } catch(e) {
      console.warn('[RF] _loadLibraryToPanel:', e);
    }
  }

  // Esperar a que el canvas esté listo antes de poblar la biblioteca
  setTimeout(_loadLibraryToPanel, 300);

  // Exponer para que pueda refrescarse externamente (ej: después de guardar desde el rig)
  window._rfRefreshLibrary = _loadLibraryToPanel;
});

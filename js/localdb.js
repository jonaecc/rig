// ── inlined: localdb.js ──
// RigFlow — localdb.js
// Base de datos local usando IndexedDB.
// Los datos nunca salen del navegador — son tuyas.
//
// API pública:
//   LocalDB.saveCharacter(data)       → Promise<id>
//   LocalDB.listCharacters()          → Promise<[meta]>
//   LocalDB.loadCharacter(id)         → Promise<data>
//   LocalDB.deleteCharacter(id)       → Promise
//   LocalDB.saveScene(data)           → Promise<id>
//   LocalDB.listScenes()              → Promise<[meta]>
//   LocalDB.loadScene(id)             → Promise<data>
//   LocalDB.deleteScene(id)           → Promise
//   LocalDB.getAutosave(type)         → Promise<data|null>
//   LocalDB.setAutosave(type, data)   → Promise
//
// type = 'character' | 'scene'
// ════════════════════════════════════════════════════════════════

const LocalDB = (() => {

  const DB_NAME    = 'rigflow';
  const DB_VERSION = 1;
  let _db = null;

  // ── Abrir / inicializar DB ────────────────────────────────────
  function _open() {
    if (_db) return Promise.resolve(_db);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = e => {
        const db = e.target.result;

        // Store de personajes
        if (!db.objectStoreNames.contains('characters')) {
          const cs = db.createObjectStore('characters', { keyPath: 'id', autoIncrement: true });
          cs.createIndex('updatedAt', 'updatedAt');
        }

        // Store de escenas
        if (!db.objectStoreNames.contains('scenes')) {
          const ss = db.createObjectStore('scenes', { keyPath: 'id', autoIncrement: true });
          ss.createIndex('updatedAt', 'updatedAt');
        }

        // Store de autoguardados (uno por tipo)
        if (!db.objectStoreNames.contains('autosave')) {
          db.createObjectStore('autosave', { keyPath: 'type' });
        }
      };

      req.onsuccess = e => { _db = e.target.result; resolve(_db); };
      req.onerror   = e => reject(e.target.error);
    });
  }

  // ── Helper: ejecutar transacción ──────────────────────────────
  function _tx(store, mode, fn) {
    return _open().then(db => new Promise((resolve, reject) => {
      const tx  = db.transaction(store, mode);
      const obj = tx.objectStore(store);
      const req = fn(obj);
      req.onsuccess = e => resolve(e.target.result);
      req.onerror   = e => reject(e.target.error);
    }));
  }

  // ── Helper: obtener todos con índice ──────────────────────────
  function _getAll(storeName) {
    return _open().then(db => new Promise((resolve, reject) => {
      const tx    = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req   = store.getAll();
      req.onsuccess = e => resolve(e.target.result);
      req.onerror   = e => reject(e.target.error);
    }));
  }

  // ════════════════════════════════════════════════════════════
  // PERSONAJES
  // ════════════════════════════════════════════════════════════

  // Guarda o actualiza un personaje. Si data.id existe → actualiza.
  // Retorna el id asignado.
  function saveCharacter(data) {
    const now  = new Date().toISOString();
    const name = data.name || _extractCharName(data) || 'Personaje sin nombre';

    // Separar metadatos del payload completo
    const record = {
      name,
      updatedAt:  now,
      createdAt:  data._createdAt || now,
      partCount:  data.parts ? Object.keys(data.parts).length : 0,
      animCount:  (data.animations || []).length,
      // El payload completo (puede ser varios MB con las imágenes en base64)
      payload: JSON.stringify(data),
    };

    if (data._localId) {
      record.id = data._localId;
      return _tx('characters', 'readwrite', s => s.put(record))
        .then(() => data._localId);
    } else {
      return _tx('characters', 'readwrite', s => s.add(record));
    }
  }

  // Lista los personajes (solo metadatos, sin el payload pesado)
  function listCharacters() {
    return _getAll('characters').then(rows =>
      rows
        .map(r => ({
          id:        r.id,
          name:      r.name,
          updatedAt: r.updatedAt,
          createdAt: r.createdAt,
          partCount: r.partCount,
          animCount: r.animCount,
        }))
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    );
  }

  // Carga el payload completo de un personaje
  function loadCharacter(id) {
    return _tx('characters', 'readonly', s => s.get(id))
      .then(record => {
        if (!record) return null;
        const data = JSON.parse(record.payload);
        data._localId    = record.id;
        data._createdAt  = record.createdAt;
        return data;
      });
  }

  function deleteCharacter(id) {
    return _tx('characters', 'readwrite', s => s.delete(id));
  }

  // ════════════════════════════════════════════════════════════
  // ESCENAS
  // ════════════════════════════════════════════════════════════

  function saveScene(data) {
    const now  = new Date().toISOString();
    const name = data.name || data.saved || 'Escena sin título';

    const record = {
      name,
      updatedAt:   now,
      createdAt:   data._createdAt || now,
      duration:    data.tlDuration || 0,
      charCount:   (data.characters || []).length,
      payload:     JSON.stringify(data),
    };

    if (data._localId) {
      record.id = data._localId;
      return _tx('scenes', 'readwrite', s => s.put(record))
        .then(() => data._localId);
    } else {
      return _tx('scenes', 'readwrite', s => s.add(record));
    }
  }

  function listScenes() {
    return _getAll('scenes').then(rows =>
      rows
        .map(r => ({
          id:        r.id,
          name:      r.name,
          updatedAt: r.updatedAt,
          createdAt: r.createdAt,
          duration:  r.duration,
          charCount: r.charCount,
        }))
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    );
  }

  function loadScene(id) {
    return _tx('scenes', 'readonly', s => s.get(id))
      .then(record => {
        if (!record) return null;
        const data = JSON.parse(record.payload);
        data._localId   = record.id;
        data._createdAt = record.createdAt;
        return data;
      });
  }

  function deleteScene(id) {
    return _tx('scenes', 'readwrite', s => s.delete(id));
  }

  // ════════════════════════════════════════════════════════════
  // AUTOGUARDADO
  // Un único slot por tipo ('character' | 'scene')
  // Se sobreescribe cada vez — es el "progreso no guardado"
  // ════════════════════════════════════════════════════════════

  function setAutosave(type, data) {
    return _tx('autosave', 'readwrite', s => s.put({
      type,
      savedAt: new Date().toISOString(),
      payload: JSON.stringify(data),
    }));
  }

  function getAutosave(type) {
    return _tx('autosave', 'readonly', s => s.get(type))
      .then(record => {
        if (!record) return null;
        const data = JSON.parse(record.payload);
        data._autosavedAt = record.savedAt;
        return data;
      });
  }

  function clearAutosave(type) {
    return _tx('autosave', 'readwrite', s => s.delete(type));
  }

  // ── Helpers internos ──────────────────────────────────────────

  function _extractCharName(data) {
    // Intentar extraer nombre del rfchar
    if (data.name) return data.name;
    if (data.parts?.torso?.label) return data.parts.torso.label;
    return null;
  }

  // ── Estadísticas para el dashboard ───────────────────────────
  async function getStats() {
    const [chars, scenes] = await Promise.all([listCharacters(), listScenes()]);
    return {
      characters: chars.length,
      scenes:     scenes.length,
      totalDuration: scenes.reduce((a, s) => a + (s.duration || 0), 0),
    };
  }

  return {
    saveCharacter, listCharacters, loadCharacter, deleteCharacter,
    saveScene,     listScenes,     loadScene,     deleteScene,
    setAutosave,   getAutosave,    clearAutosave,
    getStats,
  };
})();


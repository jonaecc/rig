/**
 * motionforge-sdk.js — v3 (email/password + characters + scenes)
 */
(() => {
  const SUPABASE_URL  = "https://rjdagoujegcaatuigcfv.supabase.co";
  const SUPABASE_ANON = "sb_publishable__69tJud9_i60KLUStj1Iig_syYAC2XZ";

  async function getClient() {
    if (window._sbClient) return window._sbClient;
    if (!window.supabase) await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js");
    window._sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON);
    return window._sbClient;
  }
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }

  // ══ AUTH MODAL ══════════════════════════════════════════════════
  function _ensureModal() {
    if (document.getElementById("mf-auth-modal")) return;
    const modal = document.createElement("div");
    modal.id = "mf-auth-modal";
    modal.innerHTML = `
      <div id="mf-auth-backdrop" style="position:fixed;inset:0;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;z-index:99999;backdrop-filter:blur(6px)">
        <div style="background:#111;border:1px solid rgba(232,230,224,.18);border-radius:2px;padding:32px 28px;width:320px;font-family:'DM Sans',ui-sans-serif,system-ui,sans-serif;box-shadow:0 24px 60px rgba(0,0,0,.6)">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:24px">
            <div style="width:26px;height:26px;background:#c8ff00;display:grid;place-items:center;font-size:13px;font-weight:800;color:#0a0a0a">🎬</div>
            <span style="font-family:Syne,sans-serif;font-weight:700;font-size:.85rem;color:#e8e6e0">MotionForge</span>
          </div>
          <div style="display:flex;gap:4px;margin-bottom:20px">
            <button id="mf-tab-login" onclick="MF._switchTab('login')" style="flex:1;padding:7px;border-radius:2px;border:1px solid rgba(200,255,0,.5);background:rgba(200,255,0,.08);color:#c8ff00;font-family:'DM Mono',monospace;font-size:.65rem;font-weight:600;letter-spacing:1px;cursor:pointer">ENTRAR</button>
            <button id="mf-tab-register" onclick="MF._switchTab('register')" style="flex:1;padding:7px;border-radius:2px;border:1px solid rgba(232,230,224,.14);background:transparent;color:rgba(232,230,224,.45);font-family:'DM Mono',monospace;font-size:.65rem;font-weight:600;letter-spacing:1px;cursor:pointer">REGISTRARSE</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px">
            <input id="mf-auth-email" type="email" placeholder="email" style="background:#0d0d0d;border:1px solid rgba(232,230,224,.18);border-radius:2px;padding:9px 12px;color:#e8e6e0;font-family:'DM Mono',monospace;font-size:.72rem;outline:none;width:100%" onfocus="this.style.borderColor='rgba(200,255,0,.5)'" onblur="this.style.borderColor='rgba(232,230,224,.18)'" onkeydown="if(event.key==='Enter')MF._submitAuth()">
            <input id="mf-auth-pass" type="password" placeholder="contraseña" style="background:#0d0d0d;border:1px solid rgba(232,230,224,.18);border-radius:2px;padding:9px 12px;color:#e8e6e0;font-family:'DM Mono',monospace;font-size:.72rem;outline:none;width:100%" onfocus="this.style.borderColor='rgba(200,255,0,.5)'" onblur="this.style.borderColor='rgba(232,230,224,.18)'" onkeydown="if(event.key==='Enter')MF._submitAuth()">
          </div>
          <div id="mf-auth-error" style="color:#fb7185;font-size:.65rem;font-family:'DM Mono',monospace;margin-top:10px;min-height:16px;letter-spacing:.5px"></div>
          <div style="display:flex;gap:8px;margin-top:18px">
            <button id="mf-auth-submit" onclick="MF._submitAuth()" style="flex:1;padding:9px;border-radius:2px;background:#c8ff00;border:none;color:#0a0a0a;font-family:'DM Mono',monospace;font-size:.7rem;font-weight:700;letter-spacing:1px;cursor:pointer">ENTRAR</button>
            <button onclick="MF._closeAuthModal()" style="padding:9px 14px;border-radius:2px;background:transparent;border:1px solid rgba(232,230,224,.18);color:rgba(232,230,224,.45);font-family:'DM Mono',monospace;font-size:.7rem;cursor:pointer">✕</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(modal);
    document.getElementById("mf-auth-backdrop").addEventListener("click", e => { if (e.target.id === "mf-auth-backdrop") MF._closeAuthModal(); });
  }

  // ══ AUTH ════════════════════════════════════════════════════════
  const auth = {
    showLoginModal() { _ensureModal(); document.getElementById("mf-auth-modal").style.display = "block"; MF._switchTab("login"); setTimeout(() => document.getElementById("mf-auth-email")?.focus(), 50); },
    async logout()   { const sb = await getClient(); await sb.auth.signOut(); window.location.reload(); },
    async getUser()  { const sb = await getClient(); const { data: { user } } = await sb.auth.getUser(); return user; },
    async onAuthStateChange(cb) { const sb = await getClient(); return sb.auth.onAuthStateChange((_e, s) => cb(s?.user ?? null)); },
    async getToken() { const sb = await getClient(); const { data: { session } } = await sb.auth.getSession(); return session?.access_token ?? null; },
    async loginWithEmail(email, password) { const sb = await getClient(); const { data, error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; return data.user; },
    async registerWithEmail(email, password) { const sb = await getClient(); const { data, error } = await sb.auth.signUp({ email, password }); if (error) throw error; return data.user; },
  };

  // ══ SCENES ══════════════════════════════════════════════════════
  const scenes = {
    async save({ sceneData, name, visibility = "private", sceneId = null, thumbnailB64 = null }) {
      const token = await auth.getToken(); if (!token) throw new Error("no autenticado");
      const res = await fetch(`${SUPABASE_URL}/functions/v1/save-scene`, { method: "POST", headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` }, body: JSON.stringify({ scene_id: sceneId, name, visibility, scene_data: sceneData, thumbnail_b64: thumbnailB64 }) });
      const data = await res.json(); if (!res.ok) { if (data.upgrade) MF._showUpgradeModal(data.message); throw new Error(data.error ?? "error al guardar"); }
      return data.scene;
    },
    async load(sceneId, shareToken = null) {
      const token = await auth.getToken(); const url = new URL(`${SUPABASE_URL}/functions/v1/load-scene`); url.searchParams.set("id", sceneId); if (shareToken) url.searchParams.set("token", shareToken);
      const headers = { "Content-Type": "application/json" }; if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch(url.toString(), { headers }); const data = await res.json(); if (!res.ok) throw new Error(data.error ?? "error al cargar"); return data.scene;
    },
    async list({ limit = 50, offset = 0 } = {}) {
      const sb = await getClient(); const user = await auth.getUser(); if (!user) throw new Error("no autenticado");
      const { data, error } = await sb.from("scenes").select("id, name, visibility, thumbnail_url, duration_s, updated_at").eq("owner_id", user.id).order("updated_at", { ascending: false }).range(offset, offset + limit - 1);
      if (error) throw error; return data;
    },
    async delete(sceneId) {
      const sb = await getClient(); const user = await auth.getUser(); if (!user) throw new Error("no autenticado");
      const { error } = await sb.from("scenes").delete().eq("id", sceneId).eq("owner_id", user.id); if (error) throw error; return true;
    },
    async rename(sceneId, name) {
      const sb = await getClient(); const user = await auth.getUser(); if (!user) throw new Error("no autenticado");
      const { error } = await sb.from("scenes").update({ name }).eq("id", sceneId).eq("owner_id", user.id); if (error) throw error;
    },
  };

  // ══ CHARACTERS ══════════════════════════════════════════════════
  const characters = {
    async save({ rigData, name, charId = null }) {
      const sb = await getClient(); const user = await auth.getUser(); if (!user) throw new Error("no autenticado");
      const payload = { owner_id: user.id, name: name || rigData?.name || "personaje", visibility: "private", rig_data: rigData, part_count: Object.keys(rigData?.parts || {}).length, anim_count: (rigData?.animations || []).length, updated_at: new Date().toISOString() };
      let result;
      if (charId) {
        const { data, error } = await sb.from("characters").update(payload).eq("id", charId).eq("owner_id", user.id).select("id, name, updated_at").single();
        if (error) { if (error.code === "P0001") throw new Error("LIMIT"); throw error; } result = data;
      } else {
        const { data, error } = await sb.from("characters").insert(payload).select("id, name, created_at").single();
        if (error) { if (error.code === "P0001") throw new Error("LIMIT"); throw error; } result = data;
      }
      return result;
    },
    async list({ limit = 50, offset = 0 } = {}) {
      const sb = await getClient(); const user = await auth.getUser(); if (!user) throw new Error("no autenticado");
      const { data, error } = await sb.from("characters").select("id, name, visibility, thumbnail_url, part_count, anim_count, updated_at").eq("owner_id", user.id).order("updated_at", { ascending: false }).range(offset, offset + limit - 1);
      if (error) throw error; return data;
    },
    async load(charId) {
      const sb = await getClient(); const user = await auth.getUser(); if (!user) throw new Error("no autenticado");
      const { data, error } = await sb.from("characters").select("id, name, rig_data, updated_at").eq("id", charId).eq("owner_id", user.id).single();
      if (error) throw error; return data;
    },
    async delete(charId) {
      const sb = await getClient(); const user = await auth.getUser(); if (!user) throw new Error("no autenticado");
      const { error } = await sb.from("characters").delete().eq("id", charId).eq("owner_id", user.id); if (error) throw error; return true;
    },
    async rename(charId, name) {
      const sb = await getClient(); const user = await auth.getUser(); if (!user) throw new Error("no autenticado");
      const { error } = await sb.from("characters").update({ name }).eq("id", charId).eq("owner_id", user.id); if (error) throw error;
    },
  };

  // ══ STORAGE ═════════════════════════════════════════════════════
  const storage = {
    async uploadSprite(blob, storagePath) { const sb = await getClient(); const { error } = await sb.storage.from("sprites").upload(storagePath, blob, { contentType: "image/png", upsert: true }); if (error) throw error; return storagePath; },
    async getSignedUrl(storagePath, expiresIn = 3600) { const sb = await getClient(); const { data, error } = await sb.storage.from("sprites").createSignedUrl(storagePath, expiresIn); if (error) throw error; return data.signedUrl; },
    async deleteSprite(storagePath) { const sb = await getClient(); const { error } = await sb.storage.from("sprites").remove([storagePath]); if (error) throw error; },
  };

  // ══ MODAL HELPERS ═══════════════════════════════════════════════
  let _currentTab = "login";
  function _switchTab(tab) {
    _currentTab = tab;
    const activeStyle   = "border:1px solid rgba(200,255,0,.5);background:rgba(200,255,0,.08);color:#c8ff00";
    const inactiveStyle = "border:1px solid rgba(232,230,224,.14);background:transparent;color:rgba(232,230,224,.45)";
    const loginTab  = document.getElementById("mf-tab-login");
    const regTab    = document.getElementById("mf-tab-register");
    const submitBtn = document.getElementById("mf-auth-submit");
    const err       = document.getElementById("mf-auth-error");
    if (err) err.textContent = "";
    if (tab === "login") { if (loginTab) loginTab.setAttribute("style", loginTab.getAttribute("style").split(";").filter(s=>!s.includes("border")&&!s.includes("background")&&!s.includes("color")).join(";")+";"+activeStyle); if (regTab) regTab.setAttribute("style", regTab.getAttribute("style").split(";").filter(s=>!s.includes("border")&&!s.includes("background")&&!s.includes("color")).join(";")+";"+inactiveStyle); if (submitBtn) submitBtn.textContent = "ENTRAR"; }
    else { if (regTab) regTab.setAttribute("style", regTab.getAttribute("style").split(";").filter(s=>!s.includes("border")&&!s.includes("background")&&!s.includes("color")).join(";")+";"+activeStyle); if (loginTab) loginTab.setAttribute("style", loginTab.getAttribute("style").split(";").filter(s=>!s.includes("border")&&!s.includes("background")&&!s.includes("color")).join(";")+";"+inactiveStyle); if (submitBtn) submitBtn.textContent = "CREAR CUENTA"; }
  }
  async function _submitAuth() {
    const email = document.getElementById("mf-auth-email")?.value?.trim();
    const password = document.getElementById("mf-auth-pass")?.value;
    const errEl = document.getElementById("mf-auth-error");
    const btn = document.getElementById("mf-auth-submit");
    if (!email || !password) { if (errEl) errEl.textContent = "Completá email y contraseña"; return; }
    if (btn) { btn.disabled = true; btn.textContent = "..."; }
    if (errEl) errEl.textContent = "";
    try {
      if (_currentTab === "login") await auth.loginWithEmail(email, password);
      else { const user = await auth.registerWithEmail(email, password); if (!user?.confirmed_at && user?.identities?.length === 0) { if (errEl) errEl.textContent = "Revisá tu email para confirmar la cuenta"; return; } }
      _closeAuthModal();
    } catch (err) {
      const msg = err.message || "";
      if (errEl) errEl.textContent = msg.includes("Invalid login") ? "Email o contraseña incorrectos" : msg.includes("already registered") ? "Email ya registrado" : msg.includes("Password should") ? "Contraseña: mínimo 6 caracteres" : msg.includes("confirmed") ? "Confirmá tu email antes de entrar" : msg;
      if (btn) { btn.disabled = false; btn.textContent = _currentTab === "login" ? "ENTRAR" : "CREAR CUENTA"; }
    }
  }
  function _closeAuthModal() { const m = document.getElementById("mf-auth-modal"); if (m) m.style.display = "none"; }
  function _showUpgradeModal(msg) { if (typeof toast === "function") toast("⚡ " + msg); else alert(msg); }

  // ══ CLOUD PICKER MODAL ══════════════════════════════════════════
  // Generic modal to pick a scene or character from the cloud
  async function _showCloudPicker({ type, onSelect }) {
    const existing = document.getElementById("mf-cloud-picker");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "mf-cloud-picker";
    overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.75);display:flex;align-items:center;justify-content:center;z-index:99990;backdrop-filter:blur(4px)";

    const label = type === "scene" ? "Escenas" : "Personajes";
    overlay.innerHTML = `
      <div style="background:#111;border:1px solid rgba(232,230,224,.15);width:440px;max-height:80vh;display:flex;flex-direction:column;font-family:'DM Sans',sans-serif">
        <div style="padding:16px 20px;border-bottom:1px solid rgba(232,230,224,.1);display:flex;align-items:center;justify-content:space-between">
          <span style="font-family:'DM Mono',monospace;font-size:.65rem;letter-spacing:2px;color:rgba(232,230,224,.5)">ABRIR DESDE NUBE — ${label.toUpperCase()}</span>
          <button onclick="document.getElementById('mf-cloud-picker').remove()" style="background:none;border:none;color:rgba(232,230,224,.4);cursor:pointer;font-size:14px">✕</button>
        </div>
        <div id="mf-picker-list" style="overflow-y:auto;flex:1;padding:8px"></div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.addEventListener("click", e => { if (e.target === overlay) overlay.remove(); });

    const listEl = document.getElementById("mf-picker-list");
    listEl.innerHTML = `<div style="padding:20px;text-align:center;color:rgba(232,230,224,.3);font-family:'DM Mono',monospace;font-size:.65rem">CARGANDO...</div>`;

    try {
      const items = type === "scene" ? await scenes.list() : await characters.list();
      if (!items || items.length === 0) {
        listEl.innerHTML = `<div style="padding:24px;text-align:center;color:rgba(232,230,224,.3);font-family:'DM Mono',monospace;font-size:.65rem">NO HAY ${label.toUpperCase()} GUARDADOS</div>`;
        return;
      }
      listEl.innerHTML = "";
      items.forEach(item => {
        const row = document.createElement("div");
        row.style.cssText = "display:flex;align-items:center;gap:12px;padding:10px 12px;cursor:pointer;border-bottom:1px solid rgba(232,230,224,.05);transition:background .12s";
        row.onmouseenter = () => row.style.background = "rgba(255,255,255,.04)";
        row.onmouseleave = () => row.style.background = "transparent";
        const date = new Date(item.updated_at).toLocaleDateString("es-AR", { day: "numeric", month: "short" });
        const sub  = type === "scene" ? `${item.duration_s || 0}s · ${date}` : `${item.part_count || 0} partes · ${item.anim_count || 0} anims · ${date}`;
        row.innerHTML = `
          <div style="flex:1;min-width:0">
            <div style="font-size:.82rem;font-weight:500;color:#e8e6e0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${item.name}</div>
            <div style="font-family:'DM Mono',monospace;font-size:.58rem;color:rgba(232,230,224,.3);margin-top:3px">${sub}</div>
          </div>
          <span style="font-family:'DM Mono',monospace;font-size:.58rem;color:#c8ff00;letter-spacing:.5px">ABRIR →</span>`;
        row.onclick = () => { overlay.remove(); onSelect(item); };
        listEl.appendChild(row);
      });
    } catch (e) {
      listEl.innerHTML = `<div style="padding:20px;text-align:center;color:#fb7185;font-family:'DM Mono',monospace;font-size:.65rem">ERROR AL CARGAR</div>`;
    }
  }

  // ══ INIT ════════════════════════════════════════════════════════
  async function initEditorAuth(callbacks = {}) {
    const sb = await getClient();
    const { data: { session } } = await sb.auth.getSession();
    auth.onAuthStateChange(user => { callbacks.onUser?.(user); _updateAuthUI(user); });
    _updateAuthUI(session?.user ?? null);
    return session?.user ?? null;
  }

  function _updateAuthUI(user) {
    const loginBtn  = document.getElementById("mf-login-btn");
    const userChip  = document.getElementById("mf-user-chip");
    const saveBtn   = document.getElementById("mf-save-btn");
    const logoutBtn = document.getElementById("mf-logout-btn");
    if (user) {
      loginBtn  && (loginBtn.style.display  = "none");
      userChip  && (userChip.style.display  = "flex");
      saveBtn   && (saveBtn.style.display   = "flex");
      logoutBtn && (logoutBtn.style.display = "flex");
      if (userChip) {
        const initials = (user.user_metadata?.full_name ?? user.email ?? "?").split(/[@\s]/).map(w => w[0]).filter(Boolean).join("").slice(0, 2).toUpperCase();
        userChip.textContent = initials; userChip.title = user.email;
      }
    } else {
      loginBtn  && (loginBtn.style.display  = "flex");
      userChip  && (userChip.style.display  = "none");
      saveBtn   && (saveBtn.style.display   = "none");
      logoutBtn && (logoutBtn.style.display = "none");
    }
  }

  window.MF = { auth, scenes, characters, storage, initEditorAuth, _switchTab, _submitAuth, _closeAuthModal, _showUpgradeModal, _showCloudPicker };
})();

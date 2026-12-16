// =========================================================================
// MÓDULO DE AUTENTICACIÓN Y ROLES (GOOGLE APPS SCRIPT · HOJA "Usuarios")
// Roles soportados: "admin" | "evaluador" | "invitado"
// =========================================================================

async function pingAuthBackend() {
  const dot = $("authPingDot");
  const txt = $("authPingText");
  if (!dot || !txt) return;

  try {
    const res = await fetch(`${AUTH_WEBAPP_URL}?action=ping`, { method: "GET" });
    const data = await res.json();
    if (data && data.ok && (data.hoja_usuarios_ok || (data.hojas && data.hojas.usuarios))) {
      dot.classList.add("online");
      txt.textContent = "Conectado · Servicio BanIn Auth activo";
    } else if (data && data.ok && !(data.hoja_usuarios_ok || (data.hojas && data.hojas.usuarios))) {
      dot.classList.add("warn");
      txt.textContent = "Conectado · Advertencia: falta pestaña 'Usuarios' en el Sheet";
    } else {
      dot.classList.add("offline");
      txt.textContent = data?.error || "Servicio de autenticación respondió con advertencia";
    }
  } catch (err) {
    dot.classList.add("offline");
    txt.textContent = "Sin respuesta previa del servidor (se intentará al iniciar sesión)";
  }
}

async function authenticateWithBackend(usuario, clave) {
  const res = await fetch(AUTH_WEBAPP_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      accion: "login",
      usuario: String(usuario || "").trim(),
      clave: String(clave || "").trim()
    })
  });

  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (_) {
    throw new Error("Respuesta no válida del servidor de autenticación.");
  }

  if (!data || !data.ok) {
    throw new Error(data?.error || "No fue posible validar las credenciales.");
  }
  return data.usuario;
}

function getInitials(fullName) {
  const parts = String(fullName || "US").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function applyRolePermissions(user) {
  const role = (user?.rol || "invitado").toLowerCase();
  const isGuest = role === "invitado";
  const isAdmin = role === "admin";

  if ($("userDisplayName")) $("userDisplayName").textContent = user.nombre_completo || user.usuario;
  if ($("userLoginTag")) $("userLoginTag").textContent = `@${user.usuario}`;
  if ($("userAvatarInitials")) $("userAvatarInitials").textContent = getInitials(user.nombre_completo || user.usuario);

  const badge = $("userRoleBadge");
  if (badge) {
    badge.textContent = role.toUpperCase();
    badge.className = "badge " + (isAdmin ? "badge-success" : isGuest ? "badge-warning" : "badge-educacion");
  }

  if ($("welcomeUserName")) {
    $("welcomeUserName").textContent = user.nombre_completo || user.usuario;
  }
  if ($("welcomeRoleSummary")) {
    const roleDesc = isAdmin
      ? "Tienes permisos completos de administración y auditoría sobre la Suite BanIn."
      : isGuest
      ? "Has ingresado en modo Invitado (consulta y visualización sin edición de criterios)."
      : "Tienes permisos de Evaluador para cargar lotes, auditar NBC con DeepSeek y dictaminar.";
    $("welcomeRoleSummary").textContent = `${roleDesc} Último acceso registrado: ${user.ultimo_acceso || "ahora"}.`;
  }

  const guestBanner = $("guestReadOnlyBanner");
  if (guestBanner) guestBanner.classList.toggle("hidden", !isGuest);

  const apiKeyPill = $("apiKeyControlPill");
  if (apiKeyPill) apiKeyPill.classList.toggle("hidden", isGuest);

  const btnAudit = $("btnAuditBatchAI");
  if (btnAudit) btnAudit.classList.toggle("hidden", isGuest);
}

function enterAuthenticatedApp(userObj, persist = true) {
  state.currentUser = userObj;
  if (persist) {
    try {
      sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(userObj));
    } catch (_) {}
  }

  applyRolePermissions(userObj);

  $("authGate").classList.add("hidden");
  $("appShell").classList.remove("hidden");

  if (typeof switchAppView === "function") {
    switchAppView("inicio");
  }
  if (typeof syncFuentesVerdadFromSheets === "function") {
    syncFuentesVerdadFromSheets();
  }
  if (typeof recalculateAndRenderAll === "function" && state.candidates.length > 0) {
    recalculateAndRenderAll();
  }
}

function logoutApp() {
  state.currentUser = null;
  try {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  } catch (_) {}

  $("appShell").classList.add("hidden");
  $("authGate").classList.remove("hidden");
  if ($("loginClave")) $("loginClave").value = "";
  if ($("authErrorBox")) {
    $("authErrorBox").classList.add("hidden");
    $("authErrorBox").textContent = "";
  }
}

function initAuthGate() {
  const form = $("loginForm");
  const errBox = $("authErrorBox");
  const submitBtn = $("btnLoginSubmit");
  const togglePassBtn = $("btnTogglePass");
  const passInput = $("loginClave");

  if (togglePassBtn && passInput) {
    togglePassBtn.addEventListener("click", () => {
      const isPass = passInput.type === "password";
      passInput.type = isPass ? "text" : "password";
      togglePassBtn.textContent = isPass ? "Ocultar" : "Ver";
    });
  }

  if ($("btnLogout")) {
    $("btnLogout").addEventListener("click", logoutApp);
  }

  try {
    const saved = sessionStorage.getItem(AUTH_SESSION_KEY);
    if (saved) {
      const parsedUser = JSON.parse(saved);
      if (parsedUser && parsedUser.usuario && parsedUser.rol) {
        enterAuthenticatedApp(parsedUser, false);
        return;
      }
    }
  } catch (_) {}

  pingAuthBackend();

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      errBox.classList.add("hidden");
      errBox.textContent = "";

      const usuario = $("loginUsuario").value.trim();
      const clave = $("loginClave").value.trim();

      if (!usuario || !clave) {
        errBox.textContent = "Debes ingresar usuario y clave.";
        errBox.classList.remove("hidden");
        return;
      }

      const origText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = "Validando credenciales...";

      try {
        const userObj = await authenticateWithBackend(usuario, clave);
        enterAuthenticatedApp(userObj, true);
      } catch (err) {
        errBox.textContent = err.message || "Error al iniciar sesión.";
        errBox.classList.remove("hidden");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = origText;
      }
    });
  }
}

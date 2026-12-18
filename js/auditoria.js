/*
 * Auditoría (vista de la suite). Reúne el consolidado y la constatación de experiencias.
 * - La constatación se abre desde la ficha de cada aspirante del consolidado (usa su snapshot).
 * - La versión vigente y el historial siguen el NEC seleccionado en el consolidado.
 * - Escrituras con el usuario de la sesión; el backend valida que siga activo y con rol admin o evaluador.
 */

const aud = {
  versiones: [],
  ajustes: [],
  nec: "",
  versionVista: 0,
  seleccionado: null,
  experiencias: [],
};

const audEl = (id) => document.getElementById(id);

function audEstado(msg, tipo) {
  const el = audEl("aud-estado");
  if (!el) return;
  el.textContent = msg || "";
  el.style.color = tipo === "error" ? "#b91c1c" : tipo === "ok" ? "var(--success, #15803d)" : "var(--text-muted, #64748b)";
}

function audVersionVigente(nec) {
  const fila = aud.versiones.find((v) => String(v.codigo_nec || "").trim() === nec);
  return fila ? Number(fila.version_vigente) || 0 : 0;
}

function audLlenarVersiones() {
  const sel = audEl("aud-version");
  const etiqueta = audEl("aud-version-vigente");
  if (!sel || !etiqueta) return;
  if (!aud.nec) {
    sel.innerHTML = "";
    etiqueta.textContent = "Elige un aspirante o un NEC en el consolidado para ver su versión.";
    return;
  }
  const vigente = audVersionVigente(aud.nec);
  etiqueta.textContent = `NEC ${aud.nec} · ${vigente ? `versión vigente v${vigente}` : "sin ajustes de auditoría (v0)"}`;
  let html = "";
  for (let v = vigente; v >= 1; v--) html += `<option value="${v}">v${v}</option>`;
  sel.innerHTML = html || `<option value="0">v0</option>`;
}

function audRenderAjustes() {
  const cont = audEl("aud-historial");
  const sel = audEl("aud-version");
  if (!cont) return;
  if (!aud.nec) { cont.innerHTML = ""; return; }
  const hasta = sel && sel.value ? Number(sel.value) : audVersionVigente(aud.nec);
  const lista = aud.ajustes
    .filter((a) => String(a.codigo_nec || "").trim() === aud.nec && a.version_nec <= hasta)
    .sort((a, b) => b.version_nec - a.version_nec);
  if (!lista.length) {
    cont.innerHTML = `<div class="cons-nota">Sin ajustes de auditoría hasta la v${hasta}.</div>`;
    return;
  }
  cont.innerHTML = `<div class="cons-nota" style="margin-bottom:6px;">Ajustes registrados hasta la v${hasta}. Los números de cada aspirante son los del snapshot actual.</div>
  <div class="cons-tabla-wrap"><table class="cons-tabla">
    <thead><tr><th>Versión</th><th>Fecha</th><th>Aspirante</th><th>Experiencia</th><th>Criterio</th><th>Referencia</th><th>Evaluador</th></tr></thead>
    <tbody>${lista.map((a) => `<tr>
      <td>v${escapeHtml(String(a.version_nec))}</td>
      <td>${escapeHtml(String(a.timestamp_ajuste || ""))}</td>
      <td>${escapeHtml(a.nombre_aspirante || "")}</td>
      <td>${escapeHtml(`${a.categoria || ""} · ${a.titulo || ""} · ${a.institucion || ""}`)}</td>
      <td>${escapeHtml(a.criterio === "pertinente" ? "Pertinente" : "No pertinente")}</td>
      <td>${escapeHtml(a.referencia_fuente || "")}</td>
      <td>${escapeHtml(a.evaluador || "")}</td>
    </tr>`).join("")}</tbody></table></div>`;
}

// Sigue el NEC que el consolidado tenga activo: el filtrado por NEC o el del aspirante seleccionado.
function audRefrescarNec() {
  let nec = "";
  if (typeof cons !== "undefined") {
    if (cons.necFiltro && cons.necFiltro !== "Todos") {
      nec = cons.necFiltro;
    } else if (cons.seleccionado) {
      const fila = cons.banco.find((b) => String(b["Id inscripción"]) === String(cons.seleccionado));
      if (fila) nec = fila["Código Contratación"] || "";
    }
  }
  if (nec !== aud.nec) {
    aud.nec = nec;
    audLlenarVersiones();
    audRenderAjustes();
  }
}

async function audCargarAuditoria() {
  audEstado("Cargando versiones y ajustes…");
  try {
    const [ver, aj] = await Promise.all([
      fetch(`${AUTH_WEBAPP_URL}?action=get_versiones_nec`).then((r) => r.json()),
      fetch(`${AUTH_WEBAPP_URL}?action=get_ajustes_auditoria`).then((r) => r.json()),
    ]);
    aud.versiones = (ver && ver.versiones) || [];
    aud.ajustes = (aj && aj.ajustes) || [];
    audLlenarVersiones();
    audRenderAjustes();
    audEstado("Versiones y ajustes actualizados.", "ok");
  } catch (err) {
    audEstado(`Error al cargar versiones: ${err.message}`, "error");
  }
}

// Llamada desde el botón "Constatar experiencias" de la ficha del consolidado.
async function audAbrirConstatacion(id) {
  const det = audEl("cons-constatar");
  if (!det || typeof cons === "undefined") return;
  const fila = cons.banco.find((b) => String(b["Id inscripción"]) === String(id));
  if (!fila) return;
  const nec = fila["Código Contratación"];
  const nombre = fila["Nombre asp"] || "";
  det.innerHTML = `<div class="cons-nota">Cargando experiencias del snapshot…</div>`;

  let data;
  try {
    data = await consObtenerSnapshot(id, nec);
  } catch (err) {
    det.innerHTML = `<div class="cons-nota" style="color:#b91c1c;">No se pudo leer el snapshot: ${escapeHtml(err.message)}</div>`;
    return;
  }
  if (!data || !data.found || !data.snapshot) {
    const desdeSesion = consSnapshotDesdeSesion(id, null);
    if (desdeSesion) data = { ok: true, found: true, snapshot: desdeSesion };
  }
  if (!data || !data.found || !data.snapshot) {
    det.innerHTML = `<div class="cons-nota">No hay snapshot completo para ${escapeHtml(nombre)}, así que no se pueden constatar experiencias una por una. Hay que volver a guardar su evaluación desde la suite.</div>${consHtmlCargarExcel(id)}`;
    return;
  }
  aud.experiencias = data.snapshot.experiencias || [];
  aud.seleccionado = { nec, id: String(id), nombre };
  if (!aud.experiencias.length) {
    det.innerHTML = `<div class="cons-nota">El snapshot de ${escapeHtml(nombre)} no tiene experiencias registradas.</div>`;
    return;
  }

  const filas = aud.experiencias.map((e, i) => `
    <label style="display:flex; gap:8px; align-items:flex-start; padding:6px 0; border-bottom:1px solid #e5e7eb;">
      <input type="radio" name="aud-exp" value="${i}" />
      <span><strong>${escapeHtml(e.categoria || "")}</strong> · ${escapeHtml(e.titulo || "")} · ${escapeHtml(e.institucion || "")}
        <br><span class="cons-nota">${escapeHtml(String(e.fecha_inicio || "").slice(0, 10))} → ${escapeHtml(String(e.fecha_fin || "").slice(0, 10))} · ${escapeHtml(String(e.mesesValidos ?? ""))} m · actual: ${e.isPertinent ? "pertinente" : "no pertinente"}</span>
      </span>
    </label>`).join("");

  det.innerHTML = `
    <h4 style="margin:12px 0 4px;">Constatar experiencias · ${escapeHtml(nombre)}</h4>
    <div class="cons-nota" style="margin-bottom:8px;">ID ${escapeHtml(String(id))} · NEC ${escapeHtml(nec)} · Se guardará como v${audVersionVigente(nec) + 1} del NEC.</div>
    <div style="max-height:260px; overflow-y:auto; margin-bottom:10px;">${filas}</div>
    <div style="display:grid; grid-template-columns: 200px 1fr; gap:8px; align-items:center; margin-bottom:8px;">
      <label>Criterio</label>
      <select id="aud-criterio"><option value="pertinente">Pertinente</option><option value="no_pertinente">No pertinente</option></select>
      <label>Referencia del soporte</label>
      <input id="aud-referencia" type="text" placeholder="Ej.: certificado, pág. 2" />
      <label>Observación</label>
      <textarea id="aud-observacion" rows="2"></textarea>
    </div>
    <button type="button" id="aud-enviar" class="btn btn-xs btn-primary">Registrar ajuste de auditoría</button>`;
}

async function audEnviarAjuste() {
  const asp = aud.seleccionado;
  if (!asp) return;
  if (!state.currentUser) { audEstado("Debes iniciar sesión para registrar ajustes.", "error"); return; }
  const marcada = document.querySelector('input[name="aud-exp"]:checked');
  if (!marcada) { audEstado("Elige la experiencia a constatar.", "error"); return; }
  const exp = aud.experiencias[Number(marcada.value)];
  const referencia = audEl("aud-referencia").value.trim();
  if (!referencia) { audEstado("Escribe la referencia del soporte.", "error"); return; }

  const body = {
    accion: "registrar_ajuste_auditoria",
    usuario: state.currentUser.usuario,
    nombre_evaluador: state.currentUser.nombre_completo || state.currentUser.usuario,
    codigo_nec: asp.nec,
    id_inscripcion: asp.id,
    nombre_aspirante: asp.nombre,
    categoria: exp.categoria || "",
    institucion: exp.institucion || "",
    titulo: exp.titulo || "",
    criterio: audEl("aud-criterio").value,
    referencia_fuente: referencia,
    observacion: audEl("aud-observacion").value.trim(),
  };

  audEstado("Guardando ajuste…");
  try {
    const res = await fetch(AUTH_WEBAPP_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) });
    const data = JSON.parse(await res.text());
    if (!data || !data.ok) throw new Error(data?.error || "El backend no confirmó el ajuste.");
    audEstado(`Ajuste guardado. NEC ${data.codigo_nec} ahora está en v${data.version_nec}.`, "ok");
    await audCargarAuditoria();
    await audAbrirConstatacion(asp.id);
    audEstado(`Ajuste guardado. NEC ${data.codigo_nec} ahora está en v${data.version_nec}.`, "ok");
  } catch (err) {
    audEstado(`No se guardó el ajuste: ${err.message}`, "error");
  }
}

function initAuditoriaModule() {
  const ver = audEl("aud-version");
  if (ver) ver.addEventListener("change", audRenderAjustes);
  const rec = audEl("aud-recargar");
  if (rec) rec.addEventListener("click", audCargarAuditoria);
}

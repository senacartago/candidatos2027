// =========================================================================
// SOPORTES: verificación manual sobre la evaluación GUARDADA en Sheets.
// Se parte del snapshot de la persona (igual que el Acta de Cierre), se
// editan experiencias (con o sin PDF), se recalculan totales y veredicto,
// y al validar se crea una versión nueva con los ajustes.
// Los PDF viven solo en memoria; nunca se suben.
// =========================================================================
const PDFJS_LIB_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDFJS_WORKER_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

const soportesState = {
  nec: "",            // NEC seleccionada
  key: "",            // clave compuesta de la persona (igual que Cierre)
  rec: null,          // registro de Cierre (id, NEC, versión...)
  snapOriginal: null, // evaluación guardada tal como vino de Sheets
  snap: null,         // copia de trabajo con los ajustes
  selExpId: null,     // experiencia seleccionada
  files: [], activeIdx: -1, pdfDoc: null, pageNum: 1, scale: 1.3,
  asoc: {},           // { [key]: [ajuste pendiente o validado] }
  propuestas: {},     // { 'archivo#pagina': {experiencia_id, motivo, estado} }
  preFill: null,      // valores para llenar el formulario al usar una propuesta
  linksNec: null,     // { [últimos 4 dígitos]: link de la carpeta }; null = aún no leído
  linksCargando: false,
  linksError: "",
  barridoEnCurso: false
};

const sopClone_ = (o) => JSON.parse(JSON.stringify(o));

// Toma el último grupo de 4 dígitos del texto (sirve para "NEC-2026-2626" y para "NEC-2026-2626 - Instructor ...").
const sopUltimos4_ = (codigo) => { const g = String(codigo || "").match(/\d{4}/g); return g ? g[g.length - 1] : ""; };
// Enlaces de carpetas por NEC: se leen de la pestaña 'soportes' de la hoja (acción get_soportes_nec).
// linksNec: null = sin leer; {} = leído sin datos o con error.
async function cargarLinksSoportesNec_() {
  if (soportesState.linksCargando) return;
  soportesState.linksCargando = true;
  try {
    const r = await fetch(`${CONS_WEBAPP_URL}?action=get_soportes_nec`).then((x) => x.json());
    if (!r || r.ok !== true || !Array.isArray(r.soportes)) throw new Error((r && (r.error || r.aviso)) || "Respuesta no válida");
    const mapa = {};
    r.soportes.forEach((x) => { if (x.codigo_nec && x.link_carpeta) mapa[sopUltimos4_(x.codigo_nec)] = x.link_carpeta; });
    soportesState.linksNec = mapa;
    soportesState.linksError = "";
  } catch (err) {
    soportesState.linksNec = {};
    soportesState.linksError = `No se pudo leer la pestaña soportes: ${err.message}.`;
  } finally {
    soportesState.linksCargando = false;
    renderSoportes();
  }
}
function sopLinkCarpetaNec_(nec) { return soportesState.linksNec ? (soportesState.linksNec[sopUltimos4_(nec)] || "") : null; }
const sopNum_ = (v) => Number(v) || 0;

function sopSetEstado_(texto, color) {
  ["sopEstado", "sopEstadoGlobal"].forEach((id) => {
    const el = $(id);
    if (el) { el.textContent = texto; el.style.color = color || "var(--text-muted)"; }
  });
}

// ---------- Selección de persona (lista desde Sheets, agrupada por NEC) ----------
async function cargarListaSoportes_() {
  if (typeof fvState !== "undefined" && !fvState.liveSynced && typeof syncFuentesVerdadFromSheets === "function") {
    await syncFuentesVerdadFromSheets();
  }
  return typeof getCierreAvailableRecords === "function" ? getCierreAvailableRecords() : [];
}

async function cargarPersonaSoportes_(key, expId) {
  soportesState.key = key;
  soportesState.selExpId = expId || null;
  soportesState.snap = null;
  soportesState.snapOriginal = null;
  renderSoportes();
  await selectCierrePostulado(key); // carga desde Sheets (o memoria) y deja el snapshot en cierreState
  const snap = cierreState.currentSnapshot;
  soportesState.rec = cierreState.currentRecord;
  if (snap) {
    soportesState.snapOriginal = sopClone_(snap);
    soportesState.snap = sopClone_(snap);
    soportesState.nec = snap.codigo_nec || soportesState.nec;
  } else {
    sopSetEstado_("No se pudo cargar la evaluación guardada de esta persona.", "#b91c1c");
  }
  renderSoportes();
}

function abrirSoportesDesdeActa(expId) {
  const key = cierreState.selectedKey;
  if (!key) return;
  switchAppView("soportes");
  cargarPersonaSoportes_(key, expId);
}

// ---------- Recalculo de totales y veredicto (sobre el snapshot) ----------
function recalcularSnapshotSoportes_(snap) {
  const exps = snap.experiencias || [];
  const suma = (cat) => exps
    .filter((x) => x.isPertinent && x.categoria === cat)
    .reduce((a, x) => a + sopNum_(x.mesesValidos), 0);
  const tec = +suma("tecnica").toFixed(2);
  const sena = +suma("instructor_sena").toFixed(2);
  const doc = +suma("docencia").toFixed(2);
  const reglas = snap.reglas || {};
  const docNeto = +(reglas.doc_incluye_sena ? doc + sena : doc).toFixed(2);
  const total = +(tec + docNeto).toFixed(2);

  snap.meses = {
    ...(snap.meses || {}),
    tecnico_neto: tec,
    docente_externo_neto: doc,
    sena_neto: sena,
    docente_mas_sena_neto: +(doc + sena).toFixed(2),
    docente_computado_neto: docNeto,
    total_neto: total
  };

  const r1t = sopNum_(reglas.req_tec_1), r1d = sopNum_(reglas.req_doc_1);
  const r2t = sopNum_(reglas.req_tec_2), r2d = sopNum_(reglas.req_doc_2);
  const cumple1 = tec >= r1t && docNeto >= r1d && total >= r1t + r1d;
  const cumple2 = tec >= r2t && docNeto >= r2d && total >= r2t + r2d;
  const nbc = snap.nbc_status || "";

  if (nbc === "NO_COINCIDE" || nbc === "SIN_TITULO" || !snap.habilitante) {
    // Lo que falla es el NBC: los soportes de tiempo no lo corrigen. Se conserva el dictamen original.
    return { status: snap.status, motivo: snap.motivo, tec, docNeto };
  }
  if (!(cumple1 || cumple2)) {
    const faltas = [];
    if (tec < r2t) faltas.push(`técnica ${tec.toFixed(2)}m < ${r2t}m`);
    if (docNeto < r2d) faltas.push(`docencia ${docNeto.toFixed(2)}m < ${r2d}m`);
    if (total < r2t + r2d) faltas.push(`total neto ${total.toFixed(2)}m < ${r2t + r2d}m`);
    return { status: "NO CUMPLE", motivo: `Tiempos insuficientes: ${faltas.join("; ")}.`, tec, docNeto };
  }
  if (nbc === "VERIFICAR_NBC") {
    return { status: "VERIFICAR NBC", motivo: `Tiempos cumplen (${tec.toFixed(2)}m téc, ${docNeto.toFixed(2)}m doc), pero requiere confirmar el NBC.`, tec, docNeto };
  }
  return { status: "CUMPLE", motivo: `Tiempos cumplen (${tec.toFixed(2)}m téc, ${docNeto.toFixed(2)}m doc).`, tec, docNeto };
}

function aplicarRecalculoSoportes_() {
  const r = recalcularSnapshotSoportes_(soportesState.snap);
  soportesState.snap.status = r.status;
  soportesState.snap.motivo = r.motivo;
}

// ---------- Archivos PDF (solo memoria) ----------
function cargarPdfJsSoportes_() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = PDFJS_LIB_URL;
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL; resolve(window.pdfjsLib); };
    s.onerror = () => reject(new Error("No se pudo cargar pdf.js desde la CDN."));
    document.head.appendChild(s);
  });
}

function agregarArchivosSoportes_(lista) {
  lista.forEach((f) => {
    if (!/\.pdf$/i.test(f.name)) return;
    if (soportesState.files.some((x) => x.name === f.name && x.size === f.size)) return;
    soportesState.files.push({ name: f.name, size: f.size, file: f });
  });
  renderSoportes();
}

async function elegirCarpetaSoportes_() {
  if (!window.showDirectoryPicker) { sopSetEstado_("Este navegador no permite elegir carpetas. Use Elegir archivos o arrastre los PDF."); return; }
  let dir;
  try { dir = await window.showDirectoryPicker({ mode: "read" }); } catch (_) { return; }
  const lista = [];
  for await (const entry of dir.values()) {
    if (entry.kind === "file" && /\.pdf$/i.test(entry.name)) lista.push(await entry.getFile());
  }
  agregarArchivosSoportes_(lista);
}

// Opciones de certificado al que puede asociarse un PDF: título habilitante y cada experiencia de la evaluación.
function opcionesAsociadoSoportes_(snap) {
  const opts = [{ value: "", text: "— Sin asociar —" }];
  if (snap && snap.habilitante) opts.push({ value: "hab", text: `Título habilitante · ${snap.habilitante.titulo || ""} (${snap.habilitante.institucion || ""})` });
  ((snap && snap.experiencias) || []).forEach((x) => opts.push({ value: String(x.id), text: `Experiencia · ${x.titulo || ""} (${x.institucion || ""}) ${x.fecha_inicio || ""} → ${x.fecha_fin || ""}` }));
  return opts;
}
function etiquetaAsociadoSoportes_(valor) {
  if (valor === "hab") return "Título habilitante";
  const exp = soportesState.snap && (soportesState.snap.experiencias || []).find((x) => String(x.id) === String(valor));
  return exp ? `${exp.titulo || "Experiencia"} (${exp.institucion || ""})` : "";
}

// Bloque bajo la previsualización: analizar el PDF abierto con OpenAI (solo al hacer clic).
function bloqueAnalisisSoportesHtml_() {
  const item = soportesState.files[soportesState.activeIdx];
  if (!item || !soportesState.snap) return "";
  const ai = item.ai;
  return `
    <div style="margin-top:10px; border-top:1px solid #e2e8f0; padding-top:10px;">
      <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
        <button type="button" class="btn btn-xs btn-primary" id="btnSopOpenai" ${isReadOnlyRole() ? "disabled" : ""}>Analizar con OpenAI</button>
        <span id="sopAiEstado" style="font-size:0.76rem; color:var(--text-muted);"></span>
      </div>
      ${ai ? `<div style="font-size:0.78rem; margin-top:6px;">Legibilidad: <strong>${escapeHtml(ai.legibilidad || "sin dato")}</strong> · tipo sugerido: ${escapeHtml(ai.tipo || "—")}</div>` : ""}
    </div>`;
}

async function abrirPdfSoportes_(idx) {
  soportesState.activeIdx = idx;
  soportesState.pageNum = 1;
  try {
    const lib = await cargarPdfJsSoportes_();
    soportesState.pdfDoc = await lib.getDocument({ data: await soportesState.files[idx].file.arrayBuffer() }).promise;
  } catch (err) {
    soportesState.pdfDoc = null;
    sopSetEstado_(`No se pudo abrir el PDF: ${err.message}`, "#b91c1c");
  }
  renderSoportes();
}

async function pintarPaginaSoportes_() {
  const doc = soportesState.pdfDoc, canvas = $("sopCanvas");
  if (!doc || !canvas) return;
  const page = await doc.getPage(soportesState.pageNum);
  const vp = page.getViewport({ scale: soportesState.scale });
  canvas.width = vp.width; canvas.height = vp.height;
  await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
  const info = $("sopPagInfo");
  if (info) info.textContent = `Página ${soportesState.pageNum} de ${doc.numPages}`;
}

function cambiarPaginaSoportes_(delta) {
  const doc = soportesState.pdfDoc; if (!doc) return;
  const n = soportesState.pageNum + delta;
  if (n < 1 || n > doc.numPages) return;
  soportesState.pageNum = n; pintarPaginaSoportes_();
}

function cambiarZoomSoportes_(delta) {
  soportesState.scale = Math.min(3, Math.max(0.6, soportesState.scale + delta));
  pintarPaginaSoportes_();
}

// Quita un PDF de la memoria y deshace lo que quedó pendiente con él (sin tocar lo ya validado).
function quitarPdfSoportes_(idx) {
  const item = soportesState.files[idx];
  if (!item || isReadOnlyRole()) return;
  const snap = soportesState.snap, orig = soportesState.snapOriginal;
  const lista = soportesState.asoc[soportesState.key] || [];
  if (snap) {
    lista.filter((a) => !a.validado && a.nombre_archivo === item.name).forEach((a) => {
      if (String(a.id_registro).startsWith("HAB-")) {
        if (orig && orig.habilitante) snap.habilitante = sopClone_(orig.habilitante); else delete snap.habilitante;
        snap.institucion_habilitante = orig ? orig.institucion_habilitante : snap.institucion_habilitante;
      } else if (orig && (orig.experiencias || []).some((x) => x.id === a.id_registro)) {
        revertirAjusteExperiencia_(a.id_registro);
      } else {
        snap.experiencias = (snap.experiencias || []).filter((x) => x.id !== a.id_registro);
      }
    });
    soportesState.asoc[soportesState.key] = (soportesState.asoc[soportesState.key] || []).filter((a) => a.validado || a.nombre_archivo !== item.name);
    aplicarRecalculoSoportes_();
  }
  soportesState.files.splice(idx, 1);
  if (soportesState.activeIdx === idx) { soportesState.activeIdx = -1; soportesState.pdfDoc = null; soportesState.pageNum = 1; }
  else if (soportesState.activeIdx > idx) soportesState.activeIdx -= 1;
  renderSoportes();
}

function limpiarSoportesPdf_() {
  if (isReadOnlyRole()) return;
  for (let i = soportesState.files.length - 1; i >= 0; i--) quitarPdfSoportes_(i);
  sopSetEstado_("Soportes limpiados de la memoria. Los ajustes validados no se tocaron.");
}

// ---------- Ajustes ----------
function mesesFechasSoportes_(ini, fin) {
  const d1 = parseDateSafe(ini), d2 = parseDateSafe(fin);
  if (!d1 || !d2 || d2 < d1) return null;
  return calcMonths(d1, d2);
}

// Aplica un ajuste a una experiencia del snapshot de trabajo y deja constancia en las asociaciones pendientes.
function aplicarAjusteExperiencia_(expId, ajuste) {
  const snap = soportesState.snap;
  const exp = (snap.experiencias || []).find((x) => x.id === expId);
  const orig = (soportesState.snapOriginal.experiencias || []).find((x) => x.id === expId);
  if (!exp || !orig) return;
  exp.isPertinent = ajuste.criterio === "pertinente";
  exp.pertSource = exp.isPertinent ? "manual_in" : "manual_out";
  exp.pertReason = `Ajuste manual: ${ajuste.justificacion}`;
  if (!exp.isPertinent) {
    exp.mesesValidos = 0;
  } else if (ajuste.meses_manuales !== null && ajuste.meses_manuales !== undefined) {
    exp.mesesValidos = ajuste.meses_manuales;
  } else if (ajuste.fecha_inicio_certificado && ajuste.fecha_fin_certificado) {
    exp.mesesValidos = mesesFechasSoportes_(ajuste.fecha_inicio_certificado, ajuste.fecha_fin_certificado) ?? sopNum_(orig.mesesPost);
  } else {
    exp.mesesValidos = sopNum_(orig.mesesPost);
  }
  exp.mesesValidos = +sopNum_(exp.mesesValidos).toFixed(2);
  exp.ajuste_soporte = { ...ajuste };
  const lista = (soportesState.asoc[soportesState.key] || []).filter((a) => a.validado || a.id_registro !== expId);
  lista.push({ ...ajuste, id_registro: expId, tipo_registro: "experiencia", categoria: exp.categoria,
    institucion: exp.institucion || "", titulo: exp.titulo || "", validado: false, fecha_registro: new Date().toISOString() });
  soportesState.asoc[soportesState.key] = lista;
  aplicarRecalculoSoportes_();
}

function revertirAjusteExperiencia_(expId) {
  const snap = soportesState.snap, orig = (soportesState.snapOriginal.experiencias || []).find((x) => x.id === expId);
  const exp = (snap.experiencias || []).find((x) => x.id === expId);
  if (!exp || !orig) return;
  Object.assign(exp, { isPertinent: orig.isPertinent, pertSource: orig.pertSource, pertReason: orig.pertReason, mesesValidos: orig.mesesValidos });
  delete exp.ajuste_soporte;
  soportesState.asoc[soportesState.key] = (soportesState.asoc[soportesState.key] || []).filter((a) => a.validado || a.id_registro !== expId);
  aplicarRecalculoSoportes_();
}

async function guardarAjusteSoportes_() {
  if (isReadOnlyRole() || !soportesState.snap) return;
  const expId = soportesState.selExpId;
  const just = $("sopJust").value.trim();
  if (!just) { sopSetEstado_("La justificación es obligatoria.", "#b91c1c"); return; }
  const ini = $("sopFechaIni").value, fin = $("sopFechaFin").value;
  if (ini && fin && fin < ini) { sopSetEstado_("La fecha final es anterior a la inicial.", "#b91c1c"); return; }
  const criterio = $("sopCriterio").value === "pertinente" ? "pertinente" : "no_pertinente";
  const mesesRaw = $("sopMeses").value.trim();
  let meses = null;
  if (criterio === "pertinente" && mesesRaw !== "") {
    meses = Number(mesesRaw.replace(",", "."));
    if (!Number.isFinite(meses) || meses < 0) { sopSetEstado_("Los meses deben ser un número mayor o igual a 0.", "#b91c1c"); return; }
    meses = Math.round(meses * 100) / 100;
  }
  const item = soportesState.files[soportesState.activeIdx];
  let nombre = "", pagina = "";
  if (item && $("sopUsarPdf") && $("sopUsarPdf").checked) {
    nombre = item.name; pagina = String(soportesState.pageNum);
  }
  // La referencia es el nombre del PDF y la página, o la APE si el soporte viene de la base. El PDF no se guarda ni se huella.
  const referencia = nombre ? `${nombre} p. ${pagina}` : "";
  const orig = soportesState.snapOriginal.experiencias.find((x) => x.id === expId);
  aplicarAjusteExperiencia_(expId, {
    criterio, meses_manuales: criterio === "pertinente" ? meses : null, meses_automaticos: sopNum_(orig && orig.mesesValidos),
    referencia_fuente: referencia, nombre_archivo: nombre, pagina,
    fecha_inicio_certificado: ini, fecha_fin_certificado: fin,
    fecha_inicio_excel: orig ? orig.fecha_inicio || "" : "", fecha_fin_excel: orig ? orig.fecha_fin || "" : "",
    justificacion: just, fecha_ajuste: new Date().toISOString()
  });
  const exp = soportesState.snap.experiencias.find((x) => x.id === expId);
  const tituloEd = ($("sopFormTitulo") && $("sopFormTitulo").value.trim()) || "";
  const instEd = ($("sopFormInst") && $("sopFormInst").value.trim()) || "";
  if (exp) { if (tituloEd) exp.titulo = tituloEd; if (instEd) exp.institucion = instEd; }
  if (item) item.asociadoA = expId;
  renderSoportes();
  sopSetEstado_("Ajuste aplicado. Revise los totales y valide para crear la versión.", "#15803d");
}

// Título habilitante: actualiza el título guardado y registra el soporte (mismo efecto que el registro nuevo de título).
function guardarAjusteTituloSoportes_() {
  if (isReadOnlyRole() || !soportesState.snap) return;
  const snap = soportesState.snap;
  const just = $("sopJust").value.trim();
  const titulo = $("sopFormTitulo").value.trim();
  const inst = $("sopFormInst").value.trim();
  const grado = $("sopFormGrado").value;
  if (!just) { sopSetEstado_("La justificación es obligatoria y debe describir el documento.", "#b91c1c"); return; }
  if (!titulo || !inst || !grado) { sopSetEstado_("Indique título, institución y fecha de grado.", "#b91c1c"); return; }
  const item = soportesState.files[soportesState.activeIdx];
  const nombre = item ? item.name : "";
  const pagina = item ? String(soportesState.pageNum) : "";
  const ref = nombre ? `APE ${snap.id_inscripcion} · ${nombre} p.${pagina}` : `APE ${snap.id_inscripcion}`;
  snap.habilitante = { titulo, institucion: inst, fecha_grado: grado, origen: "soporte_ajustado", referencia: ref };
  snap.fecha_grado = grado;
  snap.institucion_habilitante = inst;
  snap.nbc_status = "COINCIDE";
  snap.matched_nbcs = ["Validado manualmente (soporte APE)"];
  const lista = (soportesState.asoc[soportesState.key] || []);
  lista.push({
    id_registro: `HAB-${Date.now()}`, tipo_registro: "titulo_habilitante", categoria: "titulo_habilitante",
    institucion: inst, titulo, referencia_fuente: ref, nombre_archivo: nombre, pagina,
    criterio: "pertinente", meses_manuales: null, meses_automaticos: 0,
    fecha_inicio_certificado: grado, fecha_fin_certificado: "", fecha_inicio_excel: "", fecha_fin_excel: "",
    justificacion: just, fecha_ajuste: new Date().toISOString(), validado: false
  });
  soportesState.asoc[soportesState.key] = lista;
  if (item) item.asociadoA = "hab";
  aplicarRecalculoSoportes_();
  renderSoportes();
  sopSetEstado_("Título aplicado. Revise y valide para crear la versión.", "#15803d");
}

// ---------- + Nuevo: registros que no están en el Excel (referencia APE) ----------
const SOP_NUEVO_TIPOS_ = {
  titulo_habilitante: "Título habilitante (formación mínima del perfil)",
  educacion_formal: "Educación formal (no habilitante)",
  tecnica: "Experiencia técnica",
  instructor_sena: "Experiencia SENA",
  docencia: "Experiencia docente"
};
const SOP_ROLES_ESCRITURA_ = ["admin", "evaluador"];

// Docencia e instructor SENA se solapan entre sí; técnica solo con técnica.
const naturalezaSoportes_ = (categoria) => (categoria === "tecnica" ? "tecnica" : "docencia");

// Meses (días inclusivos / 30) de [ini, fin] que no caen dentro de otros intervalos de la misma naturaleza.
function mesesSinSolapeSoportes_(ini, fin, otros) {
  const d1 = parseDateSafe(ini), d2 = parseDateSafe(fin);
  if (!d1 || !d2) return null;
  if (d2 < d1) return 0; // Ej.: periodo anterior a la graduación, ya recortado.
  let libres = 0;
  for (let t = d1.getTime(); t <= d2.getTime(); t += 86400000) {
    if (!otros.some((o) => t >= o.s && t <= o.e)) libres++;
  }
  return +(libres / 30).toFixed(2);
}

// Regla de funciones explícitas (política de soportes de experiencia).
// Cumple si el certificado trae una función general (cargo o proceso) y al menos una función particular (acción concreta).
// Solo avisa: no bloquea el registro.
function sopEvaluarFuncionesExplicitas_(general, particularesTexto) {
  const g = String(general || "").trim();
  const particulares = String(particularesTexto || "").split(/\n|;/).map((x) => x.trim()).filter(Boolean);
  const alertas = [];
  if (!g) alertas.push("falta la función general (cargo o proceso)");
  if (!particulares.length) alertas.push("falta al menos una función particular (acción concreta)");
  return { cumple: alertas.length === 0, alertas, particulares };
}

function sopActualizarAlertaFunciones_() {
  const el = $("sopAlertaFunciones");
  if (!el) return;
  const tipo = $("sopNuevoTipo")?.value || "";
  const esExperiencia = !(tipo === "titulo_habilitante" || tipo === "educacion_formal");
  const bloque = $("sopBloqueFunciones");
  if (bloque) bloque.style.display = esExperiencia ? "grid" : "none";
  if (!esExperiencia) { el.innerHTML = ""; return; }
  const r = sopEvaluarFuncionesExplicitas_($("sopNuevoGeneral")?.value, $("sopNuevoParticulares")?.value);
  el.innerHTML = r.cumple
    ? `<span style="color:#15803d;">Funciones explícitas: cumple.</span>`
    : `<span style="color:#b45309;">⚠ Sin funciones explícitas: ${escapeHtml(r.alertas.join("; "))}. Puede registrar, pero debe justificarlo.</span>`;
}

function agregarRegistroNuevoSoportes_() {
  if (isReadOnlyRole() || !soportesState.snap) return;
  const rol = state.currentUser && state.currentUser.rol;
  if (!SOP_ROLES_ESCRITURA_.includes(rol)) { sopSetEstado_("Solo administrador o evaluador puede agregar registros.", "#b91c1c"); return; }
  const snap = soportesState.snap;
  const tipo = $("sopNuevoTipo").value;
  const titulo = $("sopNuevoTitulo").value.trim();
  const inst = $("sopNuevoInst").value.trim();
  const just = $("sopNuevoJust").value.trim();
  const ini = $("sopNuevoIni").value, fin = $("sopNuevoFin").value, grado = $("sopNuevoGrado").value;
  if (!SOP_NUEVO_TIPOS_[tipo]) { sopSetEstado_("Seleccione el tipo de registro.", "#b91c1c"); return; }
  if (!titulo) { sopSetEstado_("Escriba el título o el cargo.", "#b91c1c"); return; }
  if (!inst) { sopSetEstado_("Escriba la institución.", "#b91c1c"); return; }
  if (!just) { sopSetEstado_("La justificación es obligatoria y debe describir el documento.", "#b91c1c"); return; }
  const pdf = soportesState.files[soportesState.activeIdx];
  if (!pdf) { sopSetEstado_("Abra el PDF que soporta este registro. Cada registro debe quedar asociado a su certificado.", "#b91c1c"); return; }
  const pagina = soportesState.pageNum;

  const idReg = `NUEVO-${Date.now()}`;
  const ref = `APE ${snap.id_inscripcion} · ${pdf.name} p.${pagina}`;
  const esExperiencia = !(tipo === "titulo_habilitante" || tipo === "educacion_formal");
  const general = $("sopNuevoGeneral") ? $("sopNuevoGeneral").value.trim() : "";
  const particularesTexto = $("sopNuevoParticulares") ? $("sopNuevoParticulares").value : "";
  const funciones = esExperiencia ? sopEvaluarFuncionesExplicitas_(general, particularesTexto) : null;
  const fila = {
    id_registro: idReg, tipo_registro: tipo, categoria: tipo === "titulo_habilitante" || tipo === "educacion_formal" ? "formacion" : tipo,
    institucion: inst, titulo, referencia_fuente: ref, nombre_archivo: pdf.name, pagina,
    criterio: "pertinente", meses_manuales: null, meses_automaticos: 0,
    fecha_inicio_certificado: "", fecha_fin_certificado: "", fecha_inicio_excel: "", fecha_fin_excel: "",
    justificacion: just, fecha_ajuste: new Date().toISOString(), validado: false,
    funcion_general: general, funciones_particulares: funciones ? funciones.particulares : [],
    alerta_funciones: funciones && !funciones.cumple ? funciones.alertas.join("; ") : ""
  };

  if (tipo === "titulo_habilitante" || tipo === "educacion_formal") {
    if (!grado) { sopSetEstado_("Indique la fecha de grado.", "#b91c1c"); return; }
    fila.fecha_inicio_certificado = grado; // En registros de formación, esta columna guarda la fecha de grado.
    if (tipo === "titulo_habilitante") {
      if (snap.habilitante) { sopSetEstado_("Ya hay un título habilitante. El nuevo queda registrado, pero no cambia el veredicto.", "#b45309"); }
      else {
        snap.habilitante = { titulo, institucion: inst, fecha_grado: grado, origen: "soporte_nuevo", referencia: ref };
        snap.fecha_grado = grado;
        snap.institucion_habilitante = inst;
        snap.nbc_status = "COINCIDE";
        snap.matched_nbcs = ["Validado manualmente (soporte APE)"];
      }
    }
  } else {
    if (!ini || !fin) { sopSetEstado_("Indique fecha de inicio y fin del certificado.", "#b91c1c"); return; }
    if (fin < ini) { sopSetEstado_("La fecha final es anterior a la inicial.", "#b91c1c"); return; }
    const nat = naturalezaSoportes_(tipo);
    let d1 = parseDateSafe(ini);
    const d2 = parseDateSafe(fin);
    // Docencia e instructor SENA solo cuentan desde la graduación del título habilitante.
    const gradoHab = snap.fecha_grado ? parseDateSafe(snap.fecha_grado) : null;
    if (tipo !== "tecnica" && gradoHab && d1 < gradoHab) d1 = gradoHab;
    const otros = (snap.experiencias || [])
      .filter((x) => x.isPertinent && naturalezaSoportes_(x.categoria) === nat && parseDateSafe(x.fecha_inicio) && parseDateSafe(x.fecha_fin))
      .map((x) => ({ s: parseDateSafe(x.fecha_inicio).getTime(), e: parseDateSafe(x.fecha_fin).getTime() }));
    const meses = mesesSinSolapeSoportes_(d1, d2, otros);
    if (meses === null) { sopSetEstado_("Las fechas no son válidas para calcular meses.", "#b91c1c"); return; }
    snap.experiencias = snap.experiencias || [];
    snap.experiencias.push({
      id: idReg, categoria: tipo, titulo, institucion: inst, fecha_inicio: ini, fecha_fin: fin,
      isPertinent: meses > 0, pertSource: "manual_in", pertReason: `Registro nuevo (APE): ${just}`,
      mesesPre: 0, mesesPost: meses, mesesValidos: meses, nuevo: true,
      ajuste_soporte: { criterio: "pertinente", justificacion: just, referencia_fuente: ref }
    });
    fila.categoria = tipo;
    fila.fecha_inicio_certificado = ini; fila.fecha_fin_certificado = fin;
    fila.meses_manuales = meses; fila.meses_automaticos = 0;
    if (meses === 0) fila.justificacion = `${just} (sin meses: el periodo se cruza por completo con otro registro de la misma naturaleza)`;
  }

  const lista = (soportesState.asoc[soportesState.key] || []);
  lista.push(fila);
  soportesState.asoc[soportesState.key] = lista;
  aplicarRecalculoSoportes_();
  renderSoportes();
  const aviso = fila.alerta_funciones ? ` Aviso: sin funciones explícitas (${fila.alerta_funciones}).` : "";
  sopSetEstado_(`Registro agregado con referencia "${ref}".${aviso} Revise y valide para crear la versión.`, fila.alerta_funciones ? "#b45309" : "#15803d");
}

// ---------- Validación: una versión nueva con evaluación + soportes ----------
async function validarSoportesPersona_() {
  if (isReadOnlyRole() || !soportesState.snap) return;
  if (!state.currentUser || !state.currentUser.usuario) { sopSetEstado_("Inicie sesión como evaluador o administrador.", "#b91c1c"); return; }
  const snap = soportesState.snap, orig = soportesState.snapOriginal;
  const pendientes = (soportesState.asoc[soportesState.key] || []).filter((a) => !a.validado);
  const ahora = typeof getLocalISOWithOffset === "function" ? getLocalISOWithOffset() : new Date().toISOString();
  const evaluador = typeof getEvaluatorSignature === "function" ? getEvaluatorSignature() : state.currentUser.usuario;
  const versionNueva = sopNum_(orig.version_revision) + 1;
  if (!confirm(`Se creará la versión ${versionNueva} de ${snap.aspirante} (${snap.id_inscripcion}) con ${pendientes.length} ajuste(s) nuevo(s). ¿Continuar?`)) return;

  const snapNuevo = sopClone_(snap);
  snapNuevo.version_revision = versionNueva;
  snapNuevo.timestamp_evaluacion = ahora;
  snapNuevo.evaluador = evaluador;
  snapNuevo.verificacion_soportes = true;

  const resumen = (snapNuevo.experiencias || []).filter((x) => x.ajuste_soporte).map((x) =>
    `${x.institucion}: ${x.isPertinent ? "pertinente" : "no pertinente"}, ${sopNum_(x.mesesValidos).toFixed(2)} m. ${x.ajuste_soporte.justificacion}`).join(" | ");
  const rec = {
    timestamp_evaluacion: ahora, evaluador, version_revision: versionNueva,
    id_inscripcion: snap.id_inscripcion, codigo_nec: snap.codigo_nec, nombre_aspirante: snap.aspirante,
    veredicto_final: snap.status === "CUMPLE" ? "CUMPLE" : "NO CUMPLE",
    causal_no_cumple: snap.status === "CUMPLE" ? "" : (snap.motivo || ""),
    // Los meses validados deben coincidir con la evaluación: la lista de postulados y su orden los leen de aquí.
    meses_tecnicos_validados: sopNum_(snap.meses && snap.meses.tecnico_neto),
    meses_docentes_validados: sopNum_(snap.meses && snap.meses.docente_computado_neto),
    resumen_ejecutivo: `Verificación de soportes (v${versionNueva}). ${snap.motivo || ""} Exp. Técnica neta HV: ${sopNum_(snap.meses && snap.meses.tecnico_neto).toFixed(2)} m; Docencia+SENA neta HV: ${sopNum_(snap.meses && snap.meses.docente_computado_neto).toFixed(2)} m (SENA: ${sopNum_(snap.meses && snap.meses.sena_neto).toFixed(2)} m).`,
    observaciones_evaluador: `Verificación manual de soportes sobre la evaluación v${orig.version_revision}. ${resumen}`,
    veredicto_fase2: "VERIFICADO MANUAL (soportes)",
    fecha_grado_usada: snap.fecha_grado || "",
    institucion_habilitante: snap.institucion_habilitante || "",
    ruta_evaluacion: "F1 -> F2 (soportes manuales)",
    accion_auditoria: `VERIFICACION_SOPORTES_V${versionNueva}`,
    _snapshot_cierre: snapNuevo,
    _extra_evaluaciones: {
      titulos_academicos: snap.habilitante ? `${snap.habilitante.titulo} (${snap.habilitante.institucion || ""})` : "Sin título habilitante",
      meses_tecnicos_brutos: sopNum_(snap.meses && snap.meses.tecnico_neto),
      meses_docentes_brutos: sopNum_(snap.meses && snap.meses.docente_externo_neto),
      meses_instructor_sena: sopNum_(snap.meses && snap.meses.sena_neto),
      soportes_completos: `Sí: ${pendientes.length} ajuste(s) nuevo(s) en esta versión`,
      resumen_fase2: resumen || "Sin cambios de soportes en esta versión."
    }
  };
  const body = {
    accion: "guardar_evaluacion_lote",
    usuario: state.currentUser.usuario,
    nombre_evaluador: state.currentUser.nombre_completo || state.currentUser.usuario,
    rol: state.currentUser.rol,
    registros: [rec],
    soportes: [{ id_inscripcion: snap.id_inscripcion, codigo_nec: snap.codigo_nec, nombre_aspirante: snap.aspirante,
      filas: pendientes.map((a) => ({ ...a })) }]
  };

  sopSetEstado_("Guardando en Sheets...");
  try {
    const res = await fetch(AUTH_WEBAPP_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) });
    const data = JSON.parse(await res.text());
    if (!data || !data.ok) throw new Error(data?.error || "Error al guardar en Google Sheets.");
    pendientes.forEach((a) => { a.validado = true; });
    const verServidor = data.versiones && data.versiones[0] ? data.versiones[0].version_revision : versionNueva;
    // Actualiza el Acta con la versión nueva, sin volver a consultar Sheets.
    snapNuevo.version_revision = verServidor;
    cierreState.snapshotCache.set(soportesState.key, snapNuevo);
    cierreState.currentSnapshot = snapNuevo;
    soportesState.snapOriginal = sopClone_(snapNuevo);
    soportesState.snap = sopClone_(snapNuevo);
    sopSetEstado_(`Guardado como versión ${verServidor}. El Acta ya muestra esta versión.`, "#15803d");
    renderSoportes();
  } catch (err) {
    sopSetEstado_(`No se guardó: ${err.message}`, "#b91c1c");
  }
}

// ---------- Pantalla ----------
async function renderSoportes() {
  const cuerpo = $("soportesCuerpo");
  if (!cuerpo) return;
  const recs = (typeof getCierreAvailableRecords === "function") ? getCierreAvailableRecords() : [];
  if (!recs.length) {
    cuerpo.innerHTML = `<div class="card" style="font-size:0.85rem;">No hay evaluaciones cargadas en Sheets. Cargue el lote en Valorar HV o revise la conexión.</div>`;
    return;
  }
  const necs = [...new Set(recs.map((r) => r.codigo_nec).filter(Boolean))].sort();
  if (!soportesState.nec || !necs.includes(soportesState.nec)) soportesState.nec = necs[0];
  const personas = recs.filter((r) => r.codigo_nec === soportesState.nec)
    .sort((a, b) => (Number(a.meritPos) || 999) - (Number(b.meritPos) || 999));
  const opcNec = necs.map((n) => `<option value="${escapeHtml(n)}" ${n === soportesState.nec ? "selected" : ""}>${escapeHtml(n)}</option>`).join("");
  const opcPer = personas.map((r) => `<option value="${escapeHtml(r.key)}" ${r.key === soportesState.key ? "selected" : ""}>#${escapeHtml(String(r.meritPos || "-"))} · ${escapeHtml(r.nombre_aspirante)} · ${escapeHtml(r.veredicto_final || "")}</option>`).join("");
  if (soportesState.linksNec === null && !soportesState.linksCargando) cargarLinksSoportesNec_();
  if (!vaCargado && !vaIntentado && !vaCargando) cargarVeredictosAjuste_().then(() => renderSoportes());
  const linkNec = sopLinkCarpetaNec_(soportesState.nec);
  const botonCarpeta = linkNec === null
    ? `<button type="button" class="btn btn-xs" disabled>Leyendo soportes…</button>`
    : soportesState.linksError
      ? `<span style="font-size:0.76rem; color:#b45309;">${escapeHtml(soportesState.linksError)}</span>`
      : linkNec
        ? `<button type="button" class="btn btn-xs btn-primary" id="btnSopCarpetaNec">Abrir carpeta OneDrive NEC-${escapeHtml(sopUltimos4_(soportesState.nec))}</button>`
        : `<button type="button" class="btn btn-xs" disabled title="Este NEC no tiene carpeta de soportes registrada">No hay soportes para este NEC</button>`;
  const barra = `
    <div class="card" style="margin-bottom:12px; display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
      <strong>Verificación de soportes</strong>
      <label style="font-size:0.8rem;">NEC <select id="sopNec" style="min-width:220px;">${opcNec}</select></label>
      <label style="font-size:0.8rem;">Instructor evaluado <select id="sopPersona" style="min-width:380px;"><option value="">— Seleccione —</option>${opcPer}</select></label>
      <button type="button" class="btn btn-xs" id="btnSopVolverActa">Ver Acta</button>
      ${botonCarpeta}
    </div>`;

  if (!soportesState.snap) {
    cuerpo.innerHTML = barra + `<div class="card" style="font-size:0.85rem; color:var(--text-muted);">Seleccione un instructor para revisar su evaluación guardada. También puede abrirlo desde el botón Verificar soportes del Acta.</div>`;
    bindSoportes_();
    return;
  }

  const snap = soportesState.snap, orig = soportesState.snapOriginal;
  const exps = snap.experiencias || [];
  const asocs = soportesState.asoc[soportesState.key] || [];
  const pendientes = asocs.filter((a) => !a.validado).length;
  const selExp = exps.find((x) => x.id === soportesState.selExpId) || null;
  const origExp = selExp ? (orig.experiencias || []).find((x) => x.id === selExp.id) : null;
  const cambio = orig.status !== snap.status || sopNum_(orig.meses && orig.meses.tecnico_neto) !== sopNum_(snap.meses && snap.meses.tecnico_neto);

  const hab = snap.habilitante || null;
  const filaHab = hab ? `<tr style="${soportesState.selExpId === "hab" ? "background:#eef2ff;" : ""}">
      <td><input type="radio" name="sopExp" class="sop-exp" value="hab" ${soportesState.selExpId === "hab" ? "checked" : ""}></td>
      <td><span class="badge badge-neutral">Título</span></td>
      <td><strong>${escapeHtml(hab.titulo || "")}</strong><div style="font-size:0.72rem; color:var(--text-muted);">${escapeHtml(hab.institucion || "")}</div></td>
      <td style="font-size:0.74rem;">Grado: ${escapeHtml(hab.fecha_grado || "")}</td>
      <td style="font-size:0.74rem;">Habilitante</td>
      <td style="font-size:0.74rem;">—</td>
    </tr>` : "";

  const filas = exps.map((x) => {
    const tipo = x.categoria === "tecnica" ? "Técnica" : x.categoria === "instructor_sena" ? "SENA" : "Docente";
    const ajustada = Boolean(x.ajuste_soporte);
    return `<tr style="${x.id === soportesState.selExpId ? "background:#eef2ff;" : ""}">
      <td><input type="radio" name="sopExp" class="sop-exp" value="${escapeHtml(x.id || "")}" ${x.id === soportesState.selExpId ? "checked" : ""}></td>
      <td><span class="badge badge-neutral">${tipo}</span></td>
      <td><strong>${escapeHtml(x.titulo || "")}</strong><div style="font-size:0.72rem; color:var(--text-muted);">${escapeHtml(x.institucion || "")}</div></td>
      <td style="font-size:0.74rem;">${escapeHtml(x.fecha_inicio || "")} → ${escapeHtml(x.fecha_fin || "")}</td>
      <td style="font-size:0.74rem;">${x.isPertinent ? "Pertinente" : "Excluida"}${ajustada ? ` <span style="color:#b45309;">· ajustada</span>` : ""}</td>
      <td style="font-size:0.74rem;"><strong>${sopNum_(x.mesesValidos).toFixed(2)} m</strong></td>
    </tr>`;
  }).join("");

  const totales = `
    <table style="width:100%; font-size:0.8rem;">
      <thead><tr><th></th><th>Guardado</th><th>Con ajustes</th></tr></thead>
      <tbody>
        <tr><td>Veredicto</td><td><strong>${escapeHtml(orig.status || "")}</strong></td><td><strong style="color:${snap.status === "CUMPLE" ? "#15803d" : "#b91c1c"};">${escapeHtml(snap.status || "")}</strong></td></tr>
        <tr><td>Técnica</td><td>${sopNum_(orig.meses && orig.meses.tecnico_neto).toFixed(2)} m</td><td>${sopNum_(snap.meses && snap.meses.tecnico_neto).toFixed(2)} m</td></tr>
        <tr><td>Docencia + SENA</td><td>${sopNum_(orig.meses && orig.meses.docente_computado_neto).toFixed(2)} m</td><td>${sopNum_(snap.meses && snap.meses.docente_computado_neto).toFixed(2)} m</td></tr>
      </tbody>
    </table>
    <div style="font-size:0.74rem; color:var(--text-muted); margin-top:6px;">${escapeHtml(snap.motivo || "")}</div>
    <div style="font-size:0.7rem; color:var(--text-muted); margin-top:6px;">Los solapes se conservan como quedaron en la evaluación guardada. Versión actual: v${escapeHtml(String(orig.version_revision || ""))}.</div>
    ${bloqueVeredictoSoportesHtml_(snap, orig)}`;

  const esHab = soportesState.selExpId === "hab" && !!hab;
  const pdfActivo = soportesState.files[soportesState.activeIdx];
  const formulario = isReadOnlyRole() ? "" : esHab ? `
    <div style="font-size:0.76rem; color:var(--text-muted); margin-bottom:8px;">Título habilitante guardado. Los campos se llenan con el PDF abierto o a mano.</div>
    <div style="display:grid; grid-template-columns:1.2fr 1fr 1fr; gap:10px;">
      <label style="font-size:0.76rem;">Título o cargo<input type="text" id="sopFormTitulo" value="${escapeHtml(hab.titulo || "")}" style="width:100%;"></label>
      <label style="font-size:0.76rem;">Institución<input type="text" id="sopFormInst" value="${escapeHtml(hab.institucion || "")}" style="width:100%;"></label>
      <label style="font-size:0.76rem;">Fecha de grado<input type="date" id="sopFormGrado" value="${escapeHtml(hab.fecha_grado || "")}" style="width:100%;"></label>
    </div>
    <label style="font-size:0.76rem; display:block; margin-top:8px;">Justificación (obligatoria: describa el documento y dónde está en la APE)
      <textarea id="sopJust" rows="2" style="width:100%;"></textarea>
    </label>
    <div style="display:flex; gap:6px; align-items:center; margin-top:8px; flex-wrap:wrap;">
      <button type="button" class="btn btn-xs btn-primary" id="btnSopAplicarTitulo">Aplicar ajuste</button>
      <span id="sopEstado" style="font-size:0.76rem; color:var(--text-muted);"></span>
    </div>` : selExp ? `
    <div style="font-size:0.76rem; color:var(--text-muted); margin-bottom:8px;">
      Excel: ${escapeHtml(origExp ? origExp.fecha_inicio || "" : "")} → ${escapeHtml(origExp ? origExp.fecha_fin || "" : "")} · guardado: ${sopNum_(origExp && origExp.mesesValidos).toFixed(2)} m · ${origExp && origExp.isPertinent ? "pertinente" : "excluida"}
    </div>
    <div style="display:grid; grid-template-columns:1.2fr 1fr; gap:10px;">
      <label style="font-size:0.76rem;">Tipo de experiencia y cargo<input type="text" id="sopFormTitulo" value="${escapeHtml(selExp.titulo || "")}" style="width:100%;"></label>
      <label style="font-size:0.76rem;">Institución<input type="text" id="sopFormInst" value="${escapeHtml(selExp.institucion || "")}" style="width:100%;"></label>
    </div>
    <div style="display:grid; grid-template-columns:150px 150px 150px 1fr; gap:10px; align-items:start; margin-top:8px;">
      <label style="font-size:0.76rem;">Inicio (certificado)<input type="date" id="sopFechaIni" style="width:100%;"></label>
      <label style="font-size:0.76rem;">Fin (certificado)<input type="date" id="sopFechaFin" style="width:100%;"></label>
      <label style="font-size:0.76rem;">Meses<input type="number" id="sopMeses" min="0" step="0.01" placeholder="Desde las fechas" value="${selExp.ajuste_soporte && selExp.ajuste_soporte.meses_manuales !== null && selExp.ajuste_soporte.meses_manuales !== undefined ? selExp.ajuste_soporte.meses_manuales : ""}" style="width:100%;"></label>
      <label style="font-size:0.76rem;">Criterio<select id="sopCriterio" style="width:100%;"><option value="pertinente" ${selExp.isPertinent ? "selected" : ""}>Pertinente</option><option value="no_pertinente" ${!selExp.isPertinent ? "selected" : ""}>No pertinente</option></select></label>
    </div>
    <label style="font-size:0.76rem; display:block; margin-top:8px;">Justificación (obligatoria)
      <textarea id="sopJust" rows="2" style="width:100%;">${escapeHtml(selExp.ajuste_soporte ? selExp.ajuste_soporte.justificacion || "" : "")}</textarea>
    </label>
    <label style="font-size:0.76rem; display:flex; gap:6px; align-items:center; margin-top:6px;">
      <input type="checkbox" id="sopUsarPdf" ${pdfActivo ? "checked" : ""} ${pdfActivo ? "" : "disabled"}>
      Asociar el PDF abierto (página ${soportesState.pageNum}) ${pdfActivo ? "" : "— abra un PDF para usarlo"}
    </label>
    <div style="display:flex; gap:6px; align-items:center; margin-top:8px; flex-wrap:wrap;">
      <button type="button" class="btn btn-xs btn-primary" id="btnSopAplicar">Aplicar ajuste</button>
      ${selExp.ajuste_soporte ? `<button type="button" class="btn btn-xs" id="btnSopRevertir">Revertir a lo guardado</button>` : ""}
      <span id="sopEstado" style="font-size:0.76rem; color:var(--text-muted);"></span>
    </div>` : `<div style="font-size:0.8rem; color:var(--text-muted);">Seleccione una evidencia de la tabla con el botón circular.</div>`;

  const pdfs = listaSoportesHtml_();

  cuerpo.innerHTML = barra + `
    <div style="display:grid; grid-template-columns: 260px 1fr; gap:12px; align-items:start;">
      <div class="card">
        <strong style="font-size:0.85rem;">1. PDF en memoria</strong>
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px;">
          <button type="button" class="btn btn-xs btn-primary" id="btnSopCarpeta" ${isReadOnlyRole() ? "disabled" : ""}>Elegir carpeta</button>
          <button type="button" class="btn btn-xs" id="btnSopArchivos" ${isReadOnlyRole() ? "disabled" : ""}>Elegir archivos</button>
          <button type="button" class="btn btn-xs" id="btnSopLimpiar" ${isReadOnlyRole() || !soportesState.files.length ? "disabled" : ""}>Limpiar soportes</button>
          <input type="file" id="inputSopArchivos" accept="application/pdf" multiple style="display:none;">
        </div>
        <div id="sopDrop" style="margin-top:8px; border:1px dashed #94a3b8; border-radius:8px; padding:10px; font-size:0.76rem; text-align:center; color:var(--text-muted);">Arrastre aquí los PDF</div>
        <ul style="list-style:none; padding:0; margin:8px 0 0; font-size:0.78rem;">${pdfs}</ul>
      </div>
      <div>
        <div class="card" style="margin-bottom:12px;">
          <strong style="font-size:0.85rem;">${escapeHtml(snap.aspirante || "")}</strong>
          <span style="font-size:0.76rem; color:var(--text-muted);"> · ${escapeHtml(snap.id_inscripcion || "")} · ${escapeHtml(snap.codigo_nec || "")}</span>
          <div style="font-size:0.76rem; margin-top:8px; max-height:30vh; overflow:auto; white-space:pre-wrap;"><strong>Perfil / Contexto:</strong> ${escapeHtml(snap.perfil_requerido || "No registrado en el snapshot.")}</div>
          <div style="margin-top:8px;">${totales}</div>
          ${cambio ? `<div style="font-size:0.74rem; color:#b45309; margin-top:6px;">Hay cambios sin validar: el veredicto mostrado ya incluye los ajustes.</div>` : ""}
        </div>
        <div class="card" style="margin-bottom:12px;">
          <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-bottom:8px;">
            <button type="button" class="btn btn-xs" id="btnSopPrev" ${soportesState.pdfDoc ? "" : "disabled"}>◀</button>
            <button type="button" class="btn btn-xs" id="btnSopNext" ${soportesState.pdfDoc ? "" : "disabled"}>▶</button>
            <span id="sopPagInfo" style="font-size:0.76rem;"></span>
            <button type="button" class="btn btn-xs" id="btnSopZoomOut" ${soportesState.pdfDoc ? "" : "disabled"}>−</button>
            <button type="button" class="btn btn-xs" id="btnSopZoomIn" ${soportesState.pdfDoc ? "" : "disabled"}>+</button>
          </div>
          <div style="max-height:380px; overflow:auto; border:1px solid #e2e8f0; border-radius:8px; background:#f8fafc;">
            ${soportesState.pdfDoc ? `<canvas id="sopCanvas" style="display:block; margin:0 auto;"></canvas>` : `<div style="padding:30px; text-align:center; color:var(--text-muted); font-size:0.8rem;">Seleccione un PDF para previsualizarlo.</div>`}
          </div>
          ${bloqueAnalisisSoportesHtml_()}
        </div>
        <div class="card" style="margin-bottom:12px;">
          <strong style="font-size:0.85rem;">2. Evidencias a soportar</strong>
          <div style="overflow:auto; margin-top:8px;">
            <table style="width:100%;"><thead><tr><th></th><th>Tipo</th><th>Cargo / institución</th><th>Rango guardado</th><th>Criterio</th><th>Neto</th></tr></thead>
            <tbody>${filaHab}${filas || (hab ? "" : `<tr><td colspan="6" style="color:var(--text-muted);">Sin evidencias en esta evaluación.</td></tr>`)}</tbody></table>
          </div>
        </div>
        <div class="card" style="margin-bottom:12px;">
          <strong style="font-size:0.85rem;">3. Ajustar la experiencia seleccionada</strong>
          <div style="margin-top:8px;">${formulario}</div>
        </div>
        ${isReadOnlyRole() ? "" : `
        <div class="card" style="margin-bottom:12px;">
          <strong style="font-size:0.85rem;">+ Nuevo registro (no está en el Excel)</strong>
          <div style="font-size:0.72rem; color:var(--text-muted); margin:4px 0 8px;">Referencia: APE ${escapeHtml(snap.id_inscripcion || "")}. Se asocia al PDF abierto ${soportesState.files[soportesState.activeIdx] ? `(${escapeHtml(soportesState.files[soportesState.activeIdx].name)}, página ${soportesState.pageNum})` : "— abra el PDF primero"}. La justificación describe el documento.</div>
          <div style="display:grid; grid-template-columns:1.3fr 1.2fr 1fr; gap:10px;">
            <label style="font-size:0.76rem;">Tipo<select id="sopNuevoTipo" style="width:100%;">${Object.keys(SOP_NUEVO_TIPOS_).map((k) => `<option value="${k}">${escapeHtml(SOP_NUEVO_TIPOS_[k])}</option>`).join("")}</select></label>
            <label style="font-size:0.76rem;">Título o cargo<input type="text" id="sopNuevoTitulo" style="width:100%;"></label>
            <label style="font-size:0.76rem;">Institución<input type="text" id="sopNuevoInst" style="width:100%;"></label>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin-top:8px;">
            <label style="font-size:0.76rem;">Fecha de grado (solo títulos)<input type="date" id="sopNuevoGrado" style="width:100%;"></label>
            <label style="font-size:0.76rem;">Inicio (solo experiencias)<input type="date" id="sopNuevoIni" style="width:100%;"></label>
            <label style="font-size:0.76rem;">Fin (solo experiencias)<input type="date" id="sopNuevoFin" style="width:100%;"></label>
          </div>
          <div id="sopBloqueFunciones" style="display:grid; grid-template-columns:1fr 1.4fr; gap:10px; margin-top:8px;">
            <label style="font-size:0.76rem;">Función general (cargo o proceso, solo experiencias)<input type="text" id="sopNuevoGeneral" placeholder="Ej.: gerente de Marketing / apoyo al proceso X" style="width:100%;"></label>
            <label style="font-size:0.76rem;">Funciones particulares (una por línea)<textarea id="sopNuevoParticulares" rows="2" placeholder="Ej.: diseñar campañas digitales" style="width:100%;"></textarea></label>
          </div>
          <div id="sopAlertaFunciones" style="font-size:0.76rem; margin-top:4px;"></div>
          <label style="font-size:0.76rem; display:block; margin-top:8px;">Justificación (obligatoria: describa el documento y dónde está en la APE)
            <textarea id="sopNuevoJust" rows="2" style="width:100%;"></textarea>
          </label>
          <div style="display:flex; gap:6px; align-items:center; margin-top:8px;">
            <button type="button" class="btn btn-xs btn-primary" id="btnSopNuevo">Agregar registro</button>
            <span style="font-size:0.72rem; color:var(--text-muted);">Los solapes se calculan igual que en el Excel. Un título habilitante valida la formación mínima del NBC.</span>
          </div>
        </div>`}
        <div class="card">
          <strong style="font-size:0.85rem;">4. Validar</strong>
          <div style="font-size:0.76rem; color:var(--text-muted); margin-top:6px;">Ajustes pendientes: ${pendientes}. Validar crea la versión ${escapeHtml(String(sopNum_(orig.version_revision) + 1))} con evaluación y soportes.</div>
          <div style="display:flex; gap:8px; align-items:center; margin-top:10px; flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-success" id="btnSopValidar" ${isReadOnlyRole() ? "disabled" : ""}>Validar y crear nueva versión</button>
            <span id="sopEstadoGlobal" style="font-size:0.78rem; color:var(--text-muted);"></span>
          </div>
        </div>
      </div>
    </div>`;
  bindSoportes_();
  if (soportesState.pdfDoc) pintarPaginaSoportes_();
}

function bindSoportes_() {
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener("click", fn); };
  if ($("sopNec")) $("sopNec").addEventListener("change", (e) => {
    soportesState.nec = e.target.value; soportesState.key = ""; soportesState.snap = null;
    soportesState.linksNec = null; // cada cambio de NEC vuelve a leer la pestaña soportes
    renderSoportes();
  });
  if ($("sopPersona")) $("sopPersona").addEventListener("change", (e) => { if (e.target.value) cargarPersonaSoportes_(e.target.value, null); });
  on("btnSopVolverActa", () => switchAppView("cierre"));
  on("btnSopCarpetaNec", () => { const l = sopLinkCarpetaNec_(soportesState.nec); if (l) window.open(l, "_blank", "noopener"); });
  on("btnSopCarpeta", elegirCarpetaSoportes_);
  on("btnSopLimpiar", limpiarSoportesPdf_);
  document.querySelectorAll(".btn-sop-quitar").forEach((b) => b.addEventListener("click", () => quitarPdfSoportes_(Number(b.dataset.idx))));
  on("btnSopArchivos", () => $("inputSopArchivos").click());
  if ($("inputSopArchivos")) $("inputSopArchivos").addEventListener("change", (e) => agregarArchivosSoportes_(Array.from(e.target.files || [])));
  const drop = $("sopDrop");
  if (drop && !isReadOnlyRole()) {
    drop.addEventListener("dragover", (e) => e.preventDefault());
    drop.addEventListener("drop", (e) => { e.preventDefault(); agregarArchivosSoportes_(Array.from(e.dataTransfer.files || [])); });
  }
  document.querySelectorAll(".btn-sop-abrir").forEach((b) => b.addEventListener("click", () => abrirPdfSoportes_(Number(b.dataset.idx))));
  on("btnSopPrev", () => cambiarPaginaSoportes_(-1));
  on("btnSopNext", () => cambiarPaginaSoportes_(1));
  on("btnSopZoomIn", () => cambiarZoomSoportes_(0.2));
  on("btnSopZoomOut", () => cambiarZoomSoportes_(-0.2));
  document.querySelectorAll(".sop-exp").forEach((r) => r.addEventListener("change", () => { soportesState.selExpId = r.value; renderSoportes(); }));
  const ini = $("sopFechaIni"), fin = $("sopFechaFin"), mes = $("sopMeses");
  if (ini && fin && mes) {
    const act = () => { const m = mesesFechasSoportes_(ini.value, fin.value); if (m !== null) mes.value = m.toFixed(2); };
    ini.addEventListener("change", act); fin.addEventListener("change", act);
  }
  on("btnSopAplicar", guardarAjusteSoportes_);
  on("btnSopRevertir", () => { revertirAjusteExperiencia_(soportesState.selExpId); renderSoportes(); sopSetEstado_("Revertido a lo guardado. Valide para registrar la versión."); });
  on("btnSopValidar", validarSoportesPersona_);
  on("btnSopNuevo", agregarRegistroNuevoSoportes_);
  on("btnSopOpenai", analizarConOpenAISoportes_);
  on("btnVaAplicar", aplicarVeredictoAjusteSoportes_);
  on("btnSopAplicarTitulo", guardarAjusteTituloSoportes_);
  ["sopNuevoGeneral", "sopNuevoParticulares", "sopNuevoTipo"].forEach((id) => { const el = $(id); if (el) el.addEventListener(id === "sopNuevoTipo" ? "change" : "input", sopActualizarAlertaFunciones_); });
  sopActualizarAlertaFunciones_();
  document.querySelectorAll(".btn-sop-usar").forEach((b) => b.addEventListener("click", () => usarPropuestaSoportes_(b.dataset.ref)));
  if (soportesState.preFill && $("sopFechaIni")) {
    const pf = soportesState.preFill;
    $("sopFechaIni").value = pf.ini || "";
    $("sopFechaFin").value = pf.fin || "";
    if (pf.ini && pf.fin) { const m = mesesFechasSoportes_(pf.ini, pf.fin); if (m !== null && $("sopMeses")) $("sopMeses").value = m.toFixed(2); }
    if ($("sopJust") && !$("sopJust").value.trim()) $("sopJust").value = pf.just;
    soportesState.preFill = null;
  }
}

(function hookSoportesView() {
  const btn = document.querySelector('[data-view="soportes"]');
  if (btn) btn.addEventListener("click", () => setTimeout(renderSoportes, 0));
})();

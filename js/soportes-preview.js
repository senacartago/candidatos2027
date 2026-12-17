// =========================================================================
// PREVIEW DE SOPORTES (laboratorio académico)
// 1) Barrido local con JavaScript: texto de cada página del PDF -> JSON mínimo.
// 2) Auditoría con DeepSeek: envía SOLO JSON (páginas y experiencias de referencia).
//    Nunca se envía el PDF, el texto completo, el nombre ni la identificación.
// 3) El humano confirma con "Usar": la propuesta solo llena el formulario de ajuste.
// Asociación 1 a 1 por archivo y página.
// =========================================================================
const PREVIEW_MESES_ = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const PREVIEW_LEG_LABEL_ = { legible: "Legible", parcialmente_legible: "Parcialmente legible", ilegible: "Ilegible" };
const PREVIEW_LEG_COLOR_ = { legible: "#15803d", parcialmente_legible: "#b45309", ilegible: "#b91c1c" };
const PREVIEW_TIPO_LABEL_ = { laboral: "Laboral", practica_contrato_aprendizaje: "Práctica / contrato de aprendizaje", docencia: "Docencia", instructor_sena: "Instructor SENA", otro: "Otro / no es experiencia" };

function normTextoPreview_(s) {
  return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function isoFechaPreview_(y, m, d) {
  if (!(y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

// Fechas en formatos numéricos y en texto ("12 de marzo de 2013"). Trabaja sobre texto normalizado.
function extraerFechasTextoPreview_(texto) {
  const t = normTextoPreview_(texto);
  const out = [];
  let m;
  const reNum = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})\b/g;
  while ((m = reNum.exec(t))) out.push({ pos: m.index, iso: isoFechaPreview_(+m[3], +m[2], +m[1]) });
  const reIso = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
  while ((m = reIso.exec(t))) out.push({ pos: m.index, iso: isoFechaPreview_(+m[1], +m[2], +m[3]) });
  const reLargo = new RegExp(`\\b(\\d{1,2})\\s+de\\s+(${PREVIEW_MESES_.join("|")})\\s+(?:de|del)\\s+(\\d{4})\\b`, "g");
  while ((m = reLargo.exec(t))) out.push({ pos: m.index, iso: isoFechaPreview_(+m[3], PREVIEW_MESES_.indexOf(m[2]) + 1, +m[1]) });
  return out.filter((f) => f.iso).sort((a, b) => a.pos - b.pos);
}

// Solo asigna periodo si el texto dice "desde/del/periodo ... hasta/al ...". Si no, no adivina.
function elegirPeriodoPreview_(texto) {
  const t = normTextoPreview_(texto);
  const vacio = { fecha_inicio: "", fecha_fin: "" };
  const fechas = extraerFechasTextoPreview_(t);
  if (!fechas.length) return vacio;
  const mIni = /\b(desde|del|periodo)\b/.exec(t);
  if (!mIni) return vacio;
  const reFin = /\b(hasta|al)\b/g; reFin.lastIndex = mIni.index + mIni[0].length;
  const mFin = reFin.exec(t);
  if (!mFin) return vacio;
  const ini = fechas.find((f) => f.pos > mIni.index && f.pos < mFin.index);
  const fin = fechas.find((f) => f.pos > mFin.index && f.pos < mFin.index + 80);
  return ini && fin ? { fecha_inicio: ini.iso, fecha_fin: fin.iso } : vacio;
}

function clasificarTipoCertificadoPreview_(texto) {
  const t = normTextoPreview_(texto);
  const experiencia = /laboral|docente|docencia|instructor|practica|contrato|trabajo|labor/.test(t);
  if (!experiencia && /accion de formacion|curso|diplomado|aprobo/.test(t)) return "otro";
  if (/instructor/.test(t) && /sena/.test(t)) return "instructor_sena";
  if (/contrato de aprendizaje|etapa practica|practica empresarial|practica/.test(t)) return "practica_contrato_aprendizaje";
  if (/docente|docencia|catedra|profesor/.test(t)) return "docencia";
  if (/laboral|constancia|trabajo|labor/.test(t)) return "laboral";
  return "otro";
}

// Heurística: busca SENA/universidad/instituto o una razón social (S.A., S.A.S., Ltda.).
function extraerEntidadPreview_(texto) {
  const t = String(texto || "");
  const m1 = t.match(/\b(Servicio Nacional de Aprendizaje SENA|SENA|Universidad [A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ ]{2,40}|Instituto [A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ ]{2,40}|Colegio [A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ ]{2,40})/);
  if (m1) return m1[1].trim();
  const m2 = t.match(/([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ&.\-]*(?:\s+[A-ZÁÉÍÓÚÑ&][\wÁÉÍÓÚÑáéíóúñ&.\-]*){0,5})\s+(?:S\.?\s?A\.?\s?S?\.?|LTDA\.?|Ltda\.?)(?=\s|$)/);
  return m2 ? m2[0].trim() : "";
}

function legibilidadPagina_(largoTexto, entidad, fechaIni, fechaFin) {
  if (!largoTexto) return "ilegible";
  if (entidad && fechaIni && fechaFin) return "legible";
  if (largoTexto >= 40) return "parcialmente_legible";
  return "ilegible";
}

function resumenOficioPreview_(texto, terminos) {
  const t = normTextoPreview_(texto);
  const hallados = terminos.filter((x) => t.includes(x));
  return hallados.length ? `Menciona el oficio: ${hallados.join(", ")}` : "No menciona términos del oficio";
}

// Términos del oficio tomados de la etiqueta del NEC (sin palabras genéricas).
function terminosOficioPreview_(etiquetaNec) {
  const vacias = ["instructor", "para", "entre", "sobre", "nec"];
  return normTextoPreview_(etiquetaNec).split(/[^a-z]+/).filter((w) => w.length >= 5 && !vacias.includes(w))
    .filter((w, i, a) => a.indexOf(w) === i);
}

function filaBarridoPreview_(archivo, pagina, texto, terminos) {
  const periodo = elegirPeriodoPreview_(texto);
  const entidad = extraerEntidadPreview_(texto);
  const legibilidad = legibilidadPagina_(texto.length, entidad, periodo.fecha_inicio, periodo.fecha_fin);
  const ilegible = legibilidad === "ilegible";
  return {
    archivo, pagina,
    tipo_certificado: ilegible ? "otro" : clasificarTipoCertificadoPreview_(texto),
    entidad,
    fecha_inicio: periodo.fecha_inicio,
    fecha_fin: periodo.fecha_fin,
    legibilidad,
    resumen: ilegible ? "Sin capa de texto: no se puede leer" : resumenOficioPreview_(texto, terminos)
  };
}

// Lee el PDF en memoria con pdf.js. Devuelve una fila por página.
async function barridoPdfPreview_(item, terminos) {
  const lib = await cargarPdfJsSoportes_();
  const doc = await lib.getDocument({ data: await item.file.arrayBuffer() }).promise;
  const filas = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const texto = tc.items.map((i) => i.str).join(" ").replace(/\s+/g, " ").trim();
    filas.push(filaBarridoPreview_(item.name, p, texto, terminos));
  }
  return filas;
}

function terminosOficioActualPreview_() {
  const opt = $("sopNec") && $("sopNec").selectedOptions && $("sopNec").selectedOptions[0];
  return terminosOficioPreview_(opt ? opt.textContent : soportesState.nec);
}

async function barridoPendientePreview_() {
  if (soportesState.barridoEnCurso) return;
  soportesState.barridoEnCurso = true;
  try {
    const terminos = terminosOficioActualPreview_();
    for (const item of soportesState.files) {
      if (item.barrido) continue;
      try { item.barrido = await barridoPdfPreview_(item, terminos); }
      catch (err) { item.barrido = []; item.error = err.message; }
      renderSoportes();
    }
  } finally {
    soportesState.barridoEnCurso = false;
    renderSoportes(); // repinta al terminar, para habilitar el botón de DeepSeek
  }
}

function todasFilasBarridoPreview_() {
  return soportesState.files.flatMap((f) => f.barrido || []);
}

function nombreExperienciaPreview_(expId) {
  const exp = soportesState.snapOriginal && (soportesState.snapOriginal.experiencias || []).find((x) => x.id === expId);
  return exp ? `${exp.titulo || "Experiencia"} (${exp.institucion || ""})` : String(expId);
}

// Valida la respuesta de DeepSeek: 1 a 1 por experiencia, solo refs y códigos conocidos.
function validarPropuestasPreview_(propuestas, refsValidas, expIds) {
  const usados = new Set();
  const out = {};
  (Array.isArray(propuestas) ? propuestas : []).forEach((p) => {
    const ref = String(p && p.ref || "");
    if (!refsValidas.has(ref) || out[ref]) return;
    const exp = p.experiencia_id == null || p.experiencia_id === "" ? null : String(p.experiencia_id);
    if (exp === null) { out[ref] = { experiencia_id: null, motivo: String(p.motivo || "Sin experiencia que corresponda").slice(0, 300), estado: "sin_asociacion" }; return; }
    if (!expIds.has(exp)) { out[ref] = { experiencia_id: null, motivo: "Descartada: código de experiencia no válido", estado: "descartada" }; return; }
    if (usados.has(exp)) { out[ref] = { experiencia_id: null, motivo: "Descartada: esa experiencia ya tiene otra página asociada", estado: "descartada" }; return; }
    usados.add(exp);
    out[ref] = { experiencia_id: exp, motivo: String(p.motivo || "").slice(0, 300), estado: "sugerida" };
  });
  return out;
}

function extraerJsonPreview_(texto) {
  const s = String(texto || "");
  const ini = s.indexOf("{"), fin = s.lastIndexOf("}");
  if (ini < 0 || fin < ini) throw new Error("La respuesta de DeepSeek no contiene JSON.");
  return JSON.parse(s.slice(ini, fin + 1));
}

async function auditarSoportesDeepSeek_() {
  const filas = todasFilasBarridoPreview_().filter((f) => f.legibilidad !== "ilegible");
  if (!filas.length) { sopSetEstado_("No hay páginas legibles para auditar."); return; }
  if (!soportesState.snapOriginal) { sopSetEstado_("Primero seleccione un instructor."); return; }
  const apiKey = ($("apiKey") && $("apiKey").value || "").trim();
  const workerUrl = typeof getDeepSeekWorkerUrl === "function" ? getDeepSeekWorkerUrl() : "";
  if (!apiKey && !workerUrl) { alert("Configure la API key de DeepSeek o la URL del Worker."); return; }

  const experiencias = (soportesState.snapOriginal.experiencias || []).map((x) => ({
    codigo: x.id, cargo: x.titulo || "", entidad: x.institucion || "",
    fecha_inicio: x.fecha_inicio || "", fecha_fin: x.fecha_fin || "",
    meses: sopNum_(x.mesesValidos), categoria: x.categoria || ""
  }));
  const paginas = filas.map((f) => ({
    ref: `${f.archivo}#${f.pagina}`, archivo: f.archivo, pagina: f.pagina, tipo_certificado: f.tipo_certificado,
    entidad: f.entidad, fecha_inicio: f.fecha_inicio, fecha_fin: f.fecha_fin, legibilidad: f.legibilidad, resumen: f.resumen
  }));
  const system = `Asocias páginas de certificados laborales con experiencias de referencia.
Reglas:
- Relación 1 a 1: cada experiencia_id se usa como máximo en una página, y cada página como máximo en una experiencia.
- Compara fechas, entidad, tipo y resumen con las experiencias. Si ninguna corresponde, experiencia_id = null.
- Usa solo los datos recibidos. No inventes fechas ni entidades.
Responde SOLO JSON con esta forma:
{"propuestas":[{"ref":"archivo#pagina","experiencia_id":"codigo" o null,"motivo":"frase corta"}]}`;
  const payload = { experiencias, paginas };

  const useWorker = Boolean(workerUrl);
  const endpoint = useWorker ? workerUrl : "https://api.deepseek.com/chat/completions";
  const headers = { "Content-Type": "application/json" };
  if (useWorker) { headers["x-banin-client"] = "suite-banin-v64"; if (apiKey) headers["x-deepseek-key"] = apiKey; }
  else headers["Authorization"] = `Bearer ${apiKey}`;

  sopSetEstado_(`Enviando ${paginas.length} página(s) a DeepSeek (solo JSON)...`);
  try {
    const res = await fetch(endpoint, { method: "POST", headers, body: JSON.stringify({
      model: "deepseek-chat", temperature: 0.1, response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: JSON.stringify(payload) }]
    }) });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || data?.error || `HTTP ${res.status}`);
    const parsed = extraerJsonPreview_(data?.choices?.[0]?.message?.content || "");
    const refs = new Set(paginas.map((p) => p.ref));
    const expIds = new Set(experiencias.map((e) => String(e.codigo)));
    const resultado = validarPropuestasPreview_(parsed.propuestas, refs, expIds);
    paginas.forEach((p) => { if (!resultado[p.ref]) resultado[p.ref] = { experiencia_id: null, motivo: "DeepSeek no devolvió propuesta", estado: "sin_asociacion" }; });
    soportesState.propuestas = { ...soportesState.propuestas, ...resultado };
    sopSetEstado_("Propuestas listas. Revise cada una con \"Usar\" antes de validar.", "#15803d");
    renderSoportes();
  } catch (err) {
    sopSetEstado_(`DeepSeek no respondió: ${err.message}`, "#b91c1c");
  }
}

// Confirmación humana: abre el PDF en la página propuesta y llena el formulario. No guarda nada.
async function usarPropuestaSoportes_(ref) {
  const [archivo, pag] = ref.split("#");
  const pagina = Number(pag);
  const idx = soportesState.files.findIndex((f) => f.name === archivo);
  const fila = todasFilasBarridoPreview_().find((f) => f.archivo === archivo && f.pagina === pagina);
  const prop = soportesState.propuestas[ref];
  if (idx < 0 || !fila || !prop || !prop.experiencia_id) return;
  await abrirPdfSoportes_(idx);
  soportesState.pageNum = Math.min(pagina, soportesState.pdfDoc ? soportesState.pdfDoc.numPages : pagina);
  soportesState.selExpId = prop.experiencia_id;
  soportesState.preFill = {
    ini: fila.fecha_inicio, fin: fila.fecha_fin,
    just: `Certificado ${archivo}, página ${pagina}. ${fila.resumen}. Propuesta: ${prop.motivo || "sin motivo"}`
  };
  prop.estado = "en_revision";
  renderSoportes();
}

function listaSoportesHtml_() {
  if (!soportesState.files.length) return `<li style="color:var(--text-muted);">Sin PDF cargados (puede ajustar sin PDF).</li>`;
  return soportesState.files.map((f, i) => {
    let detalle = "";
    if (f.error) detalle = `<div style="color:#b91c1c;">Error al leer: ${escapeHtml(f.error)}</div>`;
    else if (!f.barrido) detalle = `<div style="color:var(--text-muted);">Leyendo con JavaScript...</div>`;
    else detalle = f.barrido.map((fila) => {
      const ref = `${f.name}#${fila.pagina}`;
      const p = soportesState.propuestas[ref];
      let estado = "";
      if (p && p.estado === "sugerida") estado = `→ propuesta: ${escapeHtml(nombreExperienciaPreview_(p.experiencia_id))}`;
      else if (p && p.estado === "en_revision") estado = "→ en revisión";
      else if (p) estado = `→ descarte: ${escapeHtml(p.motivo || "sin asociación")}`;
      const usar = p && p.estado === "sugerida" ? ` <button type="button" class="btn btn-xs btn-sop-usar" data-ref="${escapeHtml(ref)}">Usar</button>` : "";
      return `<div style="margin-top:4px; padding:4px 6px; border-left:3px solid ${PREVIEW_LEG_COLOR_[fila.legibilidad]};">
        <div>p.${fila.pagina} · ${escapeHtml(PREVIEW_TIPO_LABEL_[fila.tipo_certificado] || "")} · ${PREVIEW_LEG_LABEL_[fila.legibilidad]}</div>
        <div style="color:var(--text-muted);">${escapeHtml(fila.entidad || "entidad no detectada")} · ${fila.fecha_inicio || "?"} → ${fila.fecha_fin || "?"}</div>
        <div>${escapeHtml(fila.resumen)} ${estado}${usar}</div></div>`;
    }).join("");
    return `<li style="margin-bottom:8px;">
      <button type="button" class="btn btn-xs btn-sop-abrir" data-idx="${i}" style="${i === soportesState.activeIdx ? "font-weight:700;" : ""}">${escapeHtml(f.name)}</button>
      ${detalle}</li>`;
  }).join("");
}

function botonDeepSeekSoportesHtml_() {
  const filas = todasFilasBarridoPreview_();
  const legibles = filas.filter((f) => f.legibilidad !== "ilegible").length;
  const leyendo = soportesState.barridoEnCurso || soportesState.files.some((f) => !f.barrido && !f.error);
  const dis = !legibles || leyendo || isReadOnlyRole() ? "disabled" : "";
  let motivo;
  if (leyendo) motivo = "Leyendo PDF con JavaScript...";
  else if (!filas.length) motivo = "Cargue PDF para habilitar la auditoría.";
  else if (!legibles) motivo = `Ninguna de las ${filas.length} página(s) tiene texto legible (probablemente escaneadas). No hay nada que enviar a DeepSeek.`;
  else motivo = `${legibles} de ${filas.length} página(s) con texto legible.`;
  return `<button type="button" class="btn btn-xs btn-primary" id="btnSopDeepseek" ${dis} style="margin-top:8px;">Auditar con DeepSeek</button>
    <div style="font-size:0.66rem; color:var(--text-muted); margin-top:4px;">${escapeHtml(motivo)}</div>
    <div style="font-size:0.66rem; color:var(--text-muted);">Envía solo JSON de cada página y las experiencias de referencia. No envía PDF ni texto completo.</div>`;
}

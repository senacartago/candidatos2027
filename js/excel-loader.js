// =========================================================================
// EXTRACCIÓN DE EXCEL BANIN
// =========================================================================
function extractPerfilInstructor(rows) {
  const maxSearchRows = Math.min(rows.length, 20);
  for (let r = 0; r < maxSearchRows; r++) {
    const row = rows[r] || [];
    for (let c = 0; c < Math.min(row.length, 6); c++) {
      const cellVal = String(row[c] || "").trim();
      const norm = normalizeText(cellVal);
      if (norm.includes("perfil instructor") || norm.includes("perfil del instructor") || norm === "perfil" || norm.startsWith("perfil:")) {
        for (let nextC = c + 1; nextC < row.length; nextC++) {
          const val = String(row[nextC] || "").trim();
          if (val) return val;
        }
        if (rows[r + 1] && String(rows[r + 1][c] || "").trim()) return String(rows[r + 1][c]).trim();
      }
      if ((norm.startsWith("perfil instructor") || norm.startsWith("perfil profesional")) && cellVal.length > 35) return cellVal;
    }
  }
  return rows[5] && rows[5][1] !== undefined ? String(rows[5][1]).trim() : "";
}

function excelValueToISODate(value) {
  const s = String(value === undefined || value === null ? "" : value).trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const serial = Math.floor(Number(s));
    if (serial > 20000 && serial < 90000) {
      return new Date(Date.UTC(1899, 11, 30) + serial * 86400000).toISOString().slice(0, 10);
    }
  }
  return s.slice(0, 10);
}

function extractExcelRecord(rows, fileName) {
  const getVal = (r, c) => (rows[r] && rows[r][c] !== undefined ? String(rows[r][c]).trim() : "");
  let idPostulacion = "", aspirante = "", necesidad = "", fechaFormalizacion = "";

  for (let r = 0; r < Math.min(rows.length, 12); r++) {
    const k = normalizeText(getVal(r, 0));
    const v = getVal(r, 1);
    if (k.includes("codigo") || k.includes("inscripcion") || /^asp-\d+/i.test(v)) idPostulacion = idPostulacion || v;
    else if (k.includes("aspirante") || k.includes("nombre")) aspirante = aspirante || v;
    else if (k.includes("necesidad") || /^nec-\d+/i.test(v)) necesidad = necesidad || v;
    else if (k.includes("formalizacion") || k.includes("corte")) fechaFormalizacion = fechaFormalizacion || excelValueToISODate(v);
  }

  if (!idPostulacion) idPostulacion = getVal(1, 1) || getVal(0, 1);
  if (!aspirante) aspirante = getVal(2, 1) || getVal(1, 1);
  if (!necesidad) necesidad = getVal(3, 1) || getVal(2, 1);
  if (!fechaFormalizacion) fechaFormalizacion = excelValueToISODate(getVal(6, 1));

  const perfilRequerido = extractPerfilInstructor(rows);
  const formacionFormal = [], experiencias = [];
  let expCounter = 1, eduCounter = 1, startRow = 10;

  for (let r = 0; r < Math.min(rows.length, 15); r++) {
    const h0 = normalizeText(getVal(r, 0));
    if (h0 === "seccion" || h0 === "tipo de antecedente") { startRow = r + 1; break; }
  }

  for (let i = startRow; i < rows.length; i++) {
    const seccion = getVal(i, 0);
    const mesesRep = parseFloat(getVal(i, 1)) || 0;
    const soporte = getVal(i, 3);
    const detalleRaw = getVal(i, 4);
    if (!seccion && !detalleRaw) continue;

    const kv = parseKeyValueBlock(detalleRaw);
    const sec = normalizeText(kv["seccion"] || seccion);

    if (sec === "educacion_formal") {
      const nivel = kv["detalle.nivel"] || "";
      const categoria = kv["detalle.categoria"] || "";
      const titulo = kv["detalle.titulo_obtenido"] || kv["detalle.programa"] || kv["titulo"] || "";
      const institucion = kv["institucion"] || "";
      const fechaGrado = kv["detalle.fecha_ultimo_grado"] || kv["fecha_fin"] || "";
      const graduado = kv["graduado"] === "true";

      if (categoria === "media_secundaria" || normalizeText(nivel).includes("secundaria") || normalizeText(nivel).includes("basica") || normalizeText(titulo).includes("bachiller")) continue;

      formacionFormal.push({
        id: `EDU-${eduCounter++}`, nivel, categoria, titulo, institucion, graduado, fecha_grado: fechaGrado, soporte,
        manualNbcOverride: null, aiNbcStatus: null, aiMatchedNBC: "", aiNbcReason: ""
      });
    } else if (sec === "experiencia_tecnica" || sec === "experiencia_docente" || sec === "experiencia_instructor_sena") {
      const categoria = kv["detalle.categoria"] || sec.replace("experiencia_", "");
      const titulo = kv["titulo"] || "";
      const ocupacion = kv["detalle.ocupacion_nombre"] || "";
      const funciones = kv["detalle.funciones"] || kv["funciones"] || kv["descripcion"] || "";
      const institucion = kv["institucion"] || "";
      const fechaInicio = kv["fecha_inicio"] || "";
      const fechaFin = kv["fecha_fin"] || "";
      const actual = kv["detalle.actual"] === "true";
      const fechaExpCert = kv["detalle.fecha_expedicion_certificacion"] || "";

      experiencias.push({
        id: `EXP-${expCounter++}`, seccion: sec, categoria, titulo, ocupacion, funciones, institucion,
        fecha_inicio: fechaInicio, fecha_fin: fechaFin, actual, fecha_exp_cert: fechaExpCert,
        meses_reportados: mesesRep, soporte, manualPertinente: null, aiPertinente: null, aiMotivo: ""
      });
    }
  }

  const cleanName = aspirante.includes(" - ") ? aspirante.split(" - ").slice(1).join(" - ").trim() : aspirante;
  const docId = aspirante.includes(" - ") ? aspirante.split(" - ")[0].trim() : "";

  return {
    uid: `${idPostulacion || fileName}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    fileName, id_postulacion: idPostulacion || fileName.replace(/\.xlsx?$/i, ""),
    aspirante: cleanName || fileName, documento: docId, necesidad, fecha_formalizacion: fechaFormalizacion,
    perfil_requerido: perfilRequerido, formacion_formal: formacionFormal, experiencias, overlapDecisions: {}
  };
}

function renderMasterNBCBadges() {
  const bar = $("nbcDetectedBar");
  if (!bar) return;
  const list = state.masterNBCInfo.requiredNBCs || [];
  if (!list.length) {
    bar.innerHTML = `<strong style="color:var(--educacion);">NBC habilitados detectados:</strong> <span style="color:var(--text-muted);">Sin lista explícita de NBC en el texto del perfil.</span>`;
    return;
  }
  const chips = list.map((nbc) => `<span class="badge badge-educacion">${escapeHtml(nbc)}</span>`).join(" ");
  bar.innerHTML = `<strong style="color:var(--educacion);">NBC habilitados (${list.length}):</strong> ${chips}`;
}

async function handleFilesBatch(fileList) {
  const files = Array.from(fileList || []).filter((f) => /\.xlsx?$/i.test(f.name));
  if (!files.length) return;

  for (const file of files) {
    const existingIdx = state.candidates.findIndex((c) => c.fileName === file.name);
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(new Uint8Array(buf), { type: "array" });
    const sheetName = wb.SheetNames.includes("Resumen") ? "Resumen" : wb.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: "" });
    const record = extractExcelRecord(rows, file.name);

    if (!state.masterPerfil && record.perfil_requerido && record.perfil_requerido.length >= 15) {
      state.masterPerfil = record.perfil_requerido;
      state.masterNecesidad = record.necesidad || "Necesidad detectada";
      state.masterNBCInfo = extractNBCsFromProfile(state.masterPerfil);
      $("perfilMaestroBox").textContent = state.masterPerfil;
      $("badgeNecesidadMaestro").textContent = state.masterNecesidad;
      renderMasterNBCBadges();
      state.requisitosLeidos = parseRequirementsFromProfile(state.masterPerfil);
    }

    if (existingIdx > -1) state.candidates[existingIdx] = record;
    else state.candidates.push(record);
  }

  state.candidates.forEach((c) => { c.eval = evaluateCandidate(c); });
  state.candidates.sort(compareCandidatesByMerit);
  if (!state.selectedUid && state.candidates.length > 0) {
    state.selectedUid = state.candidates[0].uid;
  }

  recalculateAndRenderAll();
}

async function handleCatalogFile(file) {
  if (!file) return;
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(new Uint8Array(buf), { type: "array" });
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "" });
  let loadedCount = 0;

  rows.forEach((row, idx) => {
    if (idx === 0 && normalizeText(row[0]).includes("programa")) return;
    const prog = normalizeText(row[0]);
    const nbc = normalizeText(row[1]).replace(/\by afines\b/g, "").trim();
    if (prog && nbc) { state.sniesCatalog.set(prog, nbc); loadedCount++; }
  });

  if ($("catalogStatusLine")) {
    $("catalogStatusLine").innerHTML = `Catálogo SNIES/NBC externo: <strong style="color:var(--success);">${loadedCount} programas indexados</strong> (${escapeHtml(file.name)}).`;
  }
  recalculateAndRenderAll();
}

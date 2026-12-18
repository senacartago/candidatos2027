// =========================================================================
// MÓDULO DE CIERRE v6.0: CONSOLIDADO POR NEC, POSICIÓN DE MÉRITO, ACTA INDIVIDUAL Y GANTT
// =========================================================================
const cierreState = {
  mode: "individual", // "individual" | "nec"
  selectedKey: "",
  selectedNecCode: "",
  currentRecord: null,
  currentSnapshot: null,
  snapshotCache: new Map(),
  loadingSnapshot: false
};

function normalizeNecCode(raw) {
  const s = String(raw || "").trim();
  const m = s.match(/NEC-\d{4}-\d+/i);
  return m ? m[0].toUpperCase() : s.toUpperCase();
}

function parseMetricsFromResumen(resumenStr) {
  const txt = String(resumenStr || "");
  const mPuesto = txt.match(/Puesto\s+m[eé]rito\s*#(\d+)/i);
  const mTec = txt.match(/Exp\.\s*T[eé]cnica\s+neta\s+HV:\s*([\d.]+)\s*m/i);
  const mDoc = txt.match(/Docencia\+SENA\s+neta\s+HV:\s*([\d.]+)\s*m/i);
  const mSena = txt.match(/\(SENA:\s*([\d.]+)\s*m\)/i);
  return {
    puestoLote: mPuesto ? Number(mPuesto[1]) : null,
    tecHv: mTec ? Number(mTec[1]) : 0,
    docSenaHv: mDoc ? Number(mDoc[1]) : 0,
    senaHv: mSena ? Number(mSena[1]) : 0
  };
}

function compareEvalRecordsByMerit(a, b) {
  const rankStatus = (st) => {
    const u = String(st || "").trim().toUpperCase();
    if (u === "CUMPLE") return 1;
    if (u === "VERIFICAR NBC") return 2;
    if (u === "NO CUMPLE") return 3;
    return 4;
  };
  const ra = rankStatus(a.veredicto_final);
  const rb = rankStatus(b.veredicto_final);
  if (ra !== rb) return ra - rb;

  const ma = parseMetricsFromResumen(a.raw?.resumen_ejecutivo);
  const mb = parseMetricsFromResumen(b.raw?.resumen_ejecutivo);

  // Use validated months if > 0, otherwise fallback to HV net months parsed from resumen_ejecutivo
  const senaA = Number(a.raw?.meses_instructor_sena || 0) || ma.senaHv;
  const senaB = Number(b.raw?.meses_instructor_sena || 0) || mb.senaHv;
  if (senaB !== senaA) return senaB - senaA;

  const docA = Number(a.raw?.meses_docentes_validados || 0) || ma.docSenaHv;
  const docB = Number(b.raw?.meses_docentes_validados || 0) || mb.docSenaHv;
  if (docB !== docA) return docB - docA;

  const tecA = Number(a.raw?.meses_tecnicos_validados || 0) || ma.tecHv;
  const tecB = Number(b.raw?.meses_tecnicos_validados || 0) || mb.tecHv;
  if (tecB !== tecA) return tecB - tecA;

  if (ma.puestoLote && mb.puestoLote && ma.puestoLote !== mb.puestoLote) {
    return ma.puestoLote - mb.puestoLote;
  }
  return String(a.id_inscripcion || "").localeCompare(String(b.id_inscripcion || ""));
}

function getCierreAvailableRecords() {
  const currentUser = (typeof state !== "undefined" && state.currentUser) ? state.currentUser : null;
  const rolActual = String(currentUser?.rol || "").trim().toLowerCase();
  const esAdmin = rolActual === "admin";
  const userToken = typeof normalizeText === "function" ? normalizeText(currentUser?.usuario || "") : String(currentUser?.usuario || "").toLowerCase();
  const nameToken = typeof normalizeText === "function" ? normalizeText(currentUser?.nombre_completo || "") : String(currentUser?.nombre_completo || "").toLowerCase();

  const evalList = (typeof fvState !== "undefined" && Array.isArray(fvState.evaluaciones)) ? fvState.evaluaciones : [];

  const filtered = evalList.filter((r) => {
    if (!r || (!r.id_inscripcion && !r.nombre_aspirante)) return false;
    if (!esAdmin && (userToken || nameToken)) {
      const evalNorm = typeof normalizeText === "function" ? normalizeText(r.evaluador || "") : String(r.evaluador || "").toLowerCase();
      const matchU = userToken && evalNorm.includes(userToken);
      const matchN = nameToken && evalNorm.includes(nameToken);
      if (!matchU && !matchN) return false;
    }
    return true;
  });

  const mapped = filtered.map((r) => {
    const necNorm = normalizeNecCode(r.codigo_nec);
    const parsedM = parseMetricsFromResumen(r.resumen_ejecutivo);
    return {
      key: `${String(r.id_inscripcion || "").trim()}::${String(r.codigo_nec || "").trim()}`,
      id_inscripcion: String(r.id_inscripcion || "").trim(),
      codigo_nec: String(r.codigo_nec || "").trim(),
      nec_code: necNorm,
      nombre_aspirante: String(r.nombre_aspirante || "").trim(),
      veredicto_final: String(r.veredicto_final || "").trim().toUpperCase(),
      version_revision: Number(r.version_revision) || 1,
      evaluador: String(r.evaluador || "").trim(),
      timestamp_evaluacion: String(r.timestamp_evaluacion || "").trim(),
      metrics: parsedM,
      raw: r,
      meritPos: 0,
      meritTotalInNec: 0
    };
  });

  // Cambios de veredicto (fuerza mayor / hallazgo) sobre el motor.
  if (typeof vaAplicarARecord === "function") mapped.forEach((it) => vaAplicarARecord(it));

  // Group by nec_code and assign 1-based merit position within each NEC
  const byNec = new Map();
  mapped.forEach((item) => {
    const k = item.nec_code || "SIN-NEC";
    if (!byNec.has(k)) byNec.set(k, []);
    byNec.get(k).push(item);
  });

  byNec.forEach((group) => {
    group.sort(compareEvalRecordsByMerit);
    group.forEach((item, idx) => {
      item.meritPos = idx + 1;
      item.meritTotalInNec = group.length;
    });
  });

  return mapped;
}

function getNecCatalogSummaryList(allRecs) {
  const catList = (typeof fvState !== "undefined" && Array.isArray(fvState.catalogoNec)) ? fvState.catalogoNec : [];
  const recsByNec = new Map();
  allRecs.forEach((r) => {
    const k = r.nec_code;
    if (!k) return;
    if (!recsByNec.has(k)) recsByNec.set(k, []);
    recsByNec.get(k).push(r);
  });

  const seenCodes = new Set();
  const result = [];

  catList.forEach((cat) => {
    const code = normalizeNecCode(cat.codigo_nec);
    if (!code) return;
    seenCodes.add(code);
    const evalRecs = (recsByNec.get(code) || []).slice().sort(compareEvalRecordsByMerit);
    const inscritos = Number(cat.inscritos_corte) || evalRecs.length;
    const contratos = Number(cat.contratos_requeridos) || 0;
    const evaluados = evalRecs.length;
    const cumplen = evalRecs.filter((x) => x.veredicto_final === "CUMPLE").length;
    const noCumplen = evalRecs.filter((x) => x.veredicto_final === "NO CUMPLE").length;
    const otros = Math.max(0, evaluados - cumplen - noCumplen);
    const pendientes = Math.max(0, inscritos - evaluados);

    let estado = "SIN INSCRITOS";
    if (inscritos === 0 && evaluados === 0) estado = "SIN INSCRITOS";
    else if (evaluados === 0) estado = "PENDIENTE";
    else if (pendientes > 0) estado = "EN PROCESO";
    else if (contratos > 0 && cumplen >= contratos) estado = "CUBIERTO";
    else if (cumplen > 0) estado = "PARCIAL";
    else estado = "SIN COBERTURA";

    result.push({
      codigo_nec: code,
      codigo_cta: cat.codigo_cta || "",
      proceso_centro: cat.proceso_centro || "",
      programa_formacion: cat.programa_formacion || cat.titulo_necesidad || "",
      contratos_requeridos: contratos,
      inscritos_corte: inscritos,
      evaluados_count: evaluados,
      cumplen_count: cumplen,
      no_cumplen_count: noCumplen,
      otros_count: otros,
      pendientes_count: pendientes,
      estado,
      records: evalRecs
    });
  });

  // Include any NEC present in Evaluaciones that wasn't in Catalogo_NEC
  recsByNec.forEach((evalRecs, code) => {
    if (seenCodes.has(code)) return;
    const sorted = evalRecs.slice().sort(compareEvalRecordsByMerit);
    const cumplen = sorted.filter((x) => x.veredicto_final === "CUMPLE").length;
    const noCumplen = sorted.filter((x) => x.veredicto_final === "NO CUMPLE").length;
    result.push({
      codigo_nec: code,
      codigo_cta: "",
      proceso_centro: "OTRO",
      programa_formacion: sorted[0]?.codigo_nec || code,
      contratos_requeridos: 0,
      inscritos_corte: sorted.length,
      evaluados_count: sorted.length,
      cumplen_count: cumplen,
      no_cumplen_count: noCumplen,
      otros_count: Math.max(0, sorted.length - cumplen - noCumplen),
      pendientes_count: 0,
      estado: cumplen > 0 ? "EVALUADO" : "SIN COBERTURA",
      records: sorted
    });
  });

  return result;
}

function switchCierreMode(newMode) {
  cierreState.mode = newMode === "nec" ? "nec" : "individual";
  const isNec = cierreState.mode === "nec";

  $("btnCierreModeIndividual")?.classList.toggle("btn-primary", !isNec);
  $("btnCierreModeNec")?.classList.toggle("btn-primary", isNec);

  $("cierreIndividualControls")?.classList.toggle("hidden", isNec);
  $("cierreNecControls")?.classList.toggle("hidden", !isNec);

  $("cierreIndividualViewContainer")?.classList.toggle("hidden", isNec);
  $("cierreNecViewContainer")?.classList.toggle("hidden", !isNec);

  if (isNec) {
    populateCierreNecConsolidadoSelect(true);
  } else {
    populateCierrePostuladoSelect(true);
  }
}

// Cruce con la base oficial APE de cada postulado: clave, icono y etiqueta.
const CIERRE_CRUCE_ETIQUETA = {
  coincide: { icono: "✅", txt: "Coincide" },
  discrepa: { icono: "❌", txt: "Discrepancia" },
  pendiente: { icono: "🟡", txt: "Pendiente" },
  sin_evaluar: { icono: "⚪", txt: "Sin evaluar" },
  sin_registro: { icono: "⚪", txt: "Sin registro APE" }
};
function cierreCruceClave(rec) {
  if (!rec || !cons.banco.length) return "";
  const fila = cons.banco.find((b) => String(b["Id inscripción"]) === String(rec.id_inscripcion));
  if (!fila) return "sin_registro";
  const c = consCoincidencia(fila["Estado en el banco"] || "", rec.veredicto_final);
  if (c.txt === "Coincide") return "coincide";
  if (c.txt === "Discrepa") return "discrepa";
  if (c.txt === "Pendiente de revisar") return "pendiente";
  return "sin_evaluar";
}
// Filtro auditoria (select): "todos" = sin filtro.
function cierreFiltroCruceActivo() {
  const v = $("cierreFiltroAuditoria")?.value || "todos";
  return v === "todos" ? [] : [v];
}

// Buscador: filtra las opciones del selector por nombre, código, NEC o dictamen (sin acentos ni mayúsculas).
let cierreCruceCargando = false;
function renderOpcionesCierre(selectedKey) {
  const sel = $("cierrePostuladoSelect");
  if (!sel) return;
  const lista = cierreState.listaFiltrable || [];
  if (!cons.banco.length && typeof consAsegurarBanco === "function" && !cierreCruceCargando) {
    cierreCruceCargando = true;
    consAsegurarBanco()
      .then(() => { cierreCruceCargando = false; renderOpcionesCierre(cierreState.selectedKey); })
      .catch(() => { cierreCruceCargando = false; });
  }
  const q = normalizeText($("cierreBuscador")?.value || "").replace(/\s+/g, " ").trim();
  const filtroCruce = cierreFiltroCruceActivo();
  const visibles = lista
    .filter((item) => !q || normalizeText([item.nombre_aspirante, item.id_inscripcion, item.nec_code, item.veredicto_final].join(" ")).includes(q))
    .filter((item) => !filtroCruce.length || filtroCruce.includes(cierreCruceClave(item)));
  sel.innerHTML = `<option value="">— Selecciona un postulado evaluado —</option>` +
    visibles.map((item) => {
      const clave = cierreCruceClave(item);
      const et = CIERRE_CRUCE_ETIQUETA[clave];
      const cruce = et ? ` ${et.icono} [${et.txt}]` : "";
      const label = `#${item.meritPos}/${item.meritTotalInNec} · ${item.id_inscripcion} · ${item.nombre_aspirante} [${item.veredicto_final || "SIN DICTAMEN"} · v${item.version_revision}]${cruce}`;
      const selected = item.key === selectedKey ? "selected" : "";
      return `<option value="${escapeHtml(item.key)}" ${selected}>${escapeHtml(label)}</option>`;
    }).join("");
  const info = $("cierreBuscadorInfo");
  if (info) info.textContent = (q || filtroCruce.length) ? `${visibles.length} de ${lista.length} postulado(s)` : "";
}

// Orden de las NEC: por los últimos 4 dígitos del código; empate por código completo.
function cierreOrdenKey(code) {
  const m = String(code || "").match(/(\d{4})\s*$/);
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
}
function cierreOrdenarNecs(codes) {
  return codes.slice().sort((a, b) => (cierreOrdenKey(a) - cierreOrdenKey(b)) || String(a).localeCompare(String(b)));
}
// Proceso de la NEC (código: AEM, TICS, FAVA, CCIO, COMPL PRESENC, COMPL VIRTUAL, ET PROD, COMPL PRESENC VICTIMAS).
function cierreProcesoNec(code) {
  const lista = (typeof fvState !== "undefined" && Array.isArray(fvState.catalogoNec)) ? fvState.catalogoNec : [];
  const cat = lista.find((c) => String(c.codigo_nec || "").trim() === String(code || "").trim());
  const p = String(cat?.proceso_centro || "").trim();
  return p && p !== "#N/A" ? p : "Sin proceso";
}
// Pinta las opciones de un select, filtradas por la búsqueda; conserva la selección aunque quede fuera del filtro.
function cierreRenderOpciones(sel, opciones, valorPrevio, busqueda) {
  sel._cierreOpciones = opciones;
  const q = String(busqueda || "").trim().toLowerCase();
  const visibles = opciones.filter((o) => !o.value || !q || o.value.toLowerCase().includes(q) || o.value === valorPrevio);
  sel.innerHTML = visibles.map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.text)}</option>`).join("");
  sel.value = valorPrevio && visibles.some((o) => o.value === valorPrevio) ? valorPrevio : "";
}
function cierreBindBuscadorNec(inputId, selId) {
  const input = $(inputId), sel = $(selId);
  if (!input || !sel || input.dataset.bound) return;
  input.dataset.bound = "1";
  input.addEventListener("input", () => cierreRenderOpciones(sel, sel._cierreOpciones || [], sel.value, input.value));
}

function populateCierrePostuladoSelect(preserveSelection = true) {
  const sel = $("cierrePostuladoSelect");
  const countBadge = $("cierreCountBadge");
  if (!sel) return;

  const prevKey = preserveSelection ? (cierreState.selectedKey || sel.value) : "";
  const allRecs = getCierreAvailableRecords();

  const necSel = $("cierreNecFilter");
  if (necSel) {
    const prevNec = necSel.value;
    const resumenNec = getNecCatalogSummaryList(allRecs);
    const codigosNec = [...new Set([...resumenNec.map((n) => n.codigo_nec), ...allRecs.map((r) => r.nec_code).filter(Boolean)])];
    const porCodigo = new Map(resumenNec.map((n) => [n.codigo_nec, n]));
    const opts = [{ value: "", text: `Todas las NEC (${codigosNec.length})` }].concat(
      cierreOrdenarNecs(codigosNec).map((n) => {
        const r = porCodigo.get(n);
        const marca = !r || r.evaluados_count === 0 ? "⚪ No evaluadas"
          : r.pendientes_count > 0 ? `🟡 ${r.evaluados_count}/${r.inscritos_corte} eval`
          : `✅ Evaluada (${r.evaluados_count})`;
        return { value: n, text: `[${cierreProcesoNec(n)}] ${n} · ${marca}` };
      }));
    cierreRenderOpciones(necSel, opts, prevNec, $("cierreNecFilterBuscar")?.value || "");
  }

  const activeNec = normalizeNecCode($("cierreNecFilter")?.value || "");
  const list = (activeNec ? allRecs.filter((r) => r.nec_code === activeNec) : allRecs)
    .slice()
    .sort((a, b) => {
      if (a.nec_code !== b.nec_code) return a.nec_code.localeCompare(b.nec_code);
      return a.meritPos - b.meritPos;
    });

  if (countBadge) {
    countBadge.textContent = `${list.length} postulado(s) evaluado(s)`;
  }

  if (!list.length) {
    sel.innerHTML = `<option value="">— No hay evaluaciones disponibles para tu rol/filtro —</option>`;
    cierreState.selectedKey = "";
    cierreState.currentRecord = null;
    cierreState.currentSnapshot = null;
    renderCierreWorkspace();
    return;
  }

  cierreState.listaFiltrable = list;
  renderOpcionesCierre(prevKey);

  const found = list.find((x) => x.key === prevKey);
  if (found) {
    sel.value = found.key;
    selectCierrePostulado(found.key);
  } else if (list.length > 0 && !prevKey) {
    sel.value = list[0].key;
    selectCierrePostulado(list[0].key);
  } else {
    renderCierreWorkspace();
  }
}

function populateCierreNecConsolidadoSelect(preserveSelection = true) {
  const sel = $("cierreNecMasterSelect");
  const filterStateSel = $("cierreNecStatusFilter");
  const countBadge = $("cierreCountBadge");
  if (!sel) return;

  const allRecs = getCierreAvailableRecords();
  const necList = getNecCatalogSummaryList(allRecs);
  const statusFilter = String(filterStateSel?.value || "").trim().toUpperCase();

  const filteredNecs = necList.filter((n) => {
    if (!statusFilter) return true;
    if (statusFilter === "CON_EVALUADOS") return n.evaluados_count > 0;
    if (statusFilter === "PENDIENTES") return n.pendientes_count > 0;
    if (statusFilter === "COMPLETADAS") return n.inscritos_corte > 0 && n.pendientes_count === 0;
    return n.estado === statusFilter;
  });

  if (countBadge) {
    countBadge.textContent = `${filteredNecs.length} NEC listada(s)`;
  }

  const prevCode = preserveSelection ? (cierreState.selectedNecCode || sel.value) : "";

  const ordenadas = filteredNecs.slice().sort((a, b) => (cierreOrdenKey(a.codigo_nec) - cierreOrdenKey(b.codigo_nec)) || String(a.codigo_nec).localeCompare(String(b.codigo_nec)));
  const opcionesNec = [{ value: "", text: "— Selecciona una Necesidad (NEC) —" }].concat(ordenadas.map((n) => {
      const mark = n.evaluados_count === 0
        ? "⚪ No evaluadas"
        : n.pendientes_count > 0
        ? `🟡 ${n.evaluados_count}/${n.inscritos_corte} eval (${n.pendientes_count} pend)`
        : `✅ ${n.evaluados_count}/${n.inscritos_corte} eval · ${n.cumplen_count} CUMPLE`;
      const progShort = String(n.programa_formacion || "").slice(0, 48);
      const label = `${n.codigo_nec} · ${progShort} [${mark}]`;
      return { value: n.codigo_nec, text: `[${cierreProcesoNec(n.codigo_nec)}] ${label}` };
    }));
  cierreRenderOpciones(sel, opcionesNec, prevCode, $("cierreNecMasterBuscar")?.value || "");

  const match = filteredNecs.find((n) => n.codigo_nec === prevCode);
  if (match) {
    sel.value = match.codigo_nec;
    cierreState.selectedNecCode = match.codigo_nec;
  } else {
    const firstWithEval = filteredNecs.find((n) => n.evaluados_count > 0) || filteredNecs[0];
    if (firstWithEval) {
      sel.value = firstWithEval.codigo_nec;
      cierreState.selectedNecCode = firstWithEval.codigo_nec;
    } else {
      cierreState.selectedNecCode = "";
    }
  }

  renderCierreNecConsolidadoWorkspace();
}

function renderCierreNecConsolidadoWorkspace() {
  const emptyBox = $("cierreNecEmptyState");
  const sheetBox = $("cierreNecSheet");
  const btnPdf = $("btnExportNecPdf");
  const btnDoc = $("btnExportNecWord");

  const code = cierreState.selectedNecCode;
  const allRecs = getCierreAvailableRecords();
  const necList = getNecCatalogSummaryList(allRecs);
  const necObj = necList.find((n) => n.codigo_nec === code) || null;

  if (!necObj) {
    emptyBox?.classList.remove("hidden");
    sheetBox?.classList.add("hidden");
    if (btnPdf) btnPdf.disabled = true;
    if (btnDoc) btnDoc.disabled = true;
    return;
  }

  emptyBox?.classList.add("hidden");
  sheetBox?.classList.remove("hidden");
  if (btnPdf) btnPdf.disabled = false;
  if (btnDoc) btnDoc.disabled = false;

  const estCls = necObj.estado === "CUBIERTO"
    ? "badge-success"
    : necObj.estado === "PARCIAL" || necObj.estado === "EN PROCESO"
    ? "badge-warning"
    : necObj.estado === "SIN COBERTURA"
    ? "badge-danger"
    : "badge-educacion";

  $("cierreNecTitle").textContent = `${necObj.codigo_nec} · ${necObj.programa_formacion || "Necesidad de Contratación"}`;
  $("cierreNecMetaLine").textContent = `Proceso: ${necObj.proceso_centro || "—"} · Código CTA: ${necObj.codigo_cta || "—"} · Contratos requeridos: ${necObj.contratos_requeridos}`;
  $("cierreNecStatusBadge").innerHTML = `<span class="badge ${estCls}">${escapeHtml(necObj.estado)}</span>`;

  $("cierreNecKpiContratos").textContent = necObj.contratos_requeridos;
  $("cierreNecKpiInscritos").textContent = necObj.inscritos_corte;
  $("cierreNecKpiEvaluados").textContent = necObj.evaluados_count;
  $("cierreNecKpiCumplen").textContent = necObj.cumplen_count;
  $("cierreNecKpiNoCumplen").textContent = necObj.no_cumplen_count;
  $("cierreNecKpiPendientes").textContent = necObj.pendientes_count;

  const tbody = $("cierreNecTbodyPostulados");
  if (!tbody) return;

  const rowsHtml = [];

  necObj.records.forEach((r, idx) => {
    const pos = idx + 1;
    const isCumple = r.veredicto_final === "CUMPLE";
    const isSelectedSeat = isCumple && necObj.contratos_requeridos > 0 && pos <= necObj.contratos_requeridos;
    const vCls = isCumple ? "badge-success" : r.veredicto_final === "NO CUMPLE" ? "badge-danger" : "badge-warning";
    const tecVal = Number(r.raw?.meses_tecnicos_validados || 0) || r.metrics.tecHv;
    const docVal = Number(r.raw?.meses_docentes_validados || 0) || r.metrics.docSenaHv;
    const senaVal = Number(r.raw?.meses_instructor_sena || 0) || r.metrics.senaHv;

    rowsHtml.push(`
      <tr style="${isSelectedSeat ? "background:rgba(57,169,0,0.08);" : ""}">
        <td>
          <strong>#${pos}</strong>
          ${isSelectedSeat ? `<span class="badge badge-success" style="margin-left:4px;">Cupo #${pos}</span>` : ""}
        </td>
        <td><span class="badge badge-success">EVALUADO</span></td>
        <td><strong>${escapeHtml(r.id_inscripcion)}</strong></td>
        <td><strong>${escapeHtml(r.nombre_aspirante)}</strong></td>
        <td><span class="badge ${vCls}">${escapeHtml(r.veredicto_final || "—")}</span> ${cierreBadgeAPE(r.id_inscripcion, r.veredicto_final)}</td>
        <td>${senaVal.toFixed(1)}m SENA · ${docVal.toFixed(1)}m Doc · ${tecVal.toFixed(1)}m Téc</td>
        <td>${escapeHtml(r.evaluador || "—")} <span class="badge badge-neutral">v${r.version_revision}</span></td>
        <td>
          <button type="button" class="btn btn-xs btn-primary js-jump-individual" data-key="${escapeHtml(r.key)}" data-nec="${escapeHtml(necObj.codigo_nec)}">
            Ver Acta + Gantt →
          </button>
        </td>
      </tr>
    `);
  });

  // Add explicit pending slots if inscritos_corte > evaluados_count
  if (necObj.pendientes_count > 0) {
    for (let p = 1; p <= necObj.pendientes_count; p++) {
      const slotNum = necObj.evaluados_count + p;
      rowsHtml.push(`
        <tr style="opacity:0.78; background:var(--surface-2);">
          <td>#${slotNum}</td>
          <td><span class="badge badge-warning">PENDIENTE</span></td>
          <td><em>Sin radicar en Evaluaciones</em></td>
          <td>Postulado inscrito en corte pendiente de evaluación (${p} de ${necObj.pendientes_count})</td>
          <td><span class="badge badge-neutral">PENDIENTE</span></td>
          <td>—</td>
          <td>—</td>
          <td><span style="font-size:0.75rem; color:var(--text-muted);">Pendiente en Valorar HV</span></td>
        </tr>
      `);
    }
  }

  if (!rowsHtml.length) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--text-muted); padding:18px;">Esta necesidad no registra inscritos ni evaluaciones en el corte actual.</td></tr>`;
  } else {
    tbody.innerHTML = rowsHtml.join("");
  }

  tbody.querySelectorAll(".js-jump-individual").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.key || "";
      const nec = btn.dataset.nec || "";
      cierreState.selectedKey = key;
      if ($("cierreNecFilter")) {
        $("cierreNecFilter").value = nec;
      }
      switchCierreMode("individual");
      if ($("cierrePostuladoSelect")) {
        $("cierrePostuladoSelect").value = key;
      }
      selectCierrePostulado(key);
    });
  });
}

async function selectCierrePostulado(compositeKey) {
  cierreState.selectedKey = compositeKey || "";
  const allRecs = getCierreAvailableRecords();
  const rec = allRecs.find((r) => r.key === compositeKey) || null;
  cierreState.currentRecord = rec;
  cierreState.currentSnapshot = null;

  if (!rec) {
    renderCierreWorkspace();
    return;
  }

  // 1. Check live in-memory evaluated candidate first
  const memCand = (typeof state !== "undefined" && Array.isArray(state.candidates))
    ? state.candidates.find((c) => String(c.id_postulacion || "").trim() === rec.id_inscripcion && c.eval)
    : null;

  if (memCand) {
    const snap = buildCandidateCierreSnapshot(memCand, rec.meritPos - 1, rec.version_revision, rec.timestamp_evaluacion, rec.evaluador);
    cierreState.snapshotCache.set(rec.key, snap);
    cierreState.currentSnapshot = snap;
    renderCierreWorkspace();
    return;
  }

  // 2. Check local cache
  if (cierreState.snapshotCache.has(rec.key)) {
    cierreState.currentSnapshot = cierreState.snapshotCache.get(rec.key);
    renderCierreWorkspace();
    return;
  }

  // 3. Query backend action=get_snapshot
  cierreState.loadingSnapshot = true;
  renderCierreWorkspace();

  try {
    if (typeof AUTH_WEBAPP_URL === "string" && AUTH_WEBAPP_URL) {
      const url = `${AUTH_WEBAPP_URL}?action=get_snapshot&id_inscripcion=${encodeURIComponent(rec.id_inscripcion)}&codigo_nec=${encodeURIComponent(rec.codigo_nec)}`;
      const res = await fetch(url, { method: "GET" });
      const txt = await res.text();
      const data = JSON.parse(txt);
      if (data && data.ok && data.found && data.snapshot) {
        cierreState.snapshotCache.set(rec.key, data.snapshot);
        cierreState.currentSnapshot = data.snapshot;
      }
    }
  } catch (err) {
    console.warn("No se pudo recuperar snapshot desde Sheets:", err);
  } finally {
    cierreState.loadingSnapshot = false;
    renderCierreWorkspace();
  }
}

function buildReconstructedCandidateFromSnapshot(snap, rec) {
  const parseD = (s) => (typeof parseDateSafe === "function" ? parseDateSafe(s) : null);
  const gradDate = parseD(snap.fecha_grado);
  const cutoffDate = parseD(snap.fecha_formalizacion);
  const meses = snap.meses || {};

  const partitionedExps = (snap.experiencias || []).map((x, idx) => ({
    id: x.id || `EXP-${idx + 1}`,
    titulo: x.titulo || "Experiencia",
    institucion: x.institucion || "",
    categoria: x.categoria || "tecnica",
    fecha_inicio: x.fecha_inicio || "",
    fecha_fin: x.fecha_fin || "",
    soporte: x.soporte || "",
    isPertinent: Boolean(x.isPertinent),
    pertSource: x.pertSource || "default",
    pertReason: x.pertReason || "",
    mesesPre: Number(x.mesesPre) || 0,
    mesesPost: Number(x.mesesPost) || 0,
    mesesValidos: Number(x.mesesValidos) || 0,
    preSeg: x.preSeg && parseD(x.preSeg.start) && parseD(x.preSeg.end)
      ? { start: parseD(x.preSeg.start), end: parseD(x.preSeg.end) }
      : null,
    postSegments: (x.postSegments || [])
      .map((seg) => ({ start: parseD(seg.start), end: parseD(seg.end) }))
      .filter((seg) => seg.start && seg.end)
  }));

  const overlapWindows = (snap.overlapWindows || [])
    .map((ov) => ({
      key: ov.key,
      start: parseD(ov.start),
      end: parseD(ov.end),
      meses: Number(ov.meses) || 0,
      resolution: { mode: ov.mode || "convenient", chosenId: ov.chosenId || "" }
    }))
    .filter((ov) => ov.start && ov.end);

  return {
    uid: `cierre-${rec.key}`,
    id_postulacion: snap.id_inscripcion || rec.id_inscripcion,
    aspirante: snap.aspirante || rec.nombre_aspirante,
    necesidad: snap.codigo_nec || rec.codigo_nec,
    perfil_requerido: snap.perfil_requerido || "",
    formacion_formal: snap.formacion_formal || [],
    eval: {
      status: snap.status || rec.veredicto_final || "NO CUMPLE",
      motivo: snap.motivo || rec.raw?.resumen_ejecutivo || "",
      gradDate,
      cutoffDate,
      effectiveCutoffStr: snap.fecha_formalizacion || "",
      habilitante: snap.habilitante || null,
      nbcAnalysis: { status: snap.nbc_status || "", matchedNBCs: snap.matched_nbcs || [] },
      mTecNeto: Number(meses.tecnico_neto) || 0,
      mDocExternaNeto: Number(meses.docente_externo_neto) || 0,
      mSenaNeto: Number(meses.sena_neto) || 0,
      mDocSenaNeto: Number(meses.docente_mas_sena_neto) || 0,
      mDocNeto: Number(meses.docente_computado_neto) || 0,
      mTotalNeto: Number(meses.total_neto) || 0,
      solapeCruzado: Number(meses.solape_cruzado) || 0,
      allowCrossTecDoc: Boolean(snap.reglas?.permitir_cruce_tec_doc),
      overlapWindows,
      partitionedExps
    }
  };
}

// Podio oficial (APE): CUMPLE y NO CUMPLE de la NEC, más "Inscrito"/"Para verificación" al final.
// Orden alfabético por nombre dentro de cada grupo; se cruza con el listado de la suite.
let cierrePodiumCargando = false;
function renderCierreApePodium(necCode, peers) {
  const box = $("cierreApePodium");
  if (!box || !necCode) return;
  if (typeof consAsegurarBanco !== "function") { box.innerHTML = ""; return; }
  if (!cons.banco.length) {
    box.innerHTML = `<div class="cons-nota">Cargando base oficial de la APE…</div>`;
    if (!cierrePodiumCargando) {
      cierrePodiumCargando = true;
      consAsegurarBanco()
        .then(() => { cierrePodiumCargando = false; renderCierreApePodium(necCode, peers); })
        .catch(() => { cierrePodiumCargando = false; box.innerHTML = `<div class="cons-nota">No se pudo leer la base oficial.</div>`; });
    }
    return;
  }

  const posEnListado = new Map((peers || []).map((p, idx) => [String(p.id_inscripcion), idx + 1]));
  const filas = cons.banco.filter((b) => b["Código Contratación"] === necCode);
  const porEstado = (estados) => filas
    .filter((b) => estados.includes(String(b["Estado en el banco"] || "").trim()))
    .sort((a, b) => String(a["Nombre asp"] || "").localeCompare(String(b["Nombre asp"] || ""), "es", { sensitivity: "base" }));

  const item = (b) => {
    const id = String(b["Id inscripción"] || "");
    const pos = posEnListado.get(id);
    const veredicto = pos ? (peers[pos - 1]?.veredicto_final || "") : "";
    const c = pos ? consCoincidencia(b["Estado en el banco"] || "", veredicto) : null;
    const marca = pos
      ? `<span class="cons-badge ${c.clase}">${escapeHtml(c.txt)} · #${pos}</span>`
      : `<span class="cons-badge b-neutro">Sin registro en tu listado</span>`;
    return `<div class="cierre-ape-item">
      <span><strong>${escapeHtml(b["Nombre asp"] || "—")}</strong><br><small>${escapeHtml(id)} · ${escapeHtml(b["Fecha Estado"] || "")}</small></span>
      <span style="text-align:right;">${marca}<br><small>${escapeHtml(String(b["Estado en el banco"] || ""))}</small></span>
    </div>`;
  };
  const grupo = (titulo, clase, lista) => `
    <div class="cierre-ape-grupo-titulo ${clase}">${titulo} · ${lista.length}</div>
    ${lista.length ? lista.map(item).join("") : `<div class="cons-nota">Sin registros.</div>`}`;

  const cumplen = porEstado(["Si cumple"]);
  const noCumplen = porEstado(["No cumple"]);
  const otros = porEstado(["Inscrito", "Para verificación"]);

  box.innerHTML = `
    <h3 style="margin:0 0 6px; font-size:0.98rem;">Podio oficial APE · ${escapeHtml(necCode)}</h3>
    <div class="cons-nota">${filas.length} inscripción(es) en la base oficial para esta NEC.</div>
    <div class="cierre-ape-lista">
      ${grupo("CUMPLE (APE)", "", cumplen)}
      ${grupo("NO CUMPLE (APE)", "", noCumplen)}
      ${grupo("Inscrito / Para verificación", "", otros)}
    </div>`;
}

function renderNecRankingStripForCandidate(rec) {
  const box = $("cierreNecRankingBox");
  renderCierreApePodium(rec?.nec_code, getCierreAvailableRecords().filter((x) => x.nec_code === rec?.nec_code).sort(compareEvalRecordsByMerit));
  const tbody = $("cierreNecRankingTbody");
  const titleEl = $("cierreNecRankingTitle");
  const jumpBtn = $("btnCierreGoToNecReport");
  if (!box || !tbody || !rec) return;

  const allRecs = getCierreAvailableRecords();
  const peers = allRecs
    .filter((x) => x.nec_code === rec.nec_code)
    .sort(compareEvalRecordsByMerit);

  const necCatalog = getNecCatalogSummaryList(allRecs).find((n) => n.codigo_nec === rec.nec_code);
  const contratos = necCatalog?.contratos_requeridos || 0;
  const inscritos = necCatalog?.inscritos_corte || peers.length;
  const pendientes = Math.max(0, inscritos - peers.length);

  if (titleEl) {
    titleEl.textContent = `Posición en Listado de Postulados · ${rec.nec_code} (Puesto #${rec.meritPos} de ${peers.length} evaluado(s)${pendientes > 0 ? ` · ${pendientes} pendiente(s)` : ""}${contratos > 0 ? ` · ${contratos} cupo(s)` : ""})`;
  }

  if (jumpBtn) {
    jumpBtn.onclick = () => {
      cierreState.selectedNecCode = rec.nec_code;
      switchCierreMode("nec");
    };
  }

  tbody.innerHTML = peers.map((p, idx) => {
    const pos = idx + 1;
    const isCurrent = p.key === rec.key;
    const isCumple = p.veredicto_final === "CUMPLE";
    const vCls = isCumple ? "badge-success" : p.veredicto_final === "NO CUMPLE" ? "badge-danger" : "badge-warning";
    const tecVal = Number(p.raw?.meses_tecnicos_validados || 0) || p.metrics.tecHv;
    const docVal = Number(p.raw?.meses_docentes_validados || 0) || p.metrics.docSenaHv;
    const senaVal = Number(p.raw?.meses_instructor_sena || 0) || p.metrics.senaHv;

    return `
      <tr style="${isCurrent ? "background:rgba(37,99,235,0.12); outline:2px solid var(--primary); font-weight:700;" : ""}">
        <td>
          <strong>#${pos}</strong>
          ${isCurrent ? `<span class="badge badge-educacion" style="margin-left:4px;">SELECCIONADO</span>` : ""}
        </td>
        <td>${escapeHtml(p.id_inscripcion)}</td>
        <td>${escapeHtml(p.nombre_aspirante)}</td>
        <td><span class="badge ${vCls}">${escapeHtml(p.veredicto_final || "—")}</span> ${cierreBadgeAPE(p.id_inscripcion, p.veredicto_final)}</td>
        <td>${senaVal.toFixed(1)}m SENA · ${docVal.toFixed(1)}m Doc · ${tecVal.toFixed(1)}m Téc</td>
        <td>v${p.version_revision}</td>
        <td>
          ${isCurrent
            ? `<span style="font-size:0.74rem; color:var(--primary);">En vista</span>`
            : `<button type="button" class="btn btn-xs js-select-peer" data-key="${escapeHtml(p.key)}">Inspeccionar</button>`}
        </td>
      </tr>
    `;
  }).join("");

  tbody.querySelectorAll(".js-select-peer").forEach((b) => {
    b.addEventListener("click", () => {
      const k = b.dataset.key || "";
      if ($("cierrePostuladoSelect")) $("cierrePostuladoSelect").value = k;
      selectCierrePostulado(k);
    });
  });
}

// Badge Coincide/Discrepa con APE para las filas de la tabla; carga la base si hace falta y vuelve a pintar.
function cierreBadgeAPE(id, veredicto) {
  if (typeof consBadgeAPEHtml !== "function" || typeof consAsegurarBanco !== "function") return "";
  if (!cons.banco.length) {
    if (!cierreBancoCargando) {
      cierreBancoCargando = true;
      consAsegurarBanco()
        .then(() => { cierreBancoCargando = false; renderCierreNecConsolidadoWorkspace(); })
        .catch(() => { cierreBancoCargando = false; });
    }
    return "";
  }
  return consBadgeAPEHtml(id, veredicto);
}

// Estado oficial y badge Coincide/Discrepa; si la base aún no está cargada, la pide y vuelve a pintar.
let cierreBancoCargando = false;
function cierreBadgeBancoHtml(rec) {
  if (typeof consBadgeBancoHtml !== "function" || typeof consAsegurarBanco !== "function") return "";
  if (!cons.banco.length) {
    if (!cierreBancoCargando) {
      cierreBancoCargando = true;
      consAsegurarBanco()
        .then(() => { cierreBancoCargando = false; renderCierreWorkspace(); })
        .catch(() => { cierreBancoCargando = false; });
    }
    return ` <span class="cons-nota">Cargando base oficial…</span>`;
  }
  return consBadgeBancoHtml(rec.id_inscripcion, rec.veredicto_final);
}

function renderCierreWorkspace() {
  const emptyBox = $("cierreEmptyState");
  const loadingBox = $("cierreLoadingState");
  const sheetBox = $("cierreActaSheet");
  const btnPdf = $("btnExportActaPdf");
  const btnDoc = $("btnExportActaWord");

  const rec = cierreState.currentRecord;
  if (!rec) {
    if (emptyBox) emptyBox.classList.remove("hidden");
    if (loadingBox) loadingBox.classList.add("hidden");
    if (sheetBox) sheetBox.classList.add("hidden");
    if (btnPdf) btnPdf.disabled = true;
    if (btnDoc) btnDoc.disabled = true;
    return;
  }

  if (cierreState.loadingSnapshot) {
    if (emptyBox) emptyBox.classList.add("hidden");
    if (loadingBox) loadingBox.classList.remove("hidden");
    if (sheetBox) sheetBox.classList.add("hidden");
    if (btnPdf) btnPdf.disabled = true;
    if (btnDoc) btnDoc.disabled = true;
    return;
  }

  if (emptyBox) emptyBox.classList.add("hidden");
  if (loadingBox) loadingBox.classList.add("hidden");
  if (sheetBox) sheetBox.classList.remove("hidden");
  if (btnPdf) btnPdf.disabled = false;
  if (btnDoc) btnDoc.disabled = false;

  const snap = cierreState.currentSnapshot;
  const raw = rec.raw || {};
  const verd = String(snap?.status || rec.veredicto_final || "SIN DICTAMEN").toUpperCase();
  const verdBadgeCls = verd === "CUMPLE" ? "badge-success" : verd === "VERIFICAR NBC" ? "badge-educacion" : verd === "NO CUMPLE" ? "badge-danger" : "badge-warning";

  $("cierreAspiranteTitle").textContent = snap?.aspirante || rec.nombre_aspirante || "Postulado";
  $("cierreMetaLine").textContent = `Posición #${rec.meritPos} de ${rec.meritTotalInNec} en ${rec.nec_code} · ID: ${rec.id_inscripcion} · Versión: v${rec.version_revision} · Evaluador: ${rec.evaluador || "—"} · Fecha: ${String(rec.timestamp_evaluacion || "").slice(0, 19)}`;
  $("cierreVerdictBadge").innerHTML = `<span class="badge ${verdBadgeCls}" style="font-size:0.84rem;">Puesto #${rec.meritPos}/${rec.meritTotalInNec} · ${escapeHtml(verd)}</span>`;
  $("cierreVerdictBadge").innerHTML += cierreBadgeBancoHtml(rec);

  renderNecRankingStripForCandidate(rec);

  const noticeBox = $("cierreSnapshotNotice");
  const ganttSection = $("cierreGanttSection");
  const depuracionSection = $("cierreDepuracionSection");

  if (snap) {
    if (noticeBox) {
      noticeBox.className = "alert-banner info";
      noticeBox.innerHTML = `<strong>Expediente completo reconstruido desde Snapshot (v${rec.version_revision}):</strong> Incluye posición de mérito (#${rec.meritPos} de ${rec.meritTotalInNec}), formación formal, depuración línea por línea de experiencias, reglas aplicadas y diagrama de Gantt vectorial.`;
    }
    if (ganttSection) ganttSection.classList.remove("hidden");
    if (depuracionSection) depuracionSection.classList.remove("hidden");

    const m = snap.meses || {};
    $("cierreKpiTec").textContent = `${Number(m.tecnico_neto || 0).toFixed(2)} m`;
    $("cierreKpiDoc").textContent = `${Number(m.docente_externo_neto || 0).toFixed(2)} m`;
    $("cierreKpiSena").textContent = `${Number(m.sena_neto || 0).toFixed(2)} m`;
    $("cierreKpiTitulo").textContent = `${snap.institucion_habilitante || raw.institucion_habilitante || "Sin institución"} · Certificado: ${snap.fecha_grado || raw.fecha_grado_usada || "—"}`;

    $("cierreResumenEjecutivo").textContent = snap.motivo || raw.resumen_ejecutivo || "Sin resumen registrado.";
    $("cierrePerfilTexto").textContent = snap.perfil_requerido || "No registrado en el snapshot.";

    const regs = snap.reglas || {};
    $("cierreReglasResumen").textContent = `Corte formalización: ${snap.fecha_formalizacion || "—"} · Grado habilitante: ${snap.fecha_grado || "—"} · Opción 1: ${regs.req_tec_1 ?? 0}m téc / ${regs.req_doc_1 ?? 0}m doc · Opción 2: ${regs.req_tec_2 ?? 0}m téc / ${regs.req_doc_2 ?? 0}m doc · Docencia incluye SENA: ${regs.doc_incluye_sena ? "Sí" : "No"} · Fusionar traslapes: ${regs.fusionar_traslapes ? "Sí" : "No"} · Cruce Téc/Doc: ${regs.permitir_cruce_tec_doc ? "Sí" : "No"}`;

    const eduRows = snap.formacion_formal || [];
    $("cierreTbodyFormacion").innerHTML = eduRows.length
      ? eduRows.map((f) => `
          <tr>
            <td><strong>${escapeHtml(f.titulo || "—")}</strong></td>
            <td>${escapeHtml(f.institucion || "—")}</td>
            <td>${escapeHtml(f.nivel || "—")}</td>
            <td>${escapeHtml(f.fecha_grado || "—")}</td>
            <td>${escapeHtml(f.nbc_detected || "—")}</td>
          </tr>`).join("")
      : `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">Sin registros de formación formal en el snapshot.</td></tr>`;

    const expRows = snap.experiencias || [];
    $("cierreTbodyExperiencias").innerHTML = expRows.length
      ? expRows.map((x) => {
          const pertBadge = x.isPertinent
            ? `<span class="badge badge-success">PERTINENTE</span>`
            : `<span class="badge badge-danger">EXCLUIDA</span>`;
          return `
            <tr>
              <td><strong>${escapeHtml(x.titulo || "—")}</strong><br><span style="font-size:0.74rem; color:var(--text-muted);">${escapeHtml(x.institucion || "")}</span></td>
              <td>${escapeHtml(x.categoria || "—")}</td>
              <td>${escapeHtml(x.fecha_inicio || "—")} → ${escapeHtml(x.fecha_fin || "—")}</td>
              <td>${Number(x.mesesPre || 0).toFixed(2)} m</td>
              <td>${Number(x.mesesPost || 0).toFixed(2)} m</td>
              <td><strong>${Number(x.mesesValidos || 0).toFixed(2)} m</strong></td>
              <td>${pertBadge}<br><span style="font-size:0.73rem; color:var(--text-muted);">${escapeHtml(x.pertReason || "")}</span>
                <div style="margin-top:4px;"><button type="button" class="btn btn-xs btn-cierre-verificar" data-exp-id="${escapeHtml(x.id || "")}">Verificar soportes</button></div></td>
            </tr>`;
        }).join("")
      : `<tr><td colspan="7" style="text-align:center; color:var(--text-muted);">Sin experiencias registradas en el snapshot.</td></tr>`;
    $("cierreTbodyExperiencias").querySelectorAll(".btn-cierre-verificar").forEach((b) => {
      b.addEventListener("click", () => abrirSoportesDesdeActa(b.dataset.expId));
    });

    if (typeof renderGanttSVG === "function") {
      const reconCand = buildReconstructedCandidateFromSnapshot(snap, rec);
      renderGanttSVG(reconCand, {
        containerId: "cierreGanttContainer",
        interactiveOverlaps: false,
        allowCross: Boolean(regs.permitir_cruce_tec_doc)
      });
    }
  } else {
    if (noticeBox) {
      noticeBox.className = "alert-banner warn";
      noticeBox.innerHTML = `<strong>Acta Ejecutiva (evaluación previa al Snapshot v2.6):</strong> Este registro proviene de una evaluación anterior a la captura detallada de experiencias/Gantt. Se muestran su posición (#${rec.meritPos} de ${rec.meritTotalInNec}) y los datos consolidados en <code>Evaluaciones</code>; si re-evalúas este candidato en <em>Valorar HV</em> y guardas, se generará su snapshot y Gantt completos.`;
    }
    if (ganttSection) ganttSection.classList.add("hidden");
    if (depuracionSection) depuracionSection.classList.add("hidden");

    const tecFallback = Number(raw.meses_tecnicos_brutos || raw.meses_tecnicos_validados || 0) || rec.metrics.tecHv;
    const docFallback = Number(raw.meses_docentes_brutos || raw.meses_docentes_validados || 0) || rec.metrics.docSenaHv;
    const senaFallback = Number(raw.meses_instructor_sena || 0) || rec.metrics.senaHv;

    $("cierreKpiTec").textContent = `${tecFallback.toFixed(2)} m`;
    $("cierreKpiDoc").textContent = `${docFallback.toFixed(2)} m`;
    $("cierreKpiSena").textContent = `${senaFallback.toFixed(2)} m`;
    $("cierreKpiTitulo").textContent = `${raw.institucion_habilitante || "Sin institución"} · Certificado: ${raw.fecha_grado_usada || "—"}`;

    $("cierreResumenEjecutivo").textContent = raw.resumen_ejecutivo || raw.causal_no_cumple || "Sin resumen registrado.";
    $("cierrePerfilTexto").textContent = `Títulos registrados: ${raw.titulos_academicos || "—"} · Fecha grado: ${raw.fecha_grado_usada || "—"} · Ruta: ${raw.ruta_evaluacion || "—"}`;
    $("cierreReglasResumen").textContent = `Soportes: ${raw.soportes_completos || "—"} · Fase 2: ${raw.veredicto_fase2 || "—"} · Causal no cumple: ${raw.causal_no_cumple || "Ninguna"}`;
  }
}

function buildActaHtmlDocument(includePrintAuto = false) {
  const rec = cierreState.currentRecord;
  if (!rec) return "";
  const snap = cierreState.currentSnapshot;
  const raw = rec.raw || {};
  const verd = String(snap?.status || rec.veredicto_final || "SIN DICTAMEN").toUpperCase();
  const ganttSvgHtml = (snap && $("cierreGanttContainer")) ? $("cierreGanttContainer").innerHTML : "";
  const m = snap?.meses || {
    tecnico_neto: Number(raw.meses_tecnicos_brutos || raw.meses_tecnicos_validados || 0) || rec.metrics.tecHv,
    docente_computado_neto: Number(raw.meses_docentes_brutos || raw.meses_docentes_validados || 0) || rec.metrics.docSenaHv,
    sena_neto: Number(raw.meses_instructor_sena || 0) || rec.metrics.senaHv,
    total_neto: 0
  };

  const allRecs = getCierreAvailableRecords();
  const peers = allRecs.filter((x) => x.nec_code === rec.nec_code).sort(compareEvalRecordsByMerit);
  const rankingTableHtml = peers.length
    ? `<h3>Posición en el Listado de Mérito (${escapeHtml(rec.nec_code)})</h3>
       <table border="1" cellpadding="5" cellspacing="0" style="width:100%; border-collapse:collapse; font-size:10pt; margin-bottom:12px;">
         <thead><tr style="background:#f1f5f9;"><th>Puesto</th><th>ID Inscripción</th><th>Aspirante</th><th>Veredicto</th><th>Versión</th></tr></thead>
         <tbody>${peers.map((p, i) => `<tr style="${p.key === rec.key ? "background:#dbeafe; font-weight:bold;" : ""}"><td>#${i + 1}${p.key === rec.key ? " (Evaluado en esta acta)" : ""}</td><td>${escapeHtml(p.id_inscripcion)}</td><td>${escapeHtml(p.nombre_aspirante)}</td><td>${escapeHtml(p.veredicto_final)}</td><td>v${p.version_revision}</td></tr>`).join("")}</tbody>
       </table>`
    : "";

  const eduTableHtml = snap && (snap.formacion_formal || []).length
    ? `<h3>1. Formación Formal</h3>
       <table border="1" cellpadding="6" cellspacing="0" style="width:100%; border-collapse:collapse; font-size:11pt;">
         <thead><tr style="background:#f1f5f9;"><th>Título</th><th>Institución</th><th>Nivel</th><th>Fecha Grado</th><th>NBC</th></tr></thead>
         <tbody>${snap.formacion_formal.map((f) => `<tr><td>${escapeHtml(f.titulo || "")}</td><td>${escapeHtml(f.institucion || "")}</td><td>${escapeHtml(f.nivel || "")}</td><td>${escapeHtml(f.fecha_grado || "")}</td><td>${escapeHtml(f.nbc_detected || "")}</td></tr>`).join("")}</tbody>
       </table>`
    : `<p><strong>Títulos registrados:</strong> ${escapeHtml(raw.titulos_academicos || "—")} · <strong>Fecha grado:</strong> ${escapeHtml(raw.fecha_grado_usada || "—")}</p>`;

  const expTableHtml = snap && (snap.experiencias || []).length
    ? `<h3>2. Depuración de Experiencias y Pertinencia</h3>
       <table border="1" cellpadding="6" cellspacing="0" style="width:100%; border-collapse:collapse; font-size:10.5pt;">
         <thead><tr style="background:#f1f5f9;"><th>Cargo / Entidad</th><th>Categoría</th><th>Periodo</th><th>Pre-grado</th><th>Post-grado</th><th>Neto</th><th>Pertinencia / Motivo</th></tr></thead>
         <tbody>${snap.experiencias.map((x) => `<tr><td><strong>${escapeHtml(x.titulo || "")}</strong><br><small>${escapeHtml(x.institucion || "")}</small></td><td>${escapeHtml(x.categoria || "")}</td><td>${escapeHtml(x.fecha_inicio || "")} a ${escapeHtml(x.fecha_fin || "")}</td><td>${Number(x.mesesPre || 0).toFixed(2)} m</td><td>${Number(x.mesesPost || 0).toFixed(2)} m</td><td><strong>${Number(x.mesesValidos || 0).toFixed(2)} m</strong></td><td>${x.isPertinent ? "PERTINENTE" : "EXCLUIDA"} — ${escapeHtml(x.pertReason || "")}</td></tr>`).join("")}</tbody>
       </table>`
    : "";

  const ganttBlockHtml = ganttSvgHtml
    ? `<h3>3. Línea de Tiempo y Diagrama de Gantt</h3><div style="overflow-x:auto; margin:10px 0;">${ganttSvgHtml}</div>`
    : "";

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>Acta de Verificación BanIn - ${escapeHtml(rec.id_inscripcion)}</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 28px; line-height: 1.45; }
  h1 { font-size: 16pt; margin: 0 0 4px; color: #04324d; }
  h3 { font-size: 11.5pt; margin: 16px 0 6px; color: #1e293b; }
  .meta { font-size: 10pt; color: #475569; margin-bottom: 14px; }
  .box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 12px; margin-bottom: 14px; }
  .verdict { display: inline-block; padding: 3px 10px; border-radius: 4px; font-weight: bold; background: #e2e8f0; }
  .sign-grid { display: flex; justify-content: space-between; margin-top: 44px; gap: 30px; }
  .sign-line { flex: 1; border-top: 1px solid #334155; padding-top: 6px; font-size: 10pt; text-align: center; }
  @media print { body { margin: 12px; } }
</style>
</head>
<body>
  <div style="font-size:9.5pt; font-weight:bold; color:#39a900; letter-spacing:0.5px;">SENA · BANCO DE INSTRUCTORES (BANIN) — ACTA DE VERIFICACIÓN DE HOJA DE VIDA</div>
  <h1>${escapeHtml(snap?.aspirante || rec.nombre_aspirante || "Postulado")}</h1>
  <div class="meta">
    <strong>Posición de mérito:</strong> #${rec.meritPos} de ${rec.meritTotalInNec} ·
    <strong>ID Inscripción:</strong> ${escapeHtml(rec.id_inscripcion)} ·
    <strong>Necesidad (NEC):</strong> ${escapeHtml(rec.codigo_nec)} ·
    <strong>Versión:</strong> v${rec.version_revision} ·
    <strong>Dictamen:</strong> <span class="verdict">${escapeHtml(verd)}</span><br/>
    <strong>Evaluador:</strong> ${escapeHtml(rec.evaluador || "—")} ·
    <strong>Fecha de registro:</strong> ${escapeHtml(rec.timestamp_evaluacion || "—")}
  </div>

  <div class="box">
    <strong>Resumen / Dictamen:</strong><br/>
    ${escapeHtml(snap?.motivo || raw.resumen_ejecutivo || raw.causal_no_cumple || "Sin resumen.")}
  </div>

  <div class="box" style="font-size:10pt;">
    <strong>Tiempos consolidados:</strong>
    Técnica neta: <strong>${Number(m.tecnico_neto || 0).toFixed(2)} m</strong> ·
    Docencia computada: <strong>${Number(m.docente_computado_neto || 0).toFixed(2)} m</strong> ·
    Instructor SENA: <strong>${Number(m.sena_neto || 0).toFixed(2)} m</strong> ·
    Total neto: <strong>${Number(m.total_neto || 0).toFixed(2)} m</strong>
  </div>

  ${rankingTableHtml}
  ${eduTableHtml}
  ${expTableHtml}
  ${ganttBlockHtml}

  <div class="sign-grid">
    <div class="sign-line"><strong>${escapeHtml(rec.evaluador || "Evaluador BanIn")}</strong><br/>Evaluador Responsable</div>
    <div class="sign-line"><strong>Verificación / Coordinación</strong><br/>Centro de Formación · SENA</div>
  </div>
  ${includePrintAuto ? "<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>" : ""}
</body>
</html>`;
}

function buildNecConsolidatedHtmlDocument(includePrintAuto = false) {
  const code = cierreState.selectedNecCode;
  const allRecs = getCierreAvailableRecords();
  const necObj = getNecCatalogSummaryList(allRecs).find((n) => n.codigo_nec === code);
  if (!necObj) return "";

  const rowsHtml = [];
  necObj.records.forEach((r, idx) => {
    const pos = idx + 1;
    const isCumple = r.veredicto_final === "CUMPLE";
    const isSeat = isCumple && necObj.contratos_requeridos > 0 && pos <= necObj.contratos_requeridos;
    const tecVal = Number(r.raw?.meses_tecnicos_validados || 0) || r.metrics.tecHv;
    const docVal = Number(r.raw?.meses_docentes_validados || 0) || r.metrics.docSenaHv;
    const senaVal = Number(r.raw?.meses_instructor_sena || 0) || r.metrics.senaHv;
    rowsHtml.push(`
      <tr style="${isSeat ? "background:#dcfce7;" : ""}">
        <td><strong>#${pos}</strong>${isSeat ? " (Cupo)" : ""}</td>
        <td>EVALUADO</td>
        <td>${escapeHtml(r.id_inscripcion)}</td>
        <td><strong>${escapeHtml(r.nombre_aspirante)}</strong></td>
        <td><strong>${escapeHtml(r.veredicto_final)}</strong></td>
        <td>${senaVal.toFixed(1)}m SENA / ${docVal.toFixed(1)}m Doc / ${tecVal.toFixed(1)}m Téc</td>
        <td>${escapeHtml(r.evaluador || "—")} (v${r.version_revision})</td>
        <td>${escapeHtml(r.raw?.resumen_ejecutivo || r.raw?.causal_no_cumple || "—")}</td>
      </tr>
    `);
  });

  if (necObj.pendientes_count > 0) {
    for (let p = 1; p <= necObj.pendientes_count; p++) {
      rowsHtml.push(`
        <tr style="background:#f8fafc; color:#64748b;">
          <td>#${necObj.evaluados_count + p}</td>
          <td>PENDIENTE</td>
          <td>—</td>
          <td>Postulado inscrito en corte pendiente de evaluación (${p} de ${necObj.pendientes_count})</td>
          <td>PENDIENTE</td>
          <td>—</td>
          <td>—</td>
          <td>Pendiente de evaluación en Valorar HV</td>
        </tr>
      `);
    }
  }

  const evaluatorSign = (typeof getEvaluatorSignature === "function") ? getEvaluatorSignature() : "Evaluador BanIn";

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>Acta Consolidada NEC - ${escapeHtml(necObj.codigo_nec)}</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 24px; line-height: 1.4; }
  h1 { font-size: 15pt; margin: 0 0 4px; color: #04324d; }
  .meta { font-size: 10pt; color: #475569; margin-bottom: 12px; }
  .kpi-bar { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; margin-bottom: 14px; font-size: 10pt; }
  table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
  th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; }
  .sign-grid { display: flex; justify-content: space-between; margin-top: 42px; gap: 30px; }
  .sign-line { flex: 1; border-top: 1px solid #334155; padding-top: 6px; font-size: 10pt; text-align: center; }
  @media print { body { margin: 10px; } }
</style>
</head>
<body>
  <div style="font-size:9.5pt; font-weight:bold; color:#39a900;">SENA · BANCO DE INSTRUCTORES (BANIN) — ACTA CONSOLIDADA DE NECESIDAD</div>
  <h1>${escapeHtml(necObj.codigo_nec)} · ${escapeHtml(necObj.programa_formacion || "")}</h1>
  <div class="meta">
    <strong>Proceso:</strong> ${escapeHtml(necObj.proceso_centro || "—")} ·
    <strong>Código CTA:</strong> ${escapeHtml(necObj.codigo_cta || "—")} ·
    <strong>Estado de cobertura:</strong> ${escapeHtml(necObj.estado)} ·
    <strong>Fecha emisión:</strong> ${new Date().toISOString().slice(0, 10)}
  </div>
  <div class="kpi-bar">
    <strong>Resumen de cobertura:</strong>
    Contratos requeridos: <strong>${necObj.contratos_requeridos}</strong> ·
    Inscritos en corte: <strong>${necObj.inscritos_corte}</strong> ·
    Evaluados: <strong>${necObj.evaluados_count}</strong>
    (Cumplen: <strong>${necObj.cumplen_count}</strong> / No cumplen: <strong>${necObj.no_cumplen_count}</strong>) ·
    Pendientes por evaluar: <strong>${necObj.pendientes_count}</strong>
  </div>
  <table>
    <thead>
      <tr>
        <th>Pos.</th>
        <th>Estado</th>
        <th>ID Inscripción</th>
        <th>Aspirante</th>
        <th>Veredicto</th>
        <th>Tiempos HV</th>
        <th>Evaluador</th>
        <th>Observación / Resumen</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml.join("") || `<tr><td colspan="8">Sin registros.</td></tr>`}
    </tbody>
  </table>
  <div class="sign-grid">
    <div class="sign-line"><strong>${escapeHtml(evaluatorSign)}</strong><br/>Evaluador / Comité Verificador</div>
    <div class="sign-line"><strong>Coordinación Académica / Misional</strong><br/>Centro de Formación · SENA</div>
  </div>
  ${includePrintAuto ? "<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>" : ""}
</body>
</html>`;
}

function exportActaPdf() {
  const html = buildActaHtmlDocument(true);
  if (!html) return;
  const win = window.open("", "_blank", "width=980,height=760");
  if (!win) {
    alert("Permite las ventanas emergentes en tu navegador para generar el Acta en PDF.");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

function exportActaWord() {
  const rec = cierreState.currentRecord;
  if (!rec) return;
  const html = buildActaHtmlDocument(false);
  const blob = new Blob(["\uFEFF" + html], { type: "application/msword;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeId = String(rec.id_inscripcion || "postulado").replace(/[^a-zA-Z0-9_-]/g, "_");
  a.href = url;
  a.download = `acta_banin_${safeId}_v${rec.version_revision}.doc`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportNecPdf() {
  const html = buildNecConsolidatedHtmlDocument(true);
  if (!html) return;
  const win = window.open("", "_blank", "width=1020,height=760");
  if (!win) {
    alert("Permite las ventanas emergentes en tu navegador para generar el Acta Consolidada en PDF.");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

function exportNecWord() {
  const code = cierreState.selectedNecCode;
  if (!code) return;
  const html = buildNecConsolidatedHtmlDocument(false);
  const blob = new Blob(["\uFEFF" + html], { type: "application/msword;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeCode = String(code).replace(/[^a-zA-Z0-9_-]/g, "_");
  a.href = url;
  a.download = `acta_consolidada_${safeCode}_${new Date().toISOString().slice(0, 10)}.doc`;
  a.click();
  URL.revokeObjectURL(url);
}

function initCierreModule() {
  $("btnCierreModeIndividual")?.addEventListener("click", () => switchCierreMode("individual"));
  $("btnCierreModeNec")?.addEventListener("click", () => switchCierreMode("nec"));

  $("cierreNecFilter")?.addEventListener("change", () => populateCierrePostuladoSelect(true));
  cierreBindBuscadorNec("cierreNecFilterBuscar", "cierreNecFilter");
  cierreBindBuscadorNec("cierreNecMasterBuscar", "cierreNecMasterSelect");
  $("cierrePostuladoSelect")?.addEventListener("change", (e) => selectCierrePostulado(e.target.value));
  $("cierreFiltroAuditoria")?.addEventListener("change", () => renderOpcionesCierre(cierreState.selectedKey));
  $("cierreBuscador")?.addEventListener("input", () => renderOpcionesCierre(cierreState.selectedKey));
  $("cierreBuscador")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const primero = $("cierrePostuladoSelect")?.querySelector("option[value]:not([value=''])");
    if (primero) { $("cierrePostuladoSelect").value = primero.value; selectCierrePostulado(primero.value); }
  });

  $("cierreNecStatusFilter")?.addEventListener("change", () => populateCierreNecConsolidadoSelect(true));
  $("cierreNecMasterSelect")?.addEventListener("change", (e) => {
    cierreState.selectedNecCode = e.target.value || "";
    renderCierreNecConsolidadoWorkspace();
  });

  $("btnCierreRefresh")?.addEventListener("click", async () => {
    cierreState.snapshotCache.clear();
    if (typeof syncFuentesVerdadFromSheets === "function") {
      await syncFuentesVerdadFromSheets();
    }
    if (cierreState.mode === "nec") {
      populateCierreNecConsolidadoSelect(true);
    } else {
      populateCierrePostuladoSelect(true);
    }
  });

  $("btnExportActaPdf")?.addEventListener("click", exportActaPdf);
  $("btnExportActaWord")?.addEventListener("click", exportActaWord);
  $("btnExportNecPdf")?.addEventListener("click", exportNecPdf);
  $("btnExportNecWord")?.addEventListener("click", exportNecWord);
}

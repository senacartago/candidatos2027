// =========================================================================
// RENDERIZADO DE TABLA DE ASPIRANTES, ORDEN DE MÉRITO E INSPECTOR INDIVIDUAL
// =========================================================================
function compareCandidatesByMerit(a, b) {
  const rankStatus = (st) => {
    if (st === "CUMPLE") return 1;
    if (st === "VERIFICAR NBC") return 2;
    if (st === "NO CUMPLE") return 3;
    return 4;
  };
  const ra = rankStatus(a.eval?.status);
  const rb = rankStatus(b.eval?.status);
  if (ra !== rb) return ra - rb;
  if ((b.eval?.mSenaNeto || 0) !== (a.eval?.mSenaNeto || 0)) return (b.eval?.mSenaNeto || 0) - (a.eval?.mSenaNeto || 0);
  if ((b.eval?.mDocSenaNeto || 0) !== (a.eval?.mDocSenaNeto || 0)) return (b.eval?.mDocSenaNeto || 0) - (a.eval?.mDocSenaNeto || 0);
  return (b.eval?.mTecNeto || 0) - (a.eval?.mTecNeto || 0);
}

function recalculateAndRenderAll() {
  state.candidates.forEach((c) => { c.eval = evaluateCandidate(c); });
  state.candidates.sort(compareCandidatesByMerit);

  const total = state.candidates.length;
  const cumplen = state.candidates.filter((c) => c.eval.status === "CUMPLE").length;
  const verificar = state.candidates.filter((c) => c.eval.status === "VERIFICAR NBC").length;
  const noCumplen = state.candidates.filter((c) => c.eval.status === "NO CUMPLE").length;
  const sinPerfil = state.candidates.filter((c) => c.eval.status === "SIN PERFIL" || c.eval.status === "OTRO PERFIL").length;

  if ($("kpiTotal")) $("kpiTotal").textContent = total;
  if ($("kpiCumplen")) $("kpiCumplen").textContent = cumplen;
  if ($("kpiVerificarNBC")) $("kpiVerificarNBC").textContent = verificar;
  if ($("kpiNoCumplen")) $("kpiNoCumplen").textContent = noCumplen;
  if ($("kpiSinPerfil")) $("kpiSinPerfil").textContent = sinPerfil;

  const readOnly = isReadOnlyRole();
  if ($("btnAuditBatchAI")) $("btnAuditBatchAI").disabled = readOnly || total === 0;
  if ($("btnExportDatos")) $("btnExportDatos").disabled = !state.aiAuditExecuted || total === 0;
  if ($("btnExportCSV")) $("btnExportCSV").disabled = total === 0;
  if ($("btnClearAll")) $("btnClearAll").disabled = total === 0;

  const banner = $("missingProfileBanner");
  if (banner) {
    if (sinPerfil > 0) {
      banner.classList.remove("hidden");
      $("missingProfileText").innerHTML = `<strong>Atención:</strong> Hay <strong>${sinPerfil}</strong> archivo(s) sin perfil instructor o de otra necesidad en el lote.`;
    } else {
      banner.classList.add("hidden");
    }
  }

  if (state.aiAuditExecuted && total > 0 && !readOnly) {
    const toast = $("batchReadyToast");
    if (toast) {
      toast.classList.remove("hidden");
      $("batchReadySummary").textContent = `${total} postulación(es) evaluadas (${cumplen} CUMPLE · ${noCumplen + verificar} NO CUMPLE/PEND) listas para Google Sheets.`;
    }
  }

  renderCandidateTable();
  renderSelectedCandidateDetail();
  if (typeof renderFvEvaluaciones === "function") renderFvEvaluaciones();
}

function renderCandidateTable() {
  const tbody = $("tbodyCandidates");
  if (!tbody) return;
  const q = normalizeText($("searchInput")?.value || "");
  const filtered = state.candidates.filter((c) => {
    if (!q) return true;
    return normalizeText(`${c.aspirante} ${c.id_postulacion} ${c.documento}`).includes(q);
  });

  if ($("countListLabel")) $("countListLabel").textContent = filtered.length;

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:28px;">No hay aspirantes para mostrar.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((c, idx) => {
    const ev = c.eval;
    const isSel = c.uid === state.selectedUid;
    const stCls = ev.status === "CUMPLE" ? "badge-success" : ev.status === "VERIFICAR NBC" ? "badge-educacion" : ev.status === "NO CUMPLE" ? "badge-danger" : "badge-warning";
    const tit = ev.habilitante ? ev.habilitante.titulo : "Sin título superior";
    return `
      <tr class="cand-row ${isSel ? "selected-row" : ""}" data-uid="${escapeHtml(c.uid)}" style="cursor:pointer;">
        <td><strong>${idx + 1}</strong></td>
        <td>
          <div style="font-weight:700;">${escapeHtml(c.aspirante)}</div>
          <div style="font-size:0.74rem; color:var(--text-muted);">${escapeHtml(c.id_postulacion)} ${c.necesidad ? "· " + escapeHtml(c.necesidad) : ""}</div>
        </td>
        <td>
          <div style="font-size:0.8rem; font-weight:600;">${escapeHtml(tit.slice(0, 48))}</div>
          <div style="font-size:0.72rem; color:var(--text-muted);">${escapeHtml(ev.nbcAnalysis.status)}</div>
        </td>
        <td style="font-size:0.78rem;">
          <strong>${ev.mSenaNeto.toFixed(1)}m</strong> · ${ev.mDocSenaNeto.toFixed(1)}m · ${ev.mTecNeto.toFixed(1)}m
        </td>
        <td><span class="badge ${stCls}">${escapeHtml(ev.status)}</span></td>
        <td><button type="button" class="btn btn-xs btn-danger btn-remove-cand" data-uid="${escapeHtml(c.uid)}" title="Quitar">✕</button></td>
      </tr>`;
  }).join("");

  tbody.querySelectorAll(".cand-row").forEach((tr) => {
    tr.addEventListener("click", (e) => {
      if (e.target.closest(".btn-remove-cand")) return;
      state.selectedUid = tr.dataset.uid;
      const ws = $("inspectorWorkspace");
      const acc = $("inspectorAccordion");
      if (ws) ws.classList.remove("hidden");
      if (acc) { acc.classList.remove("hidden"); acc.setAttribute("open", ""); }
      renderCandidateTable();
      renderSelectedCandidateDetail();
    });
  });

  tbody.querySelectorAll(".btn-remove-cand").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const uid = btn.dataset.uid;
      state.candidates = state.candidates.filter((c) => c.uid !== uid);
      if (state.selectedUid === uid) state.selectedUid = state.candidates[0]?.uid || null;
      recalculateAndRenderAll();
    });
  });
}

function renderSelectedCandidateDetail() {
  const cand = state.candidates.find((c) => c.uid === state.selectedUid);
  const emptyEl = $("emptyDetailState");
  const activeEl = $("activeDetailState");
  const expCard = $("experiencesAccordionCard");

  if (!cand || !cand.eval) {
    if (emptyEl) emptyEl.classList.remove("hidden");
    if (activeEl) activeEl.classList.add("hidden");
    if (expCard) expCard.classList.add("hidden");
    if ($("selectedBadge")) $("selectedBadge").textContent = "Ninguno seleccionado";
    return;
  }

  if (emptyEl) emptyEl.classList.add("hidden");
  if (activeEl) activeEl.classList.remove("hidden");
  if (expCard) expCard.classList.remove("hidden");

  const ev = cand.eval;
  const readOnly = isReadOnlyRole();
  if ($("selectedBadge")) $("selectedBadge").textContent = cand.aspirante;
  if ($("detNombre")) $("detNombre").textContent = `${cand.aspirante} (${cand.id_postulacion})`;
  if ($("detSub")) $("detSub").textContent = `Necesidad: ${cand.necesidad || "N/D"} · Corte: ${ev.effectiveCutoffStr} · Grado habilitante: ${ev.habilitante ? ev.habilitante.fecha_grado : "N/A"}`;

  const stCls = ev.status === "CUMPLE" ? "badge-success" : ev.status === "VERIFICAR NBC" ? "badge-educacion" : ev.status === "NO CUMPLE" ? "badge-danger" : "badge-warning";
  if ($("detVerdictBadge")) $("detVerdictBadge").innerHTML = `<span class="badge ${stCls}" style="font-size:0.82rem;">${escapeHtml(ev.status)}</span>`;
  if ($("detMotivo")) $("detMotivo").textContent = ev.motivo;

  // Panel de títulos y control manual NBC
  const nbcPanel = $("detNbcPanel");
  if (nbcPanel) {
    if (!cand.formacion_formal.length) {
      nbcPanel.innerHTML = `<div style="font-size:0.78rem; color:var(--danger);">No se detectaron títulos de educación superior en la hoja de vida.</div>`;
    } else {
      nbcPanel.innerHTML = cand.formacion_formal.map((deg) => {
        const isHab = ev.habilitante && ev.habilitante.id === deg.id;
        const ovBtns = readOnly ? "" : `
          <div style="display:flex; gap:4px; margin-top:4px;">
            <button type="button" class="btn btn-xs ${deg.manualNbcOverride === "COINCIDE" ? "btn-success" : ""} btn-nbc-ov" data-deg-id="${escapeHtml(deg.id)}" data-val="COINCIDE">Validar NBC</button>
            <button type="button" class="btn btn-xs ${deg.manualNbcOverride === "NO_COINCIDE" ? "btn-danger" : ""} btn-nbc-ov" data-deg-id="${escapeHtml(deg.id)}" data-val="NO_COINCIDE">Rechazar NBC</button>
            ${deg.manualNbcOverride ? `<button type="button" class="btn btn-xs btn-nbc-ov" data-deg-id="${escapeHtml(deg.id)}" data-val="">Auto</button>` : ""}
          </div>`;
        return `
          <div style="padding:8px 10px; border-radius:8px; background:var(--surface-2); margin-top:6px; border-left:3px solid ${isHab ? "var(--educacion)" : "var(--border-subtle)"};">
            <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
              <strong>${escapeHtml(deg.titulo)} ${isHab ? '<span class="badge badge-educacion">Habilitante</span>' : ""}</strong>
              <span style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(deg.nivel)} · Grado: ${escapeHtml(deg.fecha_grado || "Sin fecha")}</span>
            </div>
            <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(deg.institucion)} ${deg.aiNbcReason ? "· IA: " + escapeHtml(deg.aiNbcReason) : ""}</div>
            ${ovBtns}
          </div>`;
      }).join("");

      nbcPanel.querySelectorAll(".btn-nbc-ov").forEach((btn) => {
        btn.addEventListener("click", () => {
          const deg = cand.formacion_formal.find((f) => f.id === btn.dataset.degId);
          if (deg) {
            deg.manualNbcOverride = btn.dataset.val || null;
            recalculateAndRenderAll();
          }
        });
      });
    }
  }

  // Métricas en 4 columnas
  if ($("detMetrics")) {
    const hab = ev.habilitante;
    const lic = ev.licenciado || { active: false, auto: false, source: "automatico" };
    const chip = (txt, cls) => `<span class="badge ${cls}">${txt}</span>`;
    const licTxt = lic.source === "manual" ? "Licenciado (manual)" : "Licenciado (automático)";
    $("detMetrics").innerHTML = `
      <div class="kpi-box"><div class="lbl">Exp. Técnica</div><div class="val" style="color:var(--tecnica)">${ev.mTecNeto.toFixed(2)} m</div>${lic.active ? chip("Oficio + licenciado", "badge-educacion") : `<div style="font-size:0.72rem; color:var(--text-muted);">Oficio</div>`}</div>
      <div class="kpi-box"><div class="lbl">Instructor SENA</div><div class="val" style="color:var(--sena)">${ev.mSenaNeto.toFixed(2)} m</div></div>
      <div class="kpi-box"><div class="lbl">Exp. Docente</div><div class="val" style="color:var(--docente)">${ev.mDocExternaNeto.toFixed(2)} m</div><div style="font-size:0.72rem; color:var(--text-muted);">docencia externa al SENA</div>${lic.active ? `<div style="margin-top:4px;">${chip("Post-grado", "badge-neutral")}</div>` : ""}</div>
      <div class="kpi-box"><div class="lbl">Título habilitante</div><div class="val" style="font-size:0.95rem; color:var(--primary)">${hab ? escapeHtml(hab.institucion || "Sin institución") : "Sin título"}</div><div style="font-size:0.72rem; color:var(--text-muted);">Certificado de grado: ${hab ? escapeHtml(hab.fecha_grado || "Sin fecha") : "—"}</div><div style="font-size:0.72rem; color:var(--text-muted); margin-top:4px;">${escapeHtml(ev.habilitanteMotivo || "")}</div>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-top:6px;">${lic.active ? chip(licTxt, "badge-educacion") : ""}<button type="button" class="btn btn-xs" id="btnToggleLicenciado">${lic.active ? "Desactivar licenciado" : "Marcar licenciado"}</button></div>
      </div>
    `;
  }

  renderGanttSVG(cand);
  const badgePre = $("ganttBadgePre");
  if (badgePre) {
    const nPre = cand.eval.allowCrossTecDoc ? cand.eval.partitionedExps.filter((x) => x.categoria !== "tecnica" && x.mesesPre > 0).length : 0;
    badgePre.textContent = `Excluido pre-grado: ${nPre}`;
    badgePre.classList.toggle("hidden", nPre === 0);
  }
  const corteEl = $("ganttCorteFecha");
  if (corteEl) corteEl.textContent = cand.eval.gradDate ? `Corte de grado: ${formatDateISO(cand.eval.gradDate)}` : "";

  // Tabla de experiencias
  if (typeof window.ajusteAbiertoId === "undefined") window.ajusteAbiertoId = null;
  if ($("expCountLabel")) $("expCountLabel").textContent = ev.partitionedExps.length;
  const tbodyExp = $("tbodyDetailItems");
  if (tbodyExp) {
    const fmtM = (v) => `${Number(v || 0).toFixed(2)} m`;
    tbodyExp.innerHTML = ev.partitionedExps.map((x) => {
      const catTag = x.categoria === "tecnica" ? "Técnica" : x.categoria === "instructor_sena" ? "SENA" : "Docente";
      const esAjustada = x.manualPertinente === true || x.manualPertinente === false;
      const estado = x.isPertinent ? "Pertinente" : (x.pertSource === "duplicado" ? "Posible duplicado" : "Excluida");
      const colorEstado = x.isPertinent ? "#15803d" : "#b91c1c";
      const ajusteMeta = esAjustada
        ? `<div style="font-size:0.72rem; color:var(--text-muted); margin-top:3px;">Ajuste manual · automático: ${fmtM(x.mesesAuto)}${typeof x.manualMeses === "number" ? ` · manual: ${fmtM(x.manualMeses)}` : ""}</div>`
        : "";
      const acciones = readOnly ? "" : `
            <div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:4px;">
              <button type="button" class="btn btn-xs btn-ajustar" data-exp-id="${escapeHtml(x.id)}">Ajustar</button>
              ${esAjustada ? `<button type="button" class="btn btn-xs btn-quitar-ajuste" data-exp-id="${escapeHtml(x.id)}">Quitar ajuste</button>` : ""}
            </div>`;
      const fila = `
        <tr>
          <td><span class="badge badge-neutral">${catTag}</span></td>
          <td>
            <strong>${escapeHtml(x.titulo)}</strong>
            <div style="font-size:0.74rem; color:var(--text-muted);">${escapeHtml(x.institucion)}</div>
          </td>
          <td style="font-size:0.76rem;">${escapeHtml(x.fecha_inicio)} → ${escapeHtml(x.fecha_fin || (x.actual ? "Actual" : ""))}</td>
          <td style="font-size:0.76rem;">${x.mesesPre > 0 ? x.mesesPre.toFixed(2) + " m" : "0.00 m"}</td>
          <td style="font-size:0.75rem;">
            <strong style="color:${colorEstado};">${estado}</strong>
            <div style="color:var(--text-muted); margin-top:3px;">${escapeHtml(x.pertReason)}</div>
            ${ajusteMeta}${acciones}
          </td>
          <td><strong>${x.mesesValidos.toFixed(2)} m</strong></td>
        </tr>`;
      if (readOnly || window.ajusteAbiertoId !== x.id) return fila;
      return fila + `
        <tr class="fila-ajuste"><td colspan="6" style="background:var(--surface-alt, #f8fafc);">
          <div style="display:grid; grid-template-columns:170px 170px 1fr; gap:10px; align-items:start;">
            <label style="font-size:0.76rem;">Criterio
              <select class="aj-criterio" style="width:100%;"><option value="si">Pertinente</option><option value="no">No pertinente</option></select>
            </label>
            <label style="font-size:0.76rem;">Meses manuales
              <input type="number" class="aj-meses" min="0" step="0.01" placeholder="Automático: ${Number(x.mesesAuto || 0).toFixed(2)}" style="width:100%;">
            </label>
            <label style="font-size:0.76rem;">Justificación (obligatoria)
              <textarea class="aj-just" rows="2" style="width:100%;"></textarea>
            </label>
          </div>
          <div style="display:flex; gap:6px; align-items:center; margin-top:8px;">
            <button type="button" class="btn btn-xs btn-primary btn-aj-guardar" data-exp-id="${escapeHtml(x.id)}">Guardar ajuste</button>
            <button type="button" class="btn btn-xs btn-aj-cancelar">Cancelar</button>
            <span class="aj-error" style="color:#b91c1c; font-size:0.76rem;"></span>
          </div>
        </td></tr>`;
    }).join("");

    // Rellenar el editor abierto con los valores actuales de la experiencia.
    const abierto = ev.partitionedExps.find((pe) => pe.id === window.ajusteAbiertoId);
    const editor = tbodyExp.querySelector(".fila-ajuste");
    if (abierto && editor) {
      editor.querySelector(".aj-criterio").value = abierto.isPertinent ? "si" : "no";
      editor.querySelector(".aj-meses").value = typeof abierto.manualMeses === "number" ? String(abierto.manualMeses) : "";
      editor.querySelector(".aj-just").value = abierto.manualJustificacion || "";
    }

    tbodyExp.querySelectorAll(".btn-ajustar").forEach((btn) => {
      btn.addEventListener("click", () => { window.ajusteAbiertoId = btn.dataset.expId; recalculateAndRenderAll(); });
    });
    tbodyExp.querySelectorAll(".btn-aj-cancelar").forEach((btn) => {
      btn.addEventListener("click", () => { window.ajusteAbiertoId = null; recalculateAndRenderAll(); });
    });
    tbodyExp.querySelectorAll(".btn-quitar-ajuste").forEach((btn) => {
      btn.addEventListener("click", () => {
        const exp = cand.experiencias.find((e) => e.id === btn.dataset.expId);
        if (!exp) return;
        exp.manualPertinente = null; exp.manualMeses = null; exp.manualJustificacion = ""; exp.manualFecha = "";
        window.ajusteAbiertoId = null;
        recalculateAndRenderAll();
      });
    });
    tbodyExp.querySelectorAll(".btn-aj-guardar").forEach((btn) => {
      btn.addEventListener("click", () => {
        const fila = btn.closest("tr");
        const errEl = fila.querySelector(".aj-error");
        const criterio = fila.querySelector(".aj-criterio").value;
        const mesesRaw = fila.querySelector(".aj-meses").value.trim();
        const just = fila.querySelector(".aj-just").value.trim();
        if (!just) { errEl.textContent = "La justificación es obligatoria."; return; }
        let meses = null;
        if (criterio === "si" && mesesRaw !== "") {
          meses = Number(mesesRaw.replace(",", "."));
          if (!Number.isFinite(meses) || meses < 0) { errEl.textContent = "Los meses deben ser un número mayor o igual a 0."; return; }
          meses = Math.round(meses * 100) / 100;
        }
        const exp = cand.experiencias.find((e) => e.id === btn.dataset.expId);
        if (!exp) return;
        exp.manualPertinente = criterio === "si";
        exp.manualMeses = meses;
        exp.manualJustificacion = just;
        exp.manualFecha = new Date().toISOString();
        window.ajusteAbiertoId = null;
        recalculateAndRenderAll();
      });
    });
  }
}


// Sincronizar banner de control de versiones al cargar o modificar lote
(function hookVersionBanner() {
  if (typeof recalculateAndRenderAll === "function") {
    const _origRecalc = recalculateAndRenderAll;
    recalculateAndRenderAll = function() {
      _origRecalc.apply(this, arguments);
      if (typeof updateVersionControlBannerForBatch === "function") {
        updateVersionControlBannerForBatch();
      }
    };
  }
})();

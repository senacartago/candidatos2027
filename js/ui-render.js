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
    $("detMetrics").innerHTML = `
      <div class="kpi-box"><div class="lbl">Exp. Técnica Post-Grado</div><div class="val" style="color:var(--tecnica)">${ev.mTecNeto.toFixed(2)} m</div></div>
      <div class="kpi-box"><div class="lbl">Exp. Docente + SENA</div><div class="val" style="color:var(--docente)">${ev.mDocNeto.toFixed(2)} m</div></div>
      <div class="kpi-box"><div class="lbl">Instructor SENA</div><div class="val" style="color:var(--sena)">${ev.mSenaNeto.toFixed(2)} m</div></div>
      <div class="kpi-box"><div class="lbl">Total Neto Consolidado</div><div class="val" style="color:var(--primary)">${ev.mTotalNeto.toFixed(2)} m</div></div>
    `;
  }

  renderGanttSVG(cand);

  // Tabla de experiencias
  if ($("expCountLabel")) $("expCountLabel").textContent = ev.partitionedExps.length;
  const tbodyExp = $("tbodyDetailItems");
  if (tbodyExp) {
    tbodyExp.innerHTML = ev.partitionedExps.map((x) => {
      const catTag = x.categoria === "tecnica" ? "Técnica" : x.categoria === "instructor_sena" ? "SENA" : "Docente";
      const toggleBtn = readOnly || x.isPreOnly ? "" : `
        <button type="button" class="btn btn-xs ${x.isPertinent ? "btn-success" : "btn-danger"} btn-toggle-pert" data-exp-id="${escapeHtml(x.id)}">
          ${x.isPertinent ? "Pertinente" : "Excluida"}
        </button>`;
      return `
        <tr>
          <td><span class="badge badge-neutral">${catTag}</span></td>
          <td>
            <strong>${escapeHtml(x.titulo)}</strong>
            <div style="font-size:0.74rem; color:var(--text-muted);">${escapeHtml(x.institucion)}</div>
          </td>
          <td style="font-size:0.76rem;">${escapeHtml(x.fecha_inicio)} → ${escapeHtml(x.fecha_fin || (x.actual ? "Actual" : ""))}</td>
          <td style="font-size:0.76rem;">${x.mesesPre > 0 ? x.mesesPre.toFixed(2) + " m" : "0.00 m"}</td>
          <td style="font-size:0.75rem;">
            ${toggleBtn}
            <div style="color:var(--text-muted); margin-top:3px;">${escapeHtml(x.pertReason)}</div>
          </td>
          <td><strong>${x.mesesValidos.toFixed(2)} m</strong></td>
        </tr>`;
    }).join("");

    tbodyExp.querySelectorAll(".btn-toggle-pert").forEach((btn) => {
      btn.addEventListener("click", () => {
        const exp = cand.experiencias.find((e) => e.id === btn.dataset.expId);
        const pExp = ev.partitionedExps.find((pe) => pe.id === btn.dataset.expId);
        if (exp && pExp) {
          exp.manualPertinente = !pExp.isPertinent;
          recalculateAndRenderAll();
        }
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

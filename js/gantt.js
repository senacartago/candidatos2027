// Generador SVG del Gantt
function renderGanttSVG(cand, opts = {}) {
  const targetId = opts.containerId || "ganttContainer";
  const interactiveOverlaps = opts.interactiveOverlaps !== false;
  const container = $(targetId);
  if (!container) return;
  const ev = cand.eval;
  const rows = [];

  cand.formacion_formal.forEach((f) => {
    const d = parseDateSafe(f.fecha_grado);
    if (d) {
      rows.push({ tipo: "educacion", label: `[Grado] ${f.titulo}`, sub: f.institucion, isMilestone: true, milestoneDate: d, segments: [] });
    }
  });

  const validPostIntervals = [], allIntervals = [];

  [...ev.partitionedExps]
    .sort((a, b) => (a.fecha_inicio || "").localeCompare(b.fecha_inicio || ""))
    .forEach((x) => {
      const segments = [];
      if (x.preSeg) {
        segments.push({ start: x.preSeg.start, end: x.preSeg.end, isPre: true, meses: x.mesesPre });
        allIntervals.push({ start: x.preSeg.start, end: x.preSeg.end, label: `${x.titulo} (Pre)`, categoria: x.categoria });
      }
      if (x.postSeg && x.isPertinent) {
        allIntervals.push({ start: x.postSeg.start, end: x.postSeg.end, label: x.titulo, categoria: x.categoria });
      }
      if (x.isPertinent && x.postSegments && x.postSegments.length) {
        x.postSegments.forEach((seg) => {
          const m = calcMonths(seg.start, seg.end);
          if (m > 0) {
            segments.push({ start: seg.start, end: seg.end, isPre: false, meses: m });
            validPostIntervals.push({ start: seg.start, end: seg.end });
          }
        });
      } else if (!x.isPertinent && x.postSeg) {
        segments.push({ start: x.postSeg.start, end: x.postSeg.end, isPre: true, meses: x.mesesPost });
      }
      if (segments.length > 0) {
        rows.push({
          tipo: x.categoria, label: x.titulo,
          sub: !x.isPertinent ? `${x.institucion} · Excluido (${x.pertSource === "ia_out" ? "IA" : "Manual"})` : `${x.institucion} · ${x.mesesValidos.toFixed(2)} m netos`,
          isMilestone: false, excludedPreOnly: x.mesesValidos === 0, segments
        });
      }
    });

  if (!rows.length) {
    container.innerHTML = `<div style="padding:20px; color:var(--text-muted);">No hay fechas válidas para dibujar el Gantt.</div>`;
    if ($("overlapAccordion")) { $("overlapAccordion").classList.add("hidden"); $("overlapAccordion").removeAttribute("open"); }
    $("overlapSummaryBox").classList.add("hidden");
    return;
  }

  const splitParalelo = true; // Solapes solo entre misma naturaleza, siempre.
  const overlapWindows = splitParalelo
    ? [
        ...computeOverlapWindows(allIntervals.filter((t) => t.categoria === "tecnica")),
        ...computeOverlapWindows(allIntervals.filter((t) => t.categoria !== "tecnica"))
      ]
    : computeOverlapWindows(allIntervals);
  const netMergedBlocks = mergeIntervalsList(validPostIntervals);
  const totalNetMonths = +netMergedBlocks.reduce((acc, b) => acc + b.meses, 0).toFixed(2);
  const allowCrossGantt = (opts.allowCross !== undefined)
    ? Boolean(opts.allowCross)
    : Boolean(cand.eval && cand.eval.allowCrossTecDoc);

  rows.push({
    tipo: "neto_consolidado",
    label: allowCrossGantt ? "TIEMPO EFECTIVO (CRUCE PERMITIDO)" : "TIEMPO NETO CONSOLIDADO",
    sub: allowCrossGantt
      ? `Suma independiente: ${ev.mTotalNeto.toFixed(2)} m (Téc ${ev.mTecNeto.toFixed(1)}m + Doc ${ev.mDocNeto.toFixed(1)}m)`
      : `Sin traslape: ${totalNetMonths.toFixed(2)} m (${netMergedBlocks.length} tramo(s))`,
    isMilestone: false, isNetSummary: true,
    segments: netMergedBlocks.map((b) => ({ start: b.start, end: b.end, isPre: false, meses: b.meses }))
  });

  const allDates = [];
  rows.forEach((r) => {
    if (r.isMilestone && r.milestoneDate) allDates.push(r.milestoneDate.getTime());
    r.segments.forEach((s) => allDates.push(s.start.getTime(), s.end.getTime()));
  });

  let minTime = Math.min(...allDates), maxTime = Math.max(...allDates);
  if (minTime === maxTime) { minTime -= 1.5e10; maxTime += 1.5e10; }
  const startYear = new Date(minTime).getFullYear(), endYear = new Date(maxTime).getFullYear() + 1;
  const t0 = new Date(`${startYear}-01-01T00:00:00`).getTime();
  const t1 = new Date(`${endYear}-01-01T00:00:00`).getTime();
  const span = t1 - t0;

  const labelWidth = 290, chartWidth = 680, totalWidth = labelWidth + chartWidth + 24, rowHeight = 44, topMargin = 34;
  const totalHeight = topMargin + rows.length * rowHeight + 20;

  const isDark = document.body.classList.contains("dark");
  const textColor = isDark ? "#f1f5f9" : "#0f172a";
  const mutedColor = isDark ? "#94a3b8" : "#64748b";
  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
  const redLineColor = isDark ? "#f87171" : "#dc2626";
  const primaryColor = isDark ? "#3b82f6" : "#2563eb";
  const warningColor = isDark ? "#fbbf24" : "#d97706";
  const colors = {
    educacion: isDark ? "#a78bfa" : "#7c3aed",
    tecnica: isDark ? "#38bdf8" : "#0284c7",
    docencia: isDark ? "#10b981" : "#059669",
    instructor_sena: isDark ? "#4ade80" : "#39a900",
    neto_consolidado: primaryColor
  };

  const xPos = (dateObj) => labelWidth + ((dateObj.getTime() - t0) / span) * chartWidth;

  let svg = `<svg width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}" xmlns="http://www.w3.org/2000/svg" style="font-family: -apple-system, sans-serif;">
    <defs>
      <pattern id="hatchPre" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="6" stroke="${mutedColor}" stroke-width="2" stroke-opacity="0.45" />
      </pattern>
      <pattern id="hatchOverlap" width="8" height="8" patternTransform="rotate(-45 0 0)" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="8" stroke="${warningColor}" stroke-width="2" stroke-opacity="0.32" />
      </pattern>
    </defs>`;

  const chartBodyHeight = (rows.length - 1) * rowHeight;
  overlapWindows.forEach((ov) => {
    const ox1 = xPos(ov.start), ox2 = Math.max(ox1 + 4, xPos(ov.end)), ow = ox2 - ox1;
    svg += `<rect x="${ox1}" y="${topMargin}" width="${ow}" height="${chartBodyHeight}" fill="url(#hatchOverlap)" />`;
    svg += `<rect x="${ox1}" y="${topMargin}" width="${ow}" height="${chartBodyHeight}" fill="${warningColor}" fill-opacity="0.1" stroke="${warningColor}" stroke-width="1" stroke-dasharray="3,2" />`;
  });

  const stepYear = endYear - startYear > 18 ? 2 : 1;
  for (let y = startYear; y <= endYear; y += stepYear) {
    const x = xPos(new Date(`${y}-01-01T00:00:00`));
    svg += `<line x1="${x}" y1="${topMargin - 8}" x2="${x}" y2="${totalHeight - 10}" stroke="${gridColor}" stroke-width="1" />`;
    if (y < endYear) svg += `<text x="${x + 4}" y="${topMargin - 13}" fill="${mutedColor}" font-size="10.5">${y}</text>`;
  }

  rows.forEach((row, idx) => {
    const y = topMargin + idx * rowHeight;
    const color = colors[row.tipo] || colors.tecnica;
    if (row.isNetSummary) {
      svg += `<rect x="0" y="${y}" width="${totalWidth}" height="${rowHeight}" fill="${primaryColor}" fill-opacity="0.09" />`;
      svg += `<line x1="0" y1="${y}" x2="${totalWidth}" y2="${y}" stroke="${primaryColor}" stroke-width="1.5" />`;
    }
    svg += `<line x1="0" y1="${y + rowHeight}" x2="${totalWidth}" y2="${y + rowHeight}" stroke="${gridColor}" stroke-width="1" />`;
    svg += `<text x="8" y="${y + 17}" fill="${row.isNetSummary ? primaryColor : row.excludedPreOnly ? mutedColor : textColor}" font-size="11.5" font-weight="${row.isNetSummary ? "800" : "700"}">${escapeHtml(row.label.slice(0, 36))}</text>`;
    svg += `<text x="8" y="${y + 32}" fill="${mutedColor}" font-size="10">${escapeHtml(row.sub.slice(0, 46))}</text>`;

    if (row.isMilestone) {
      const cx = xPos(row.milestoneDate), cy = y + rowHeight / 2;
      svg += `<polygon points="${cx},${cy - 7} ${cx + 7},${cy} ${cx},${cy + 7} ${cx - 7},${cy}" fill="${color}" />`;
      svg += `<text x="${cx + 10}" y="${cy + 4}" fill="${color}" font-size="10.5" font-weight="700">${formatDateISO(row.milestoneDate)}</text>`;
    } else {
      row.segments.forEach((seg) => {
        const x1 = xPos(seg.start), x2 = Math.max(x1 + 5, xPos(seg.end)), w = x2 - x1;
        if (row.isNetSummary) {
          svg += `<rect x="${x1}" y="${y + 10}" width="${w}" height="22" rx="5" fill="${primaryColor}" opacity="0.95" />`;
          if (w >= 34) svg += `<text x="${x1 + w / 2}" y="${y + 25}" fill="#fff" font-size="10" font-weight="800" text-anchor="middle">${seg.meses.toFixed(1)}m</text>`;
        } else if (seg.isPre) {
          svg += `<rect x="${x1}" y="${y + 12}" width="${w}" height="18" rx="4" fill="url(#hatchPre)" stroke="${mutedColor}" stroke-width="1" stroke-dasharray="3,2" />`;
        } else {
          svg += `<rect x="${x1}" y="${y + 12}" width="${w}" height="18" rx="4" fill="${color}" opacity="0.92" />`;
          if (w >= 36) svg += `<text x="${x1 + w / 2}" y="${y + 25}" fill="#fff" font-size="9.5" font-weight="700" text-anchor="middle">${seg.meses.toFixed(1)}m</text>`;
        }
      });
    }
  });

  if (ev.gradDate && ev.gradDate.getTime() >= t0 && ev.gradDate.getTime() <= t1) {
    const gx = xPos(ev.gradDate);
    svg += `<line x1="${gx}" y1="${topMargin - 10}" x2="${gx}" y2="${totalHeight - 8}" stroke="${redLineColor}" stroke-width="2" stroke-dasharray="5,4" />`;
    // La fecha del corte se muestra junto al título del Gantt (fuera del eje, para no chocar con los años).
  }

  svg += `</svg>`;
  container.innerHTML = svg;

  if (!interactiveOverlaps) return;

  const ovBox = $("overlapSummaryBox");
  const ovAcc = $("overlapAccordion");
  const ovTitle = $("overlapAccordionTitle");
  const postOverlaps = ev.overlapWindows || [];
  const readOnly = isReadOnlyRole();

  if (postOverlaps.length > 0) {
    if (ovAcc) ovAcc.classList.remove("hidden");
    if (ovTitle) ovTitle.textContent = `⚠️ Resolución de Evidencias Solapadas (${postOverlaps.length} cruce(s) post-grado)`;
    ovBox.classList.remove("hidden");

    const cardsHtml = postOverlaps.map((ov, idx) => {
      const mode = ov.resolution.mode;
      const chosenId = ov.resolution.chosenId || (ov.items[0] ? ov.items[0].id : "");
      const optionsHtml = ov.items.map((it) => {
        const catTag = it.categoria === "tecnica" ? "Téc" : it.categoria === "instructor_sena" ? "SENA" : "Doc";
        return `<option value="${escapeHtml(it.id)}" ${it.id === chosenId ? "selected" : ""}>[${catTag}] ${escapeHtml(it.label.slice(0, 42))}</option>`;
      }).join("");

      const chosenItem = ov.items.find((it) => it.id === chosenId);
      const loserItems = ov.items.filter((it) => it.id !== chosenId);
      const hasAiPick = Boolean(ov.resolution.aiSuggestedId);
      const statusText = mode === "both"
        ? "Excepción activa: se conservan ambas evidencias en este tramo."
        : hasAiPick && chosenId === ov.resolution.aiSuggestedId
        ? `🤖 Propuesta IA (anula la otra): conserva <strong>${escapeHtml(chosenItem ? chosenItem.label : chosenId)}</strong>`
        : mode === "one"
        ? `Elegida manualmente (anula la otra): <strong>${escapeHtml(chosenItem ? chosenItem.label : chosenId)}</strong>`
        : `✨ Más conveniente (anula la otra): conserva <strong>${escapeHtml(chosenItem ? chosenItem.label : chosenId)}</strong>`;

      const aiReasonHtml = ov.resolution.aiReason
        ? `<div style="font-size:0.73rem; color:var(--primary); margin-top:4px; background:var(--surface-2); padding:5px 8px; border-radius:6px; border-left:3px solid var(--primary);">🤖 <strong>Criterio Asistente IA:</strong> ${escapeHtml(ov.resolution.aiReason)}</div>`
        : "";

      const actionBtns = readOnly ? "" : `
        <div class="ov-actions">
          <button type="button" class="btn btn-sm ${mode === "convenient" ? "btn-success" : ""} btn-ov-mode" data-mode="convenient">Más conveniente</button>
          <button type="button" class="btn btn-sm ${mode === "one" ? "btn-primary" : ""} btn-ov-mode" data-mode="one">Elegir una</button>
          <button type="button" class="btn btn-sm ${mode === "both" ? "btn-primary" : ""} btn-ov-mode" data-mode="both">Dejar ambas</button>
        </div>`;

      return `
        <div class="ov-conflict-card" data-ov-key="${escapeHtml(ov.key)}">
          <div class="ov-conflict-head">
            <div>
              <strong>Cruce #${idx + 1}: ${formatDateISO(ov.start)} → ${formatDateISO(ov.end)}</strong>
              <span class="badge badge-warning" style="margin-left:6px;">${ov.meses.toFixed(2)} m solapados</span>
              ${mode !== "both" ? `<span class="badge badge-success" style="margin-left:4px;">Exclusión mutua</span>` : ""}
            </div>
            ${actionBtns}
          </div>
          <div style="font-size:0.75rem; color:var(--text-muted); margin-bottom:5px;">
            En conflicto: ${ov.items.map((it) => `<strong>${escapeHtml(it.label)}</strong> (${it.categoria === "tecnica" ? "Técnica" : it.categoria === "instructor_sena" ? "SENA" : "Docente"})`).join(" vs. ")}
          </div>
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px;">
            <span style="font-size:0.75rem;">${statusText}${mode !== "both" && loserItems.length ? ` · <span style="color:var(--text-muted);">Anulada en tramo: ${escapeHtml(loserItems.map((l) => l.label).join(", "))}</span>` : ""}</span>
            ${mode === "one" && !readOnly ? `<select class="ov-select sel-ov-winner">${optionsHtml}</select>` : ""}
          </div>
          ${aiReasonHtml}
        </div>`;
    }).join("");

    ovBox.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
        <span style="font-size:0.78rem; color:var(--text-muted);">Resolución de cruces detectados en el período post-grado:</span>
        ${readOnly ? "" : `<button type="button" class="btn btn-sm" id="btnApplyBestAllOverlaps">Aplicar "Más conveniente" a todos</button>`}
      </div>
      ${cardsHtml}
    `;

    if (!readOnly) {
      ovBox.querySelectorAll(".ov-conflict-card").forEach((card) => {
        const ovKey = card.dataset.ovKey;
        card.querySelectorAll(".btn-ov-mode").forEach((btn) => {
          btn.addEventListener("click", () => {
            const newMode = btn.dataset.mode;
            const prev = cand.overlapDecisions[ovKey] || {};
            cand.overlapDecisions[ovKey] = { mode: newMode, winnerId: prev.winnerId || null };
            recalculateAndRenderAll();
          });
        });
        const sel = card.querySelector(".sel-ov-winner");
        if (sel) {
          sel.addEventListener("change", () => {
            cand.overlapDecisions[ovKey] = { mode: "one", winnerId: sel.value };
            recalculateAndRenderAll();
          });
        }
      });

      const btnAllBest = $("btnApplyBestAllOverlaps");
      if (btnAllBest) {
        btnAllBest.addEventListener("click", () => {
          postOverlaps.forEach((ov) => { cand.overlapDecisions[ov.key] = { mode: "convenient", winnerId: null }; });
          recalculateAndRenderAll();
        });
      }
    }
  } else {
    if (ovAcc) { ovAcc.classList.add("hidden"); ovAcc.removeAttribute("open"); }
    ovBox.classList.add("hidden");
  }
}

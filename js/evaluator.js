// =========================================================================
// EVALUACIÓN INTEGRAL (NBC + CORTES DE GRADO + PERTINENCIA + TIEMPOS NETOS)
// =========================================================================
function getEffectivePertinence(exp, hasPostGradTime) {
  if (!hasPostGradTime) {
    return { isPertinent: false, source: "pre_grado", reason: "Experiencia 100% anterior a la fecha de grado (no computa)." };
  }
  if (exp.manualPertinente === true) return { isPertinent: true, source: "manual_in", reason: "Incluido manualmente por el evaluador." };
  if (exp.manualPertinente === false) return { isPertinent: false, source: "manual_out", reason: "Excluido manualmente por el evaluador." };
  if (exp.aiPertinente === false) return { isPertinent: false, source: "ia_out", reason: exp.aiMotivo || "Marcado como no pertinente por DeepSeek." };
  if (exp.aiPertinente === true) return { isPertinent: true, source: "ia_in", reason: exp.aiMotivo || "Confirmado pertinente por DeepSeek (afín al conjunto NBC)." };
  return { isPertinent: true, source: "default", reason: "Pertinente por defecto (afín al conjunto NBC del perfil)." };
}

function evaluateCandidate(cand) {
  const globalCutoffStr = $("cutoffDate").value || new Date().toISOString().slice(0, 10);
  const effectiveCutoffStr = cand.fecha_formalizacion || globalCutoffStr;
  const cutoffDate = parseDateSafe(effectiveCutoffStr);

  const reqTec1 = Number($("reqTec1").value) || 0;
  const reqDoc1 = Number($("reqDoc1").value) || 0;
  const reqTec2 = Number($("reqTec2").value) || 0;
  const reqDoc2 = Number($("reqDoc2").value) || 0;
  const includeSenaInDoc = $("ruleDocSena").checked;
  const mergeOverlaps = $("ruleFusionar").checked;

  const hasPerfil = Boolean(cand.perfil_requerido && cand.perfil_requerido.trim().length >= 15);
  const samePerfilAsMaster = !state.masterPerfil || !hasPerfil || normalizeText(cand.perfil_requerido).slice(0, 90) === normalizeText(state.masterPerfil).slice(0, 90);

  const activeNBCInfo = state.masterNBCInfo.requiredNBCs.length ? state.masterNBCInfo : extractNBCsFromProfile(cand.perfil_requerido);
  const nbcAnalysis = analyzeCandidateNBC(cand, activeNBCInfo);
  const habilitante = nbcAnalysis.habilitante;
  const gradDate = habilitante ? parseDateSafe(habilitante.fecha_grado) : null;

  if (!cand.overlapDecisions) cand.overlapDecisions = {};
  const basePostItems = [], partitionedExps = [];

  cand.experiencias.forEach((x) => {
    const dStart = parseDateSafe(x.fecha_inicio);
    let dEnd = null;
    if (x.fecha_fin) dEnd = parseDateSafe(x.fecha_fin);
    else if (x.actual) {
      const certDate = parseDateSafe(x.fecha_exp_cert);
      dEnd = certDate && cutoffDate ? (certDate < cutoffDate ? certDate : cutoffDate) : (certDate || cutoffDate);
    }

    let preSeg = null, postSeg = null, mesesPre = 0, mesesPost = 0;

    if (dStart && dEnd && dEnd >= dStart) {
      if (!gradDate || dStart >= gradDate) {
        postSeg = { start: dStart, end: dEnd };
        mesesPost = calcMonths(dStart, dEnd);
      } else if (dEnd < gradDate) {
        preSeg = { start: dStart, end: dEnd };
        mesesPre = calcMonths(dStart, dEnd);
      } else {
        const dayBeforeGrad = new Date(gradDate.getTime() - 86400000);
        if (dayBeforeGrad >= dStart) { preSeg = { start: dStart, end: dayBeforeGrad }; mesesPre = calcMonths(dStart, dayBeforeGrad); }
        postSeg = { start: gradDate, end: dEnd };
        mesesPost = calcMonths(gradDate, dEnd);
      }
    }

    const hasPostGradTime = Boolean(postSeg && mesesPost > 0);
    const pert = getEffectivePertinence(x, hasPostGradTime);
    const isPertinent = pert.isPertinent;

    if (isPertinent && hasPostGradTime) {
      basePostItems.push({ start: postSeg.start, end: postSeg.end, id: x.id, label: x.titulo, categoria: x.categoria, isPertinent, totalPostMeses: mesesPost });
    }

    partitionedExps.push({
      ...x, dStart, dEnd, preSeg, postSeg,
      postSegments: isPertinent && postSeg ? [{ start: postSeg.start, end: postSeg.end }] : [],
      mesesPre, mesesPost, mesesValidos: isPertinent ? mesesPost : 0,
      isPreOnly: !hasPostGradTime && mesesPre > 0, isPertinent, pertSource: pert.source, pertReason: pert.reason
    });
  });

  const overlapWindows = computeOverlapWindows(basePostItems);
  const rawTec = sumIntervals(basePostItems.filter((i) => i.categoria === "tecnica"), mergeOverlaps);
  const rawDoc = sumIntervals(basePostItems.filter((i) => i.categoria !== "tecnica"), mergeOverlaps);
  const optimalMap = computeOptimalOverlapPlan(overlapWindows, basePostItems, { reqTec1, reqDoc1, reqTec2, reqDoc2 }, includeSenaInDoc, mergeOverlaps);
  const convenienceCtx = { deficitTec: rawTec < reqTec2, deficitDoc: rawDoc < reqDoc2, optimalMap };

  const resolvedOverlaps = overlapWindows.map((ov) => {
    const decision = cand.overlapDecisions[ov.key] || { mode: "convenient", winnerId: null };
    const res = resolveOverlapGroup(ov, decision, convenienceCtx);
    if (res.mode !== "both") {
      ov.items.forEach((item) => {
        if (!res.activeIds.has(item.id)) {
          const pExp = partitionedExps.find((pe) => pe.id === item.id);
          if (pExp && pExp.postSegments.length) pExp.postSegments = subtractRangeFromIntervals(pExp.postSegments, ov.start, ov.end);
        }
      });
    }
    return { ...ov, decision, resolution: { ...res, aiSuggestedId: decision.aiSuggestedId || null, aiReason: decision.aiReason || "" } };
  });

  const ivTec = [], ivDoc = [], ivSena = [];
  partitionedExps.forEach((pExp) => {
    if (!pExp.isPertinent) { pExp.mesesValidos = 0; return; }
    const validSum = +pExp.postSegments.reduce((acc, seg) => acc + calcMonths(seg.start, seg.end), 0).toFixed(2);
    pExp.mesesValidos = validSum;
    pExp.postSegments.forEach((seg) => {
      const m = calcMonths(seg.start, seg.end);
      if (m > 0) {
        const ivObj = { start: seg.start, end: seg.end, id: pExp.id, label: pExp.titulo, categoria: pExp.categoria };
        if (pExp.categoria === "tecnica") ivTec.push(ivObj);
        else if (pExp.categoria === "instructor_sena") ivSena.push(ivObj);
        else ivDoc.push(ivObj);
      }
    });
  });

  const allowCrossTecDoc = $("ruleAllowCross").checked;
  const mTecNeto = sumIntervals(ivTec, mergeOverlaps);
  const mSenaNeto = sumIntervals(ivSena, mergeOverlaps);
  const mDocExternaNeto = sumIntervals(ivDoc, mergeOverlaps);
  const mDocSenaNeto = sumIntervals([...ivDoc, ...ivSena], mergeOverlaps);
  const docPool = includeSenaInDoc ? [...ivDoc, ...ivSena] : ivDoc;
  const mDocNeto = sumIntervals(docPool, mergeOverlaps);

  const mTotalSinCruce = sumIntervals([...ivTec, ...docPool], mergeOverlaps);
  const mTotalConCruce = +(mTecNeto + mDocNeto).toFixed(2);
  const mTotalNeto = allowCrossTecDoc ? mTotalConCruce : mTotalSinCruce;
  const solapeCruzado = Math.max(0, +(mTotalConCruce - mTotalSinCruce).toFixed(2));

  const cumpleOp1 = habilitante && mTecNeto >= reqTec1 && mDocNeto >= reqDoc1 && mTotalNeto >= (reqTec1 + reqDoc1);
  const cumpleOp2 = habilitante && mTecNeto >= reqTec2 && mDocNeto >= reqDoc2 && mTotalNeto >= (reqTec2 + reqDoc2);
  const cumpleTiempos = Boolean(cumpleOp1 || cumpleOp2);

  let status = "NO CUMPLE", motivo = "";
  if (!hasPerfil) {
    status = "SIN PERFIL";
    motivo = "El archivo Excel no contiene descripción de perfil instructor en su cabecera.";
  } else if (!samePerfilAsMaster) {
    status = "OTRO PERFIL";
    motivo = `El perfil de este archivo (${cand.necesidad || "sin NEC"}) no coincide con el perfil base del lote.`;
  } else if (nbcAnalysis.status === "SIN_TITULO" || nbcAnalysis.status === "NO_COINCIDE") {
    status = "NO CUMPLE";
    motivo = nbcAnalysis.reason;
  } else if (!cumpleTiempos) {
    const faltas = [];
    if (mTecNeto < reqTec2) faltas.push(`técnica post-grado ${mTecNeto.toFixed(2)}m < ${reqTec2}m`);
    if (mDocNeto < reqDoc2) faltas.push(`docente post-grado ${mDocNeto.toFixed(2)}m < ${reqDoc2}m`);
    if (mTotalNeto < (reqTec2 + reqDoc2)) faltas.push(`total neto ${mTotalNeto.toFixed(2)}m < ${reqTec2 + reqDoc2}m`);
    status = "NO CUMPLE";
    motivo = `Tiempos post-grado insuficientes: ${faltas.join("; ")}.`;
  } else if (nbcAnalysis.status === "VERIFICAR_NBC") {
    status = "VERIFICAR NBC";
    motivo = `Tiempos post-grado cumplen (${mTecNeto.toFixed(2)}m téc, ${mDocNeto.toFixed(2)}m doc), pero requiere confirmar el NBC de "${habilitante.titulo}" en SNIES o con DeepSeek.`;
  } else if (cumpleOp1) {
    status = "CUMPLE";
    motivo = `NBC alineado (${nbcAnalysis.matchedNBCs.join(", ") || "OK"}) y cumple Opción 1 (${mTecNeto.toFixed(2)}m téc ≥ ${reqTec1}m y ${mDocNeto.toFixed(2)}m doc ≥ ${reqDoc1}m).`;
  } else {
    status = "CUMPLE";
    motivo = `NBC alineado (${nbcAnalysis.matchedNBCs.join(", ") || "OK"}) y cumple Opción 2 (${mTecNeto.toFixed(2)}m téc ≥ ${reqTec2}m y ${mDocNeto.toFixed(2)}m doc ≥ ${reqDoc2}m).`;
  }

  return {
    hasPerfil, samePerfilAsMaster, nbcAnalysis, habilitante, gradDate, cutoffDate, effectiveCutoffStr,
    mTecNeto, mDocExternaNeto, mDocSenaNeto, mDocNeto, mSenaNeto, mTotalSinCruce, mTotalConCruce,
    mTotalNeto, solapeCruzado, allowCrossTecDoc, overlapWindows: resolvedOverlaps, partitionedExps, status, motivo
  };
}

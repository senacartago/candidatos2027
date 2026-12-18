// =========================================================================
// EVALUACIÓN INTEGRAL (NBC + CORTES DE GRADO + PERTINENCIA + TIEMPOS NETOS)
// =========================================================================
function getEffectivePertinence(exp, hasPostGradTime) {
  // El ajuste manual del evaluador tiene prioridad sobre cualquier regla automática. Siempre lleva justificación.
  const motivoManual = (base) => `${base} Justificación: ${exp.manualJustificacion || "sin justificación registrada"}.`;
  if (exp.manualPertinente === true) return { isPertinent: true, source: "manual_in", reason: motivoManual("Incluido manualmente por el evaluador.") };
  if (exp.manualPertinente === false) return { isPertinent: false, source: "manual_out", reason: motivoManual("Excluido manualmente por el evaluador.") };
  if (!hasPostGradTime) {
    return { isPertinent: false, source: "pre_grado", reason: "Experiencia 100% anterior a la fecha de grado (no computa)." };
  }
  if (exp.aiPertinente === false) return { isPertinent: false, source: "ia_out", reason: exp.aiMotivo || "Marcado como no pertinente por DeepSeek." };
  if (exp.aiPertinente === true) return { isPertinent: true, source: "ia_in", reason: exp.aiMotivo || "Confirmado pertinente por DeepSeek (afín al conjunto NBC)." };
  return { isPertinent: true, source: "default", reason: "Pertinente por defecto (afín al conjunto NBC del perfil)." };
}

// Licenciado: se detecta desde el título habilitante. El evaluador puede ajustarlo por candidato.
function detectLicenciado(habilitante) {
  if (!habilitante) return false;
  const t = normalizeText(`${habilitante.titulo || ""} ${habilitante.programa || ""}`);
  if (/tecnolog|especializ|maestr|doctor/.test(t)) return false;
  return /licenciad|licenciatura/.test(t);
}

function resolveLicenciado(cand, habilitante) {
  const auto = detectLicenciado(habilitante);
  const override = cand.licenciadoOverride;
  if (override === true || override === false) return { active: override, auto, source: "manual" };
  return { active: auto, auto, source: "automatico" };
}

// Huella del perfil: sin acentos, sin mayúsculas y con espacios y saltos de línea colapsados.
function claveNormPerfil(texto) {
  return normalizeText(texto).replace(/\s+/g, " ").trim().slice(0, 90);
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
  const mergeOverlaps = true; // Traslapes dentro de la misma naturaleza siempre se fusionan.

  const hasPerfil = Boolean(cand.perfil_requerido && cand.perfil_requerido.trim().length >= 15);
  const samePerfilAsMaster = !state.masterPerfil || !hasPerfil || claveNormPerfil(cand.perfil_requerido) === claveNormPerfil(state.masterPerfil);

  const activeNBCInfo = state.masterNBCInfo.requiredNBCs.length ? state.masterNBCInfo : extractNBCsFromProfile(cand.perfil_requerido);
  const nbcMeta = {};
  const nbcAnalysis = analyzeCandidateNBC(cand, activeNBCInfo, nbcMeta);
  const habilitante = nbcAnalysis.habilitante;
  const gradDate = habilitante ? parseDateSafe(habilitante.fecha_grado) : null;
  const licInfo = resolveLicenciado(cand, habilitante); // Solo licenciatura: conteo en paralelo técnica + docencia.
  const qual = nbcMeta.qualifyingCount || 0;
  const habilitanteMotivo = !habilitante ? ""
    : qual > 1 ? `Escogido entre ${qual} títulos que cumplen el perfil: la graduación más temprana maximiza la experiencia docente.`
    : "Único título que cumple el perfil.";
  const esLicenciado = licInfo.active;

  if (!cand.overlapDecisions) cand.overlapDecisions = {};
  const basePostItems = [], partitionedExps = [];

  const seenExpKeys = new Set();
  cand.experiencias.forEach((x) => {
    const dStart = parseDateSafe(x.fecha_inicio);
    let dEnd = null;
    if (x.fecha_fin) dEnd = parseDateSafe(x.fecha_fin);
    else if (x.actual) {
      const certDate = parseDateSafe(x.fecha_exp_cert);
      dEnd = certDate && cutoffDate ? (certDate < cutoffDate ? certDate : cutoffDate) : (certDate || cutoffDate);
    }

    let preSeg = null, postSeg = null, mesesPre = 0, mesesPost = 0;

    const atemporal = true; // Corte de grado solo informativo: no restringe la suma.
    const soloPostGrado = x.categoria !== "tecnica" && Boolean(gradDate); // Docencia e instructor SENA solo después de la graduación del título habilitante.
    if (dStart && dEnd && dEnd >= dStart && soloPostGrado) {
      const dayBeforeGrad = new Date(gradDate.getTime() - 86400000);
      if (dStart < gradDate) {
        const preEnd = dEnd < gradDate ? dEnd : dayBeforeGrad;
        if (preEnd >= dStart) { preSeg = { start: dStart, end: preEnd }; mesesPre = calcMonths(dStart, preEnd); }
      }
      if (dEnd >= gradDate) {
        const postStart = dStart >= gradDate ? dStart : gradDate;
        postSeg = { start: postStart, end: dEnd };
        mesesPost = calcMonths(postStart, dEnd);
      }
    } else if (dStart && dEnd && dEnd >= dStart) {
      if (atemporal || !gradDate || dStart >= gradDate) {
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
    // Meses ajustados manualmente por el evaluador (si existen, reemplazan el cálculo por fechas).
    const manualM = typeof x.manualMeses === "number" && isFinite(x.manualMeses) ? x.manualMeses : null;
    const dupKey = [x.categoria, x.fecha_inicio, x.fecha_fin, normalizeText(x.institucion || ""), normalizeText(x.titulo || "")].join("|");
    const isDup = seenExpKeys.has(dupKey) && x.manualPertinente !== true;
    seenExpKeys.add(dupKey);
    const pert = isDup
      ? { isPertinent: false, source: "duplicado", reason: "Registro idéntico a otro (mismas fechas, institución y cargo); se cuenta una sola vez." }
      : getEffectivePertinence(x, hasPostGradTime);
    const isPertinent = pert.isPertinent;

    if (isPertinent && hasPostGradTime && manualM === null) {
      basePostItems.push({ start: postSeg.start, end: postSeg.end, id: x.id, label: x.titulo, categoria: x.categoria, isPertinent, totalPostMeses: mesesPost });
    }

    partitionedExps.push({
      ...x, dStart, dEnd, preSeg, postSeg,
      postSegments: isPertinent && postSeg && manualM === null ? [{ start: postSeg.start, end: postSeg.end }] : [],
      mesesPre, mesesPost, mesesAuto: mesesPost, manualMeses: manualM, mesesValidos: isPertinent ? mesesPost : 0,
      isPreOnly: !hasPostGradTime && mesesPre > 0, isPertinent, pertSource: pert.source, pertReason: pert.reason
    });
  });

  // Licenciado: solapes solo dentro de cada categoría. Otros: solapes entre todas las categorías (exclusión mutua).
  // Solapes solo entre experiencias de la misma naturaleza: técnica con técnica, docencia con docencia/SENA.
  const overlapWindows = [
    ...computeOverlapWindows(basePostItems.filter((i) => i.categoria === "tecnica")),
    ...computeOverlapWindows(basePostItems.filter((i) => i.categoria !== "tecnica"))
  ];
  const rawTec = sumIntervals(basePostItems.filter((i) => i.categoria === "tecnica"), mergeOverlaps);
  const rawDoc = sumIntervals(basePostItems.filter((i) => i.categoria !== "tecnica"), mergeOverlaps);
  // Prioridad SENA: en un solape entre instructor SENA y docencia gana la SENA; la docencia queda en tramos.
  // Prevalece sobre la propuesta de DeepSeek y sobre "mejor solape" (convenient). Solo una decisión manual
  // del evaluador (ganador o ambos elegidos a mano) la reemplaza.
  const esManual = (d) => Boolean(d) && !d.aiSuggestedId && d.mode !== "convenient";
  const senaForced = {};
  overlapWindows.forEach((ov) => {
    if (esManual(cand.overlapDecisions[ov.key])) return;
    const senas = ov.items.filter((i) => i.categoria === "instructor_sena");
    if (senas.length && senas.length < ov.items.length) {
      senas.sort((a, b) => (a.start ? a.start.getTime() : 0) - (b.start ? b.start.getTime() : 0));
      senaForced[ov.key] = senas[0].id;
    }
  });
  const optimalMap = computeOptimalOverlapPlan(overlapWindows, basePostItems, { reqTec1, reqDoc1, reqTec2, reqDoc2 }, includeSenaInDoc, mergeOverlaps, senaForced);
  const convenienceCtx = { deficitTec: rawTec < reqTec2, deficitDoc: rawDoc < reqDoc2, optimalMap };

  const resolvedOverlaps = overlapWindows.map((ov) => {
    const previa = cand.overlapDecisions[ov.key];
    const decision = (previa && (esManual(previa) || !senaForced[ov.key])) ? previa
      : senaForced[ov.key]
        ? { mode: "one", winnerId: senaForced[ov.key], aiReason: "Prioridad SENA: la experiencia de instructor SENA gana el solape con docencia; la docencia queda en tramos." }
        : { mode: "convenient", winnerId: null };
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
  let manTec = 0, manDoc = 0, manSena = 0; // Meses ajustados manualmente (no pasan por traslapes).
  partitionedExps.forEach((pExp) => {
    if (!pExp.isPertinent) { pExp.mesesValidos = 0; return; }
    if (pExp.manualMeses !== null) {
      pExp.mesesValidos = +pExp.manualMeses.toFixed(2);
      if (pExp.categoria === "tecnica") manTec += pExp.mesesValidos;
      else if (pExp.categoria === "instructor_sena") manSena += pExp.mesesValidos;
      else manDoc += pExp.mesesValidos;
      if (esLicenciado && pExp.categoria !== "tecnica") manTec += pExp.mesesValidos;
      return;
    }
    const validSum = +pExp.postSegments.reduce((acc, seg) => acc + calcMonths(seg.start, seg.end), 0).toFixed(2);
    pExp.mesesValidos = validSum;
    pExp.postSegments.forEach((seg) => {
      const m = calcMonths(seg.start, seg.end);
      if (m > 0) {
        const ivObj = { start: seg.start, end: seg.end, id: pExp.id, label: pExp.titulo, categoria: pExp.categoria };
        if (pExp.categoria === "tecnica") ivTec.push(ivObj);
        else if (pExp.categoria === "instructor_sena") ivSena.push(ivObj);
        else ivDoc.push(ivObj);
        if (esLicenciado && pExp.categoria !== "tecnica") ivTec.push(ivObj); // Licenciado: docencia e instructor SENA (post-grado) también suman a técnica.
      }
    });
  });

  const allowCrossTecDoc = esLicenciado;
  const manDocPool = includeSenaInDoc ? manDoc + manSena : manDoc;
  const mTecNeto = +(sumIntervals(ivTec, mergeOverlaps) + manTec).toFixed(2);
  const mSenaNeto = +(sumIntervals(ivSena, mergeOverlaps) + manSena).toFixed(2);
  const mDocExternaNeto = +(sumIntervals(ivDoc, mergeOverlaps) + manDoc).toFixed(2);
  const mDocSenaNeto = +(sumIntervals([...ivDoc, ...ivSena], mergeOverlaps) + manDoc + manSena).toFixed(2);
  const docPool = includeSenaInDoc ? [...ivDoc, ...ivSena] : ivDoc;
  const mDocNeto = +(sumIntervals(docPool, mergeOverlaps) + manDocPool).toFixed(2);

  const mTotalSinCruce = +(sumIntervals([...ivTec, ...docPool], mergeOverlaps) + manTec + manDocPool).toFixed(2);
  const mTotalConCruce = +(mTecNeto + mDocNeto).toFixed(2);
  const mTotalNeto = mTotalConCruce; // Técnica y docencia se suman por aparte.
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
  } else if (state.requisitosLeidos === false) {
    status = "REVISAR PERFIL";
    motivo = "No se pudieron leer los requisitos de experiencia del perfil. Revise el texto del perfil antes de dictaminar; no se usaron valores por defecto.";
  } else if (nbcAnalysis.status === "SIN_TITULO" || nbcAnalysis.status === "NO_COINCIDE") {
    status = "NO CUMPLE";
    motivo = nbcAnalysis.reason;
  } else if (!cumpleTiempos) {
    const faltas = [];
    if (mTecNeto < reqTec2) faltas.push(`técnica ${mTecNeto.toFixed(2)}m < ${reqTec2}m`);
    if (mDocNeto < reqDoc2) faltas.push(`docencia ${mDocNeto.toFixed(2)}m < ${reqDoc2}m`);
    if (mTotalNeto < (reqTec2 + reqDoc2)) faltas.push(`total neto ${mTotalNeto.toFixed(2)}m < ${reqTec2 + reqDoc2}m`);
    status = "NO CUMPLE";
    motivo = `Tiempos insuficientes: ${faltas.join("; ")}.`;
  } else if (nbcAnalysis.status === "VERIFICAR_NBC") {
    status = "VERIFICAR NBC";
    motivo = `Tiempos cumplen (${mTecNeto.toFixed(2)}m téc, ${mDocNeto.toFixed(2)}m doc), pero requiere confirmar el NBC de "${habilitante.titulo}" en SNIES o con DeepSeek.`;
  } else if (cumpleOp1) {
    status = "CUMPLE";
    motivo = `NBC alineado (${nbcAnalysis.matchedNBCs.join(", ") || "OK"}) y cumple Opción 1 (${mTecNeto.toFixed(2)}m téc ≥ ${reqTec1}m y ${mDocNeto.toFixed(2)}m doc ≥ ${reqDoc1}m).`;
  } else {
    status = "CUMPLE";
    motivo = `NBC alineado (${nbcAnalysis.matchedNBCs.join(", ") || "OK"}) y cumple Opción 2 (${mTecNeto.toFixed(2)}m téc ≥ ${reqTec2}m y ${mDocNeto.toFixed(2)}m doc ≥ ${reqDoc2}m).`;
  }

  return {
    hasPerfil, samePerfilAsMaster, nbcAnalysis, habilitante, habilitanteMotivo, gradDate, cutoffDate, effectiveCutoffStr,
    mTecNeto, mDocExternaNeto, mDocSenaNeto, mDocNeto, mSenaNeto, mTotalSinCruce, mTotalConCruce,
    mTotalNeto, solapeCruzado, allowCrossTecDoc, licenciado: licInfo, overlapWindows: resolvedOverlaps, partitionedExps, status, motivo
  };
}

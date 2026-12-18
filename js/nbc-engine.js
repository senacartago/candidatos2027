// =========================================================================
// MOTOR DINÁMICO DE EXTRACCIÓN Y ANÁLISIS DE NBC
// =========================================================================
function extractNBCsFromProfile(profileText) {
  const norm = normalizeText(profileText || "");
  if (!norm) return { requiredNBCs: [], hasUnclassifiedOption: false, levelRequired: "any" };

  const acceptsProf = /profesional|universitari|ingenier|administrador|licenciad|cuatro \(?4\)? ?anos/.test(norm);
  const acceptsTec = norm.includes("tecnologo") || norm.includes("tecnologica");
  let levelRequired = "any";
  if (acceptsProf && acceptsTec) levelRequired = "profesional_o_tecnologo";
  else if (acceptsProf) levelRequired = "profesional";
  else if (acceptsTec) levelRequired = "tecnologo";
  const acceptedLevels = [];
  if (acceptsProf || acceptsTec) acceptedLevels.push("profesional");
  if (acceptsTec) acceptedLevels.push("tecnologo");

  const nbcMatch = norm.match(/nucleo(?:s)? basico(?:s)? de conocimiento(?:\s+de|\s+en)?\s*:?\s*([^\n.]+)/);
  const rawClause = nbcMatch ? nbcMatch[1] : "";
  if (!rawClause) return { requiredNBCs: [], hasUnclassifiedOption: false, levelRequired, acceptedLevels };

  const cleanedClause = rawClause.replace(/\(.*?\)/g, " ").trim();
  const rawItems = cleanedClause
    .split(/\s*;\s*|\s+\bo\b\s+/g)
    .map((s) => s.replace(/^[,\.\s]+|[,\.\s]+$/g, "").trim())
    .filter((s) => s.length >= 3);

  let hasUnclassifiedOption = false;
  const requiredNBCs = [];

  rawItems.forEach((item) => {
    if (item.includes("sin clasificar")) {
      hasUnclassifiedOption = true;
      requiredNBCs.push("nbc sin clasificar");
      return;
    }
    const canonical = item.replace(/\by afines\b/g, "").replace(/\s+/g, " ").trim();
    if (canonical.length >= 3 && !requiredNBCs.includes(canonical)) requiredNBCs.push(canonical);
  });

  return { requiredNBCs, hasUnclassifiedOption, levelRequired, acceptedLevels };
}

function tokenizeSignificantWords(text) {
  const stopwords = new Set([
    "de", "del", "la", "las", "el", "los", "en", "y", "o", "a", "al", "con", "para", "por",
    "titulo", "profesional", "universitario", "tecnologo", "tecnologia", "tecnico",
    "licenciado", "licenciatura", "ciencias", "programa", "afines", "basico", "nucleo", "conocimiento"
  ]);
  return normalizeText(text).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !stopwords.has(w));
}

function stemsMatch(wordA, wordB) {
  if (!wordA || !wordB) return false;
  if (wordA === wordB) return true;
  const minLen = Math.min(wordA.length, wordB.length);
  const prefixLen = minLen >= 7 ? 6 : minLen >= 5 ? 5 : 4;
  return wordA.slice(0, prefixLen) === wordB.slice(0, prefixLen);
}

function analyzeCandidateNBC(cand, masterNBCInfo, meta = null) {
  const { requiredNBCs, hasUnclassifiedOption, levelRequired } = masterNBCInfo;
  const acceptedLevels = (masterNBCInfo.acceptedLevels && masterNBCInfo.acceptedLevels.length)
    ? masterNBCInfo.acceptedLevels
    : (levelRequired === "profesional_o_tecnologo" ? ["profesional", "tecnologo"]
      : levelRequired === "profesional" ? ["profesional"]
      : levelRequired === "tecnologo" ? ["tecnologo"] : []);
  const allGraduated = cand.formacion_formal.filter((e) => {
    if (!e.graduado || !e.fecha_grado) return false;
    const niv = normalizeText(e.nivel);
    const cat = normalizeText(e.categoria);
    if (cat === "posgrado" || niv.includes("especializ") || niv.includes("maestria") || niv.includes("doctorado")) return false;
    return niv.includes("profesional") || niv.includes("tecnolog") || cat === "superior";
  });

  const rankOf = (e) => {
    const niv = normalizeText(e.nivel);
    if (niv.includes("tecnica") || niv.includes("laboral")) return 0;
    if (niv.includes("profesional")) return 2;
    if (niv.includes("tecnolog")) return 1;
    return 0;
  };
  const permitidos = acceptedLevels.length
    ? allGraduated.filter((e) => acceptedLevels.some((l) => (l === "profesional" ? rankOf(e) === 2 : rankOf(e) === 1)))
    : allGraduated.slice();

  // Título habilitante: es un mínimo del perfil, no un concurso. Si varios cumplen, se escoge el de graduación
  // más temprana, porque así la experiencia docente acumula más meses. Técnica laboral y técnica profesional
  // (rango 0) solo se usan si no hay tecnólogo ni profesional.
  const preferred = permitidos.some((e) => rankOf(e) > 0) ? permitidos.filter((e) => rankOf(e) > 0) : permitidos;
  const candidatesDegrees = preferred.sort((a, b) => a.fecha_grado.localeCompare(b.fecha_grado));
  if (meta) meta.qualifyingCount = candidatesDegrees.length;

  if (!candidatesDegrees.length) {
    return {
      status: "SIN_TITULO",
      habilitante: null,
      matchedNBCs: [],
      method: "none",
      reason: levelRequired === "profesional"
        ? "No registra título profesional universitario graduado."
        : "No registra título de educación superior habilitante graduado."
    };
  }

  if (!requiredNBCs.length) {
    return {
      status: "COINCIDE",
      habilitante: candidatesDegrees[0],
      matchedNBCs: [],
      method: "sin_restriccion_nbc",
      reason: `Perfil sin listado restrictivo de NBC; habilitado con ${candidatesDegrees[0].titulo}.`
    };
  }

  for (const deg of candidatesDegrees) {
    if (deg.manualNbcOverride === "COINCIDE") {
      return { status: "COINCIDE", habilitante: deg, matchedNBCs: ["Validado manualmente"], method: "manual", reason: `Alineación NBC confirmada manualmente para "${deg.titulo}".` };
    }
    if (deg.manualNbcOverride === "NO_COINCIDE") continue;
    if (deg.aiNbcStatus === "COINCIDE") {
      return { status: "COINCIDE", habilitante: deg, matchedNBCs: deg.aiMatchedNBC ? [deg.aiMatchedNBC] : ["Validado por IA"], method: "ia", reason: deg.aiNbcReason || `DeepSeek confirmó pertenencia de "${deg.titulo}" al NBC exigido.` };
    }

    const normDeg = normalizeText(deg.titulo);
    if (state.sniesCatalog.size > 0) {
      const catalogNbc = state.sniesCatalog.get(normDeg);
      if (catalogNbc) {
        const directCatalogMatch = requiredNBCs.filter((req) => req === catalogNbc || req.includes(catalogNbc) || catalogNbc.includes(req));
        if (directCatalogMatch.length > 0) {
          return { status: "COINCIDE", habilitante: deg, matchedNBCs: directCatalogMatch, method: "catalogo_snies", reason: `Catálogo SNIES clasifica "${deg.titulo}" en NBC [${directCatalogMatch.join(", ")}].` };
        }
      }
    }

    const degTokens = tokenizeSignificantWords(normDeg);
    const matchedNBCs = [];
    requiredNBCs.forEach((reqNbc) => {
      if (reqNbc === "nbc sin clasificar") return;
      const nbcTokens = tokenizeSignificantWords(reqNbc);
      if (!nbcTokens.length) return;
      const phraseMatch = normDeg.includes(reqNbc) || reqNbc.includes(normDeg);
      const tokenOverlap = nbcTokens.some((nt) => degTokens.some((dt) => stemsMatch(nt, dt)));
      if (phraseMatch || tokenOverlap) matchedNBCs.push(reqNbc);
    });

    if (matchedNBCs.length > 0) {
      return { status: "COINCIDE", habilitante: deg, matchedNBCs, method: "lexico", reason: `Título "${deg.titulo}" coincide con NBC del perfil: [${matchedNBCs.join(", ")}].` };
    }
  }

  if (candidatesDegrees.every((d) => d.manualNbcOverride === "NO_COINCIDE" || d.aiNbcStatus === "NO_COINCIDE")) {
    return { status: "NO_COINCIDE", habilitante: candidatesDegrees[0], matchedNBCs: [], method: "manual_o_ia", reason: `El título "${candidatesDegrees[0].titulo}" no pertenece a los NBC habilitados por el perfil.` };
  }

  return {
    status: "VERIFICAR_NBC",
    habilitante: candidatesDegrees[0],
    matchedNBCs: [],
    method: "pendiente",
    reason: `Revisar si tiene título vinculante: ningún título profesional o tecnológico coincide con el NBC [${requiredNBCs.join(" | ")}]. ${hasUnclassifiedOption ? 'El perfil admite "NBC sin clasificar"; ' : ""}verifica en SNIES o audita con DeepSeek.`
  };
}

// Lee las cifras de cada alternativa del perfil, p. ej.:
// "Alternativa 1: 24 meses de experiencia, distribuidos en 18 meses relacionados ... y 6 meses de docencia.
//  Alternativa 2: 36 meses ..., distribuidos en 24 meses ... y 12 meses de docencia."
function extraerRequisitosAlternativas(textoNormalizado) {
  const i1 = textoNormalizado.search(/alternativa\s*1\s*:/);
  const i2 = textoNormalizado.search(/alternativa\s*2\s*:/);
  if (i1 < 0 || i2 <= i1) return null;
  const leer = (seg) => {
    const t = seg.match(/distribuidos\s+en\s+(\d+)\s+meses/);
    const d = seg.match(/y\s+(\d+)\s+meses\s+de\s+docencia/);
    return t && d ? { tec: Number(t[1]), doc: Number(d[1]) } : null;
  };
  const a1 = leer(textoNormalizado.slice(i1, i2));
  const a2 = leer(textoNormalizado.slice(i2));
  return a1 && a2 ? { a1, a2 } : null;
}

function parseRequirementsFromProfile(perfilText) {
  const norm = normalizeText(perfilText);
  const cifras = extraerRequisitosAlternativas(norm);
  if (cifras) {
    $("reqTec1").value = cifras.a1.tec;   // Alternativa 1 -> Opción 1
    $("reqDoc1").value = cifras.a1.doc;
    $("reqTec2").value = cifras.a2.tec;   // Alternativa 2 -> Opción 2
    $("reqDoc2").value = cifras.a2.doc;
    return true;
  }
  // Perfil sin docencia: "mínimo N meses de experiencia (laboral) …". No se exige docencia.
  const laboral = norm.match(/minimo\s+(?:[a-z]+\s+)?\(?(\d+)\)?\s+meses\s+de\s+(?:experiencia\s+)?(?:vinculacion\s+)?laboral/);
  if (laboral) {
    const n = Number(laboral[1]);
    $("reqTec1").value = n; $("reqDoc1").value = 0;
    $("reqTec2").value = n; $("reqDoc2").value = 0;
    return true;
  }

  const wordToNum = {
    seis: 6, ocho: 8, diez: 10, doce: 12, catorce: 14, quince: 15,
    dieciseis: 16, dieciocho: 18, veinte: 20, veinticuatro: 24,
    treinta: 30, treintaiseis: 36, "treinta y seis": 36, cuarenta: 40, cuarentayocho: 48, "cuarenta y ocho": 48
  };
  const parenNums = [...norm.matchAll(/\((\d+)\)\s*meses/g)].map((m) => Number(m[1]));

  if (parenNums.length >= 6) {
    $("reqTec1").value = parenNums[1] || 18;
    $("reqDoc1").value = parenNums[2] || 12;
    $("reqTec2").value = parenNums[4] || 12;
    $("reqDoc2").value = parenNums[5] || 12;
    return true;
  }
  if (parenNums.length === 3 && parenNums[0] === parenNums[1] + parenNums[2]) {
    $("reqTec1").value = parenNums[1];
    $("reqDoc1").value = parenNums[2];
    $("reqTec2").value = parenNums[1];
    $("reqDoc2").value = parenNums[2];
    return true;
  }
  if (parenNums.length >= 2) {
    $("reqTec1").value = parenNums[0];
    $("reqDoc1").value = parenNums[1];
    $("reqTec2").value = parenNums[0];
    $("reqDoc2").value = parenNums[1];
    return true;
  }

  const foundWords = [];
  Object.entries(wordToNum).forEach(([w, val]) => {
    const re = new RegExp(`\\b${w}\\b\\s+meses`, "g");
    if (re.test(norm)) foundWords.push(val);
  });
  if (foundWords.length >= 3) {
    const sorted = [...foundWords].sort((a, b) => b - a);
    $("reqTec1").value = sorted[1];
    $("reqDoc1").value = sorted[2];
    $("reqTec2").value = sorted[1];
    $("reqDoc2").value = sorted[2];
  }
  // No se reconoció ningún formato: el llamador no debe usar los valores por defecto.
  return false;
}

function mergeIntervalsList(intervals) {
  const valid = intervals.filter((iv) => iv.start && iv.end && iv.end >= iv.start);
  if (!valid.length) return [];
  const sorted = [...valid].sort((a, b) => a.start.getTime() - b.start.getTime());
  const merged = [{ start: new Date(sorted[0].start.getTime()), end: new Date(sorted[0].end.getTime()), sources: [sorted[0]] }];
  for (let i = 1; i < sorted.length; i++) {
    const last = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.start.getTime() <= last.end.getTime() + 86400000) {
      if (curr.end.getTime() > last.end.getTime()) last.end = new Date(curr.end.getTime());
      last.sources.push(curr);
    } else {
      merged.push({ start: new Date(curr.start.getTime()), end: new Date(curr.end.getTime()), sources: [curr] });
    }
  }
  return merged.map((m) => ({ start: m.start, end: m.end, meses: calcMonths(m.start, m.end), sources: m.sources }));
}

function computeOverlapWindows(intervals) {
  const valid = intervals.filter((iv) => iv.start && iv.end && iv.end >= iv.start);
  if (valid.length < 2) return [];
  const points = [];
  valid.forEach((iv) => {
    points.push({ t: iv.start.getTime(), delta: 1, item: iv });
    points.push({ t: iv.end.getTime() + 86400000, delta: -1, item: iv });
  });
  points.sort((a, b) => a.t - b.t || a.delta - b.delta);
  const overlaps = [];
  let active = [];
  for (let i = 0; i < points.length - 1; i++) {
    const pt = points[i];
    if (pt.delta === 1) active.push(pt.item);
    else active = active.filter((x) => x !== pt.item);
    const nextT = points[i + 1].t;
    if (active.length >= 2 && nextT > pt.t) {
      const s = new Date(pt.t);
      const e = new Date(nextT - 86400000);
      const meses = calcMonths(s, e);
      if (meses >= 0.03) {
        const itemsCopy = [...active];
        const sortedIds = itemsCopy.map((a) => a.id).sort();
        const key = `${formatDateISO(s)}_${formatDateISO(e)}_${sortedIds.join("|")}`;
        overlaps.push({ key, start: s, end: e, meses, count: itemsCopy.length, items: itemsCopy, labels: itemsCopy.map((a) => a.label || a.titulo || a.id) });
      }
    }
  }
  return overlaps;
}

function pickMostConvenientEvidence(items, context = {}) {
  if (!items || !items.length) return null;
  if (context.optimalMap && context.ovKey && context.optimalMap[context.ovKey]) {
    const optId = context.optimalMap[context.ovKey];
    const found = items.find((it) => it.id === optId);
    if (found) return found;
  }
  const scoreItem = (item) => {
    let score = 0;
    if (item.isPertinent !== false) score += 100;
    if (context.deficitTec && item.categoria === "tecnica") score += 60;
    if (context.deficitDoc && (item.categoria === "docente" || item.categoria === "instructor_sena")) score += 60;
    score += (Number(item.totalPostMeses) || 0) * 4;
    if (item.categoria === "instructor_sena") score += 4;
    else if (item.categoria === "docente") score += 2;
    const startMs = item.start ? item.start.getTime() : Number.MAX_SAFE_INTEGER;
    return { score, startMs, id: item.id };
  };
  return [...items].sort((a, b) => {
    const sa = scoreItem(a);
    const sb = scoreItem(b);
    if (sb.score !== sa.score) return sb.score - sa.score;
    if (sa.startMs !== sb.startMs) return sa.startMs - sb.startMs;
    return String(sa.id).localeCompare(String(sb.id));
  })[0];
}

function computeOptimalOverlapPlan(overlapWindows, basePostItems, reqs, includeSenaInDoc, mergeOverlaps, forced = {}) {
  const plan = {};
  if (!overlapWindows || !overlapWindows.length) return plan;
  const { reqTec1, reqDoc1, reqTec2, reqDoc2 } = reqs;
  // Ventana con ganador fijo (p. ej. prioridad SENA): solo se evalúa ese registro.
  const itemsOf = (ov) => (forced[ov.key] ? ov.items.filter((i) => i.id === forced[ov.key]) : ov.items);

  const scoreAssignment = (chosenIdsByWindow) => {
    const segsByItem = new Map();
    basePostItems.forEach((it) => segsByItem.set(it.id, [{ start: it.start, end: it.end }]));
    overlapWindows.forEach((ov, idx) => {
      const winnerId = chosenIdsByWindow[idx];
      ov.items.forEach((it) => {
        if (it.id !== winnerId) {
          const cur = segsByItem.get(it.id) || [];
          segsByItem.set(it.id, subtractRangeFromIntervals(cur, ov.start, ov.end));
        }
      });
    });

    const ivTec = [], ivDoc = [], ivSena = [];
    basePostItems.forEach((it) => {
      const segs = segsByItem.get(it.id) || [];
      segs.forEach((s) => {
        if (calcMonths(s.start, s.end) > 0) {
          const obj = { start: s.start, end: s.end };
          if (it.categoria === "tecnica") ivTec.push(obj);
          else if (it.categoria === "instructor_sena") ivSena.push(obj);
          else ivDoc.push(obj);
        }
      });
    });

    const mTec = sumIntervals(ivTec, mergeOverlaps);
    const docPool = includeSenaInDoc ? [...ivDoc, ...ivSena] : ivDoc;
    const mDoc = sumIntervals(docPool, mergeOverlaps);
    const mTot = +(sumIntervals(ivTec, mergeOverlaps) + sumIntervals(docPool, mergeOverlaps)).toFixed(2);

    const passOp1 = mTec >= reqTec1 && mDoc >= reqDoc1 && mTot >= (reqTec1 + reqDoc1);
    const passOp2 = mTec >= reqTec2 && mDoc >= reqDoc2 && mTot >= (reqTec2 + reqDoc2);
    const def1 = Math.max(0, reqTec1 - mTec) + Math.max(0, reqDoc1 - mDoc) + Math.max(0, (reqTec1 + reqDoc1) - mTot);
    const def2 = Math.max(0, reqTec2 - mTec) + Math.max(0, reqDoc2 - mDoc) + Math.max(0, (reqTec2 + reqDoc2) - mTot);
    const minDeficit = Math.min(def1, def2);

    const effTec = Math.min(mTec, Math.max(reqTec1, reqTec2) + 6);
    const effDoc = Math.min(mDoc, Math.max(reqDoc1, reqDoc2) + 6);

    let score = 0;
    if (passOp1) score += 100000;
    if (passOp2) score += 80000;
    score -= minDeficit * 1000;
    score += (effTec + effDoc) * 10 + mTot;
    return score;
  };

  const n = overlapWindows.length;
  let bestChoice = overlapWindows.map((ov) => (forced[ov.key] || ov.items[0].id));
  let bestScore = -Infinity;

  if (n <= 10) {
    const current = new Array(n);
    const dfs = (idx) => {
      if (idx === n) {
        const sc = scoreAssignment(current);
        if (sc > bestScore) { bestScore = sc; bestChoice = [...current]; }
        return;
      }
      const items = itemsOf(overlapWindows[idx]);
      for (let i = 0; i < items.length; i++) { current[idx] = items[i].id; dfs(idx + 1); }
    };
    dfs(0);
  } else {
    bestScore = scoreAssignment(bestChoice);
    for (let pass = 0; pass < 3; pass++) {
      for (let idx = 0; idx < n; idx++) {
        const items = itemsOf(overlapWindows[idx]);
        for (let i = 0; i < items.length; i++) {
          const candChoice = [...bestChoice];
          candChoice[idx] = items[i].id;
          const sc = scoreAssignment(candChoice);
          if (sc > bestScore) { bestScore = sc; bestChoice = candChoice; }
        }
      }
    }
  }

  overlapWindows.forEach((ov, idx) => { plan[ov.key] = bestChoice[idx]; });
  return plan;
}

function subtractRangeFromIntervals(intervals, cutStart, cutEnd) {
  const result = [];
  const cs = cutStart.getTime();
  const ce = cutEnd.getTime();
  intervals.forEach((iv) => {
    const s = iv.start.getTime();
    const e = iv.end.getTime();
    if (e < cs || s > ce) { result.push(iv); return; }
    if (s < cs) {
      const leftEnd = new Date(cs - 86400000);
      if (leftEnd >= iv.start) result.push({ start: iv.start, end: leftEnd });
    }
    if (e > ce) {
      const rightStart = new Date(ce + 86400000);
      if (iv.end >= rightStart) result.push({ start: rightStart, end: iv.end });
    }
  });
  return result;
}

function resolveOverlapGroup(ovWindow, decision, context = {}) {
  const ids = ovWindow.items.map((x) => x.id);
  const mode = decision?.mode || "convenient";
  if (mode === "one") {
    const winnerId = decision?.winnerId && ids.includes(decision.winnerId) ? decision.winnerId : ids[0];
    return { mode: "one", activeIds: new Set([winnerId]), chosenId: winnerId };
  }
  if (mode === "both") return { mode: "both", activeIds: new Set(ids), chosenId: null };
  const best = pickMostConvenientEvidence(ovWindow.items, { ...context, ovKey: ovWindow.key });
  const chosenId = best ? best.id : ids[0];
  return { mode: "convenient", activeIds: new Set([chosenId]), chosenId };
}

function sumIntervals(intervals, mergeOverlaps) {
  const valid = intervals.filter((iv) => iv.start && iv.end && iv.end >= iv.start);
  if (!valid.length) return 0;
  if (!mergeOverlaps) return +valid.reduce((acc, iv) => acc + calcMonths(iv.start, iv.end), 0).toFixed(2);
  return +mergeIntervalsList(valid).reduce((acc, iv) => acc + iv.meses, 0).toFixed(2);
}

// =========================================================================
// AUDITORÍA DEEPSEEK: NBC (SNIES COLOMBIA) + PERTINENCIA POR CONJUNTO NBC
// =========================================================================
function extractJsonObject(rawText) {
  if (!rawText) return {};
  let cleaned = String(rawText).trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) cleaned = fenceMatch[1].trim();
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("La respuesta de DeepSeek no contenía un JSON válido.");
  }
}

function getPreviousEvaluationInfo(idInscripcion) {
  const key = String(idInscripcion || "").trim();
  if (!key) return null;

  let maxVer = 0;
  let lastRecord = null;

  const evalList = (typeof fvState !== "undefined" && Array.isArray(fvState.evaluaciones)) ? fvState.evaluaciones : [];
  const histList = (typeof fvState !== "undefined" && Array.isArray(fvState.historialAuditoria)) ? fvState.historialAuditoria : [];

  evalList.forEach((r) => {
    if (String(r.id_inscripcion || "").trim() === key) {
      const v = Number(r.version_revision) || 1;
      if (v >= maxVer) {
        maxVer = v;
        lastRecord = r;
      }
    }
  });

  histList.forEach((r) => {
    if (String(r.id_inscripcion || "").trim() === key) {
      const v = Number(r.version_revision) || 1;
      if (v >= maxVer) {
        maxVer = v;
        lastRecord = r;
      }
    }
  });

  if (maxVer === 0) return null;
  return {
    currentVersion: maxVer,
    nextVersion: maxVer + 1,
    lastRecord
  };
}

function updateVersionControlBannerForBatch() {
  const banner = $("versionControlBanner");
  const textEl = $("versionControlText");
  const badgeEl = $("versionControlBadge");
  if (!banner || !textEl || !badgeEl) return;

  if (!state.candidates || !state.candidates.length) {
    textEl.innerHTML = '<strong>Control de trazabilidad y versiones:</strong> Las postulaciones nuevas inician en <code>Versión 1</code>. Si agregas o re-evalúas hojas de vida ya evaluadas previamente en Sheets, el sistema te alertará y asignará automáticamente la siguiente versión (<code>v2</code>, <code>v3</code>...) sin borrar dictámenes anteriores.';
    badgeEl.textContent = "v1 · Nueva / Automática";
    badgeEl.className = "badge badge-educacion";
    return;
  }

  const prevMatches = [];
  state.candidates.forEach((c) => {
    const info = getPreviousEvaluationInfo(c.id_postulacion);
    if (info) {
      prevMatches.push({
        id: c.id_postulacion,
        nombre: c.aspirante,
        prevVer: info.currentVersion,
        nextVer: info.nextVersion,
        prevVeredicto: info.lastRecord?.veredicto_final || "—",
        prevEvaluador: info.lastRecord?.evaluador || "—"
      });
    }
  });

  if (prevMatches.length > 0) {
    const sample = prevMatches
      .slice(0, 3)
      .map((m) => `<code>${escapeHtml(m.id)}</code> (actual v${m.prevVer}: ${escapeHtml(m.prevVeredicto)} → guardará como <strong>v${m.nextVer}</strong>)`)
      .join(" · ");
    const extraTxt = prevMatches.length > 3 ? ` y ${prevMatches.length - 3} más` : "";
    textEl.innerHTML = `<strong>Alerta de re-evaluación detectada (${prevMatches.length} postulación(es) ya evaluada(s)):</strong> ${sample}${extraTxt}. Se conservará el historial intacto y se registrará la nueva versión incremental.`;
    badgeEl.textContent = `Re-evaluación · v${Math.max(...prevMatches.map((m) => m.nextVer))}`;
    badgeEl.className = "badge badge-warning";
  } else {
    textEl.innerHTML = `<strong>Postulaciones nuevas (${state.candidates.length}):</strong> Ninguna de las inscripciones cargadas tiene evaluación previa en Sheets. Se registrarán como <code>Versión 1</code>.`;
    badgeEl.textContent = "Versión 1 · Nuevo registro";
    badgeEl.className = "badge badge-success";
  }
}

function getDeepSeekWorkerUrl() {
  const inputVal = ($("cfWorkerUrl")?.value || "").trim();
  if (inputVal) return inputVal;
  return String(localStorage.getItem("banin_cf_worker_url") || "").trim();
}

async function callDeepSeekAuditChunk(apiKey, masterPayload, candidatesChunk, workerUrl = "") {
  const payload = {
    perfil_requerido: masterPayload.perfil_requerido,
    requisitos_minimos_meses: masterPayload.requisitos_minimos_meses,
    nbc_habilitados_detectados: masterPayload.nbc_habilitados_detectados,
    aspirantes: candidatesChunk
  };

  const messages = [
    {
      role: "system",
      content: `Eres auditor de contratación SENA (BanIn Colombia). Evalúa con precisión normativa bajo tres reglas estrictas:

1) NBC (Núcleo Básico de Conocimiento SNIES) en títulos:
- Verifica si los títulos de educación superior pertenecen a alguno de los NBC habilitados en perfil_requerido.
- Identifica el título vinculante en este orden: 1) profesión que coincide con el perfil (ingeniería, administración, etc.); 2) cualquier profesional universitario del NBC; 3) tecnólogo. Si ninguno cumple, indícalo en observacion con la frase REVISAR TÍTULO: no está en el NBC.

2) Regla de Corte por Grado + Pertinencia de Experiencia Técnica por Conjunto de NBC:
- EXPERIENCIA ATEMPORAL: toda experiencia técnica se suma en su totalidad, sin importar si fue antes o después de fecha_grado_habilitante. Las prácticas (etapa práctica, práctica empresarial, contrato de aprendizaje) cuentan como técnica si se relacionan con el oficio o con la familia del NBC: el practicante se suma como técnica. La docencia y el instructor SENA cuentan solo después de fecha_grado_habilitante, para todos los candidatos.
- FAMILIA MULTIMEDIA: texto, audio (radio), gráfico, gráfico animado y video pertenecen a la misma familia del NBC. Una experiencia en cualquiera de ellos cuenta como experiencia técnica pertinente, aunque el cargo sea distinto.
- Experiencia técnica: es pertinente si la ocupación o las funciones se relacionan con el oficio del NBC habilitado por el perfil. Una ocupación de la misma familia cuenta aunque el cargo tenga otro nombre (en multimedia: diseñadores gráficos, graficadores, locutores, productores o realizadores audiovisuales, animadores, editores de video).
- Funciones no especificadas: se asume que se relacionan con el objeto del contrato. Marca pertinente, no excluyas por falta de detalle.
- Excluye solo si la ocupación es claramente ajena a todas las familias del NBC del perfil.
- Licenciados (matemáticas, física, comunicación, idiomas, filosofía, etc.): sus ocupaciones relacionadas con su área cuentan como técnica. Su tiempo docente también cuenta como técnica, según la regla de licenciado.
- Docencia e instructor SENA son pertinentes solo si son posteriores a fecha_grado_habilitante.
- CONJUNTO DE NBC: Evalúa si el cargo, ocupación o funciones pertenecen al CONJUNTO de disciplinas/áreas del NBC habilitado por el perfil.

3) Resolución de Solapamientos (solo se excluyen experiencias de la misma naturaleza: técnica con técnica, y docencia con instructor SENA o docencia. Técnica y docencia siempre suman por aparte):
- Si hay cruces dentro de la misma naturaleza en solapamientos_post_grado, las experiencias solapadas se excluyen mutuamente en ese rango. Propón cuál conservar, buscando que el candidato cumpla los requisitos.

Responde ÚNICAMENTE JSON válido con esta estructura:
{
  "resultados": [
    {
      "uid": "...",
      "evaluacion_titulos": [
        { "id": "EDU-1", "nbc_coincide": true, "nbc_snies_asignado": "Administración", "motivo_nbc": "..." }
      ],
      "experiencias_excluidas": [
        { "id": "EXP-2", "motivo": "Razón concreta" }
      ],
      "resolucion_solapamientos": [
        { "key": "clave_exacta_del_cruce", "id_mas_conveniente": "EXP-1", "motivo": "Explicación breve." }
      ],
      "observacion": "Breve resumen"
    }
  ]
}`
    },
    { role: "user", content: JSON.stringify(payload) }
  ];

  const useWorker = Boolean(workerUrl);
  const endpoint = useWorker ? workerUrl : "https://api.deepseek.com/chat/completions";
  const headers = { "Content-Type": "application/json" };
  if (useWorker) {
    headers["x-banin-client"] = "suite-banin-v61";
    if (apiKey) headers["x-deepseek-key"] = apiKey;
  } else {
    headers["Authorization"] = `Bearer ${apiKey}`;
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: "deepseek-chat",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages
    })
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message || data?.error || data?.message || `HTTP ${res.status}`);
  return extractJsonObject(data?.choices?.[0]?.message?.content || "");
}

async function runBatchAIAudit() {
  if (isReadOnlyRole()) return;
  const apiKey = ($("apiKey")?.value || "").trim();
  const workerUrl = getDeepSeekWorkerUrl();
  if (!apiKey && !workerUrl) {
    alert("Configura la URL de tu Cloudflare Worker o ingresa tu DeepSeek API Key para auditar NBC y pertinencia con IA.");
    ($("cfWorkerUrl") || $("apiKey"))?.focus();
    return;
  }
  if (!state.candidates.length) {
    alert("Primero carga al menos una hoja de vida en Excel.");
    return;
  }

  const btn = $("btnAuditBatchAI");
  const prevText = btn.textContent;
  btn.disabled = true;

  try {
    const reqsInfo = {
      opcion_1: { tecnica_min_meses: Number($("reqTec1").value) || 0, docente_min_meses: Number($("reqDoc1").value) || 0 },
      opcion_2: { tecnica_min_meses: Number($("reqTec2").value) || 0, docente_min_meses: Number($("reqDoc2").value) || 0 }
    };

    const masterPayload = {
      perfil_requerido: state.masterPerfil,
      requisitos_minimos_meses: reqsInfo,
      nbc_habilitados_detectados: state.masterNBCInfo.requiredNBCs
    };

    const allMappedCandidates = state.candidates.map((c) => {
      const gradDate = c.eval && c.eval.habilitante ? c.eval.habilitante.fecha_grado : "";
      const overlaps = (c.eval && c.eval.overlapWindows ? c.eval.overlapWindows : []).map((ov) => ({
        key: ov.key, inicio: formatDateISO(ov.start), fin: formatDateISO(ov.end), meses_solapados: ov.meses,
        en_conflicto: ov.items.map((it) => ({ id: it.id, categoria: it.categoria, titulo: it.label, meses_post_totales_exp: it.totalPostMeses }))
      }));
      return {
        uid: c.uid, aspirante: c.aspirante, fecha_grado_habilitante: gradDate, licenciado_paralelo: Boolean(c.eval && c.eval.allowCrossTecDoc),
        titulos: c.formacion_formal.map((f) => ({ id: f.id, nivel: f.nivel, titulo: f.titulo, graduado: f.graduado })),
        experiencias: c.experiencias.map((e) => {
          const pExp = c.eval && c.eval.partitionedExps ? c.eval.partitionedExps.find((pe) => pe.id === e.id) : null;
          return {
            id: e.id, categoria: e.categoria, titulo: e.titulo, ocupacion: e.ocupacion,
            fecha_inicio: e.fecha_inicio, fecha_fin: e.fecha_fin || (e.actual ? "actual" : ""),
            meses_post_grado: pExp ? pExp.mesesPost : null,
            solo_pregrado: Boolean(gradDate && e.fecha_fin && e.fecha_fin < gradDate),
            funciones: (e.funciones || "").slice(0, 260)
          };
        }),
        solapamientos_post_grado: overlaps
      };
    });

    const chunkSize = 4;
    const totalChunks = Math.ceil(allMappedCandidates.length / chunkSize);

    for (let i = 0; i < totalChunks; i++) {
      btn.textContent = `Auditando lote IA (${i + 1}/${totalChunks})...`;
      const chunk = allMappedCandidates.slice(i * chunkSize, (i + 1) * chunkSize);
      const parsed = await callDeepSeekAuditChunk(apiKey, masterPayload, chunk, workerUrl);

      (parsed.resultados || []).forEach((r) => {
        const cand = state.candidates.find((c) => c.uid === r.uid);
        if (!cand) return;

        (r.evaluacion_titulos || []).forEach((et) => {
          const deg = cand.formacion_formal.find((f) => f.id === et.id);
          if (deg) {
            deg.aiNbcStatus = et.nbc_coincide ? "COINCIDE" : "NO_COINCIDE";
            deg.aiMatchedNBC = et.nbc_snies_asignado || "";
            deg.aiNbcReason = et.motivo_nbc || "";
          }
        });

        const excludedMap = new Map();
        (r.experiencias_excluidas || []).forEach((ex) => {
          if (typeof ex === "string") excludedMap.set(ex, "No pertinente según análisis IA.");
          else if (ex && ex.id) excludedMap.set(ex.id, ex.motivo || "No pertinente según análisis IA.");
        });

        cand.experiencias.forEach((e) => {
          if (excludedMap.has(e.id)) { e.aiPertinente = false; e.aiMotivo = excludedMap.get(e.id); }
          else { e.aiPertinente = true; e.aiMotivo = ""; }
        });

        if (Array.isArray(r.resolucion_solapamientos)) {
          if (!cand.overlapDecisions) cand.overlapDecisions = {};
          r.resolucion_solapamientos.forEach((rs) => {
            if (rs && rs.key && rs.id_mas_conveniente) {
              cand.overlapDecisions[rs.key] = {
                mode: "one", winnerId: rs.id_mas_conveniente, aiSuggestedId: rs.id_mas_conveniente,
                aiReason: rs.motivo || "Propuesta por DeepSeek para equilibrar requisitos mínimos."
              };
            }
          });
        }
        if (r.observacion) cand.aiObservacion = r.observacion;
      });
    }

    state.aiAuditExecuted = true;
    state.candidates.forEach((c) => { c.eval = evaluateCandidate(c); });
    state.candidates.sort(compareCandidatesByMerit);
    if (state.candidates.length > 0) {
      state.selectedUid = state.candidates[0].uid;
    }

    recalculateAndRenderAll();
    updateVersionControlBannerForBatch();

    const acc = $("inspectorAccordion");
    if (acc) {
      acc.classList.remove("hidden");
      acc.setAttribute("open", "");
    }
    const ws = $("inspectorWorkspace");
    if (ws) {
      ws.classList.remove("hidden");
      ws.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  } catch (err) {
    console.error("DeepSeek audit error:", err);
    alert("Error al consultar DeepSeek: " + (err && err.message ? err.message : String(err)));
  } finally {
    btn.disabled = false;
    btn.textContent = prevText || "Auditar NBC y pertinencia con DeepSeek";
  }
}

function getEvaluatorSignature() {
  if (!state.currentUser) return "evaluador";
  const nombre = String(state.currentUser.nombre_completo || "").trim();
  const usuario = String(state.currentUser.usuario || "").trim();
  if (nombre && usuario && nombre.toLowerCase() !== usuario.toLowerCase()) {
    return `${nombre} (${usuario})`;
  }
  return nombre || usuario || "evaluador";
}

function exportCSV() {
  if (!state.candidates.length) return;
  const auditor = getEvaluatorSignature();
  const headers = [
    "Puesto_Merito", "ID_Inscripcion", "Aspirante", "Archivo", "Necesidad",
    "Titulo_Habilitante", "Estado_NBC", "Fecha_Grado",
    "Exp_SENA_Meses", "Exp_Docente_Ext_Meses", "Exp_Docente_Mas_SENA_Meses",
    "Exp_Tecnica_Neta_Meses", "Total_Evaluado_Meses", "Dictamen", "Motivo", "Evaluador", "Version_Revision"
  ];
  const lines = [headers.join(";")];
  state.candidates.forEach((c, idx) => {
    const ev = c.eval;
    const prev = getPreviousEvaluationInfo(c.id_postulacion);
    const nextVer = prev ? prev.nextVersion : 1;
    const row = [
      idx + 1, c.id_postulacion, c.aspirante, c.fileName, c.necesidad,
      ev.habilitante ? ev.habilitante.titulo : "Ninguno", ev.nbcAnalysis.status,
      ev.habilitante ? ev.habilitante.fecha_grado : "",
      ev.mSenaNeto.toFixed(2), ev.mDocExternaNeto.toFixed(2), ev.mDocSenaNeto.toFixed(2),
      ev.mTecNeto.toFixed(2), ev.mTotalNeto.toFixed(2),
      ev.status, ev.motivo, auditor, nextVer
    ].map((v) => `"${String(v || "").replace(/"/g, '""')}"`);
    lines.push(row.join(";"));
  });
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `dictamen_merito_banin_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// =========================================================================
// EXPORTACIÓN DE LOG ESTRUCTURADO (16 COLUMNAS) Y CARGA A GOOGLE SHEETS
// =========================================================================
function getLocalISOWithOffset() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}-05:00`;
}

function buildBatchLogRecords() {
  const ts = getLocalISOWithOffset();
  const evaluador = getEvaluatorSignature();
  const regDoc = $("ruleDocSena")?.checked ? "B" : "A";
  const regFus = "siempre (misma naturaleza)";
  const regCru = "por candidato (título habilitante)";

  return state.candidates.map((c, idx) => {
    const ev = c.eval;
    const isCumple = ev.status === "CUMPLE";
    const tituloStr = ev.habilitante
      ? `${ev.habilitante.titulo} (${ev.nbcAnalysis.matchedNBCs.join(", ") || ev.nbcAnalysis.status})`
      : "Sin título habilitante";

    const prevInfo = getPreviousEvaluationInfo(c.id_postulacion);
    const versionRevision = prevInfo ? prevInfo.nextVersion : 1;
    const rutaEval = state.aiAuditExecuted ? "F1 -> F3 (IA)" : "F1 -> F3 (sin soportes)";

    return {
      timestamp_evaluacion: ts,
      evaluador,
      version_revision: versionRevision,
      id_inscripcion: c.id_postulacion,
      codigo_nec: c.necesidad || state.masterNecesidad || "",
      nombre_aspirante: c.aspirante,
      veredicto_final: isCumple ? "CUMPLE" : "NO CUMPLE",
      causal_no_cumple: isCumple ? "" : ev.motivo,
      meses_tecnicos_validados: 0,
      meses_docentes_validados: 0,
      resumen_ejecutivo: `Puesto mérito #${idx + 1} (v${versionRevision}). ${ev.motivo} Exp. Técnica neta HV: ${ev.mTecNeto.toFixed(2)} m; Docencia+SENA neta HV: ${ev.mDocNeto.toFixed(2)} m (SENA: ${ev.mSenaNeto.toFixed(2)} m).`,
      observaciones_evaluador: `Reglas: docencia=${regDoc}; fusion=${regFus}; cruce=${regCru} | HV_neta=(tec:${ev.mTecNeto.toFixed(2)}m, doc+SENA:${ev.mDocNeto.toFixed(2)}m, sena:${ev.mSenaNeto.toFixed(2)}m)`,
      veredicto_fase2: "SIN SOPORTES (F1->F3)",
      fecha_grado_usada: ev.habilitante ? ev.habilitante.fecha_grado : "",
      institucion_habilitante: ev.habilitante ? (ev.habilitante.institucion || "") : "",
      ruta_evaluacion: rutaEval,
      accion_auditoria: versionRevision > 1 ? `REEVALUACION_HV_V${versionRevision}` : "EVALUACION_LOTE_HV",
      _snapshot_cierre: buildCandidateCierreSnapshot(c, idx, versionRevision, ts, evaluador),
      _extra_evaluaciones: {
        titulos_academicos: tituloStr,
        meses_tecnicos_brutos: +ev.mTecNeto.toFixed(2),
        meses_docentes_brutos: +ev.mDocExternaNeto.toFixed(2),
        meses_instructor_sena: +ev.mSenaNeto.toFixed(2),
        soportes_completos: "No evaluado (Salto F1->F3)",
        resumen_fase2: `Salto directo F1->F3 por lote (v${versionRevision}): 0.00 m validados documentalmente (HV neta: ${ev.mTecNeto.toFixed(2)} m téc, ${ev.mDocNeto.toFixed(2)} m doc+SENA).`
      }
    };
  });
}

function exportBatchLogData() {
  if (!state.aiAuditExecuted || !state.candidates.length) return;
  const records = buildBatchLogRecords();
  const headers = [
    "timestamp_evaluacion", "evaluador", "version_revision", "id_inscripcion",
    "codigo_nec", "nombre_aspirante", "veredicto_final", "causal_no_cumple",
    "meses_tecnicos_validados", "meses_docentes_validados", "resumen_ejecutivo",
    "observaciones_evaluador", "veredicto_fase2", "fecha_grado_usada",
    "ruta_evaluacion", "accion_auditoria"
  ];
  const lines = [headers.join("\t")];
  records.forEach((r) => {
    lines.push(headers.map((h) => String(r[h] ?? "").replace(/[\r\n\t]+/g, " ")).join("\t"));
  });
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/tab-separated-values;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const necTag = (state.masterNecesidad || "lote").replace(/[^a-zA-Z0-9_-]/g, "_");
  a.download = `log_evaluacion_hv_${necTag}_${new Date().toISOString().slice(0, 10)}.tsv`;
  a.click();
  URL.revokeObjectURL(url);
}

async function uploadBatchResultsToSheets() {
  if (isReadOnlyRole() || !state.aiAuditExecuted || !state.candidates.length) return;
  if (!state.currentUser || !state.currentUser.usuario) {
    alert("Debes iniciar sesión como Evaluador o Administrador antes de cargar resultados.");
    return;
  }

  if (typeof fvState !== "undefined" && !fvState.liveSynced && typeof syncFuentesVerdadFromSheets === "function") {
    await syncFuentesVerdadFromSheets();
  }

  const registros = buildBatchLogRecords();
  const reevals = registros.filter((r) => Number(r.version_revision) > 1);

  if (reevals.length > 0) {
    const lista = reevals
      .slice(0, 5)
      .map((r) => `• ${r.id_inscripcion} (${r.nombre_aspirante}) → pasará a Versión ${r.version_revision}`)
      .join("\n");
    const extra = reevals.length > 5 ? `\n... y ${reevals.length - 5} postulación(es) más.` : "";
    const confirmar = confirm(
      `Atención: ${reevals.length} postulación(es) de este lote ya tenían evaluación previa en Google Sheets:\n\n${lista}${extra}\n\nNo se borrará ningún registro anterior; se guardará como una nueva versión incremental. ¿Deseas continuar?`
    );
    if (!confirmar) return;
  }

  const btn = $("btnCargarResultados");
  const prevText = btn ? btn.textContent : "Cargar resultados";
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Cargando a Sheets...";
  }

  try {
    const res = await fetch(AUTH_WEBAPP_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        accion: "guardar_evaluacion_lote",
        usuario: state.currentUser.usuario,
        nombre_evaluador: state.currentUser.nombre_completo || state.currentUser.usuario,
        rol: state.currentUser.rol,
        registros
      })
    });

    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error("Respuesta no válida del servidor Google Apps Script.");
    }

    if (!data || !data.ok) {
      throw new Error(data?.error || "Error al guardar el lote en Google Sheets.");
    }

    const reevalMsg = (data.reevaluaciones || reevals.length) > 0
      ? ` (${data.reevaluaciones || reevals.length} registrada(s) como nueva versión incremental)`
      : "";
    alert(`Sincronización exitosa (${data.evaluador || getEvaluatorSignature()}): ${data.actualizados ?? registros.length} postulación(es) guardada(s) en Evaluaciones e Historial_Auditoria${reevalMsg}.`);
    $("batchReadyToast")?.classList.add("hidden");

    if (typeof syncFuentesVerdadFromSheets === "function") {
      await syncFuentesVerdadFromSheets();
      updateVersionControlBannerForBatch();
    }
  } catch (err) {
    console.error("Error cargando lote a Sheets:", err);
    alert("No se pudieron cargar los resultados a Google Sheets: " + (err && err.message ? err.message : String(err)));
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = prevText;
    }
  }
}

async function registrarNuevoEvaluadorEnSheets({ id_usuario, nombre_completo, usuario, clave, rol = "evaluador", activo = "SI" }) {
  if (!state.currentUser || state.currentUser.rol !== "admin") {
    throw new Error("Solo un usuario con rol 'admin' puede registrar evaluadores.");
  }

  const res = await fetch(AUTH_WEBAPP_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      accion: "registrar_usuario",
      solicitante: state.currentUser.usuario,
      rol_solicitante: state.currentUser.rol,
      id_usuario,
      nombre_completo,
      nuevo_usuario: usuario,
      clave,
      rol,
      activo
    })
  });

  const text = await res.text();
  const data = JSON.parse(text);
  if (!data || !data.ok) {
    throw new Error(data?.error || "No se pudo registrar el usuario en Google Sheets.");
  }
  return data;
}


function buildCandidateCierreSnapshot(c, idx, versionRevision, ts, evaluador) {
  const ev = c.eval || {};
  const gradStr = ev.gradDate ? formatDateISO(ev.gradDate) : (ev.habilitante?.fecha_grado || "");
  return {
    id_inscripcion: c.id_postulacion,
    codigo_nec: c.necesidad || state.masterNecesidad || "",
    aspirante: c.aspirante,
    fileName: c.fileName || "",
    puesto_merito: idx + 1,
    version_revision: versionRevision,
    timestamp_evaluacion: ts,
    evaluador,
    perfil_requerido: candOrMasterPerfil(c),
    fecha_formalizacion: ev.effectiveCutoffStr || c.fecha_formalizacion || "",
    fecha_grado: gradStr,
    institucion_habilitante: ev.habilitante ? (ev.habilitante.institucion || "") : "",
    status: ev.status || "NO CUMPLE",
    motivo: ev.motivo || "",
    nbc_status: ev.nbcAnalysis?.status || "",
    matched_nbcs: ev.nbcAnalysis?.matchedNBCs || [],
    habilitante: ev.habilitante ? {
      titulo: ev.habilitante.titulo,
      institucion: ev.habilitante.institucion,
      nivel: ev.habilitante.nivel,
      fecha_grado: ev.habilitante.fecha_grado
    } : null,
    meses: {
      tecnico_neto: +(ev.mTecNeto || 0).toFixed(2),
      docente_externo_neto: +(ev.mDocExternaNeto || 0).toFixed(2),
      sena_neto: +(ev.mSenaNeto || 0).toFixed(2),
      docente_mas_sena_neto: +(ev.mDocSenaNeto || 0).toFixed(2),
      docente_computado_neto: +(ev.mDocNeto || 0).toFixed(2),
      total_neto: +(ev.mTotalNeto || 0).toFixed(2),
      solape_cruzado: +(ev.solapeCruzado || 0).toFixed(2)
    },
    reglas: {
      reglas_version: "2026-v12-practicas-como-tecnica-ajuste-manual-trazable",
      doc_incluye_sena: Boolean($("ruleDocSena")?.checked),
      fusionar_traslapes: true,
      permitir_cruce_tec_doc: Boolean(ev.allowCrossTecDoc),
      licenciado_fuente: ev.licenciado ? ev.licenciado.source : "",
      req_tec_1: Number($("reqTec1")?.value) || 0,
      req_doc_1: Number($("reqDoc1")?.value) || 0,
      req_tec_2: Number($("reqTec2")?.value) || 0,
      req_doc_2: Number($("reqDoc2")?.value) || 0
    },
    formacion_formal: (c.formacion_formal || []).map((f) => ({
      titulo: f.titulo || "",
      institucion: f.institucion || "",
      nivel: f.nivel || "",
      fecha_grado: f.fecha_grado || "",
      nbc_detected: f.nbc_detected || ""
    })),
    experiencias: (ev.partitionedExps || []).map((x) => ({
      id: x.id || "",
      titulo: x.titulo || "",
      institucion: x.institucion || "",
      categoria: x.categoria || "tecnica",
      fecha_inicio: x.fecha_inicio || "",
      fecha_fin: x.fecha_fin || "",
      soporte: x.soporte || "",
      isPertinent: Boolean(x.isPertinent),
      pertSource: x.pertSource || "",
      pertReason: x.pertReason || "",
      ajuste_manual: (x.manualPertinente === true || x.manualPertinente === false) ? { pertinente: x.manualPertinente, meses: typeof x.manualMeses === "number" ? x.manualMeses : null, justificacion: x.manualJustificacion || "", fecha: x.manualFecha || "" } : null,
      meses_automaticos: +(x.mesesAuto || 0).toFixed(2),
      mesesPre: +(x.mesesPre || 0).toFixed(2),
      mesesPost: +(x.mesesPost || 0).toFixed(2),
      mesesValidos: +(x.mesesValidos || 0).toFixed(2),
      preSeg: x.preSeg ? { start: formatDateISO(x.preSeg.start), end: formatDateISO(x.preSeg.end), meses: +(x.mesesPre || 0).toFixed(2) } : null,
      postSegments: (x.postSegments || []).map((seg) => ({
        start: formatDateISO(seg.start),
        end: formatDateISO(seg.end),
        meses: calcMonths(seg.start, seg.end)
      }))
    })),
    overlapWindows: (ev.overlapWindows || []).map((ov) => ({
      key: ov.key,
      start: formatDateISO(ov.start),
      end: formatDateISO(ov.end),
      meses: +(ov.meses || 0).toFixed(2),
      mode: ov.resolution?.mode || "convenient",
      chosenId: ov.resolution?.chosenId || ""
    }))
  };
}

function candOrMasterPerfil(c) {
  return (c && c.perfil_requerido && c.perfil_requerido.trim()) || state.masterPerfil || "";
}

// ============================================================================
// BanIn SENA · Ayudante para validación de perfiles (app.js)
// Dividido desde artefacto20.html en arquitectura modular de 3 archivos:
//   1) index.html  2) app.css  3) app.js
// ============================================================================

if (window.pdfjsLib) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
    }

    const SNIES_NBC_CATALOG = [
      { codigo: "69", nbc: "ADMINISTRACIÓN", area: "Economía", equivalentes: ["Administración de Empresas", "Mercadeo"] },
      { codigo: "612", nbc: "CONTADURÍA PÚBLICA", area: "Economía", equivalentes: ["Contaduría Pública", "Contabilidad y Finanzas"] },
      { codigo: "611", nbc: "ECONOMÍA", area: "Economía", equivalentes: ["Economía", "Economía y Finanzas"] },
      { codigo: "827", nbc: "INGENIERÍA DE SISTEMAS, TELEMÁTICA Y AFINES", area: "Ingeniería", equivalentes: ["Ingeniería de Sistemas", "Ingeniería de Software", "Ingeniería Telemática"] },
      { codigo: "821", nbc: "INGENIERÍA ADMINISTRATIVA Y AFINES", area: "Ingeniería", equivalentes: ["Ingeniería Administrativa", "Ingeniería Comercial", "Logística"] },
      { codigo: "830", nbc: "INGENIERÍA INDUSTRIAL Y AFINES", area: "Ingeniería", equivalentes: ["Ingeniería Industrial", "Ingeniería de Producción", "SST"] },
      { codigo: "829", nbc: "INGENIERÍA ELECTRÓNICA, TELECOMUNICACIONES Y AFINES", area: "Ingeniería", equivalentes: ["Ingeniería Electrónica", "Ingeniería de Telecomunicaciones"] },
      { codigo: "937", nbc: "MATEMÁTICAS, ESTADÍSTICA Y AFINES", area: "Ciencias", equivalentes: ["Estadística", "Matemáticas Aplicadas"] },
      { codigo: "555", nbc: "BIBLIOTECOLOGÍA, OTROS DE CIENCIAS SOCIALES Y HUMANAS", area: "Ciencias Sociales", equivalentes: ["Gestión Documental", "Archivística"] },
      { codigo: "569", nbc: "SOCIOLOGÍA, TRABAJO SOCIAL Y AFINES", area: "Ciencias Sociales", equivalentes: ["Trabajo Social", "Sociología"] },
      { codigo: "556", nbc: "CIENCIA POLÍTICA, RELACIONES INTERNACIONALES", area: "Ciencias Sociales", equivalentes: ["Ciencias Políticas", "Relaciones Internacionales"] },
      { codigo: "557", nbc: "COMUNICACIÓN SOCIAL, PERIODISMO Y AFINES", area: "Ciencias Sociales", equivalentes: ["Comunicación Social", "Periodismo"] },
      { codigo: "27", nbc: "DISEÑO", area: "Bellas Artes", equivalentes: ["Diseño Gráfico", "Diseño Multimedia", "Producción de Multimedia"] },
      { codigo: "26", nbc: "PUBLICIDAD Y AFINES", area: "Bellas Artes", equivalentes: ["Publicidad", "Mercadeo"] }
    ];

    const DEFAULT_SHEETS_URL = "https://script.google.com/macros/s/AKfycbzEaOeMI_rgIClaFQSdOTbgh2w8KnM6YHkV8enguYzJejbC_kA2PTcL-jAKq-4EKuSX/exec";
    let state = { raw: null, evaluation: null, cleanOutput: null, soportes: null, cierreObservaciones: "", maestroCache: new Map() };
    const $ = (id) => document.getElementById(id);

    function recalcIfReady() {
      if (state.raw && state.evaluation && state.evaluation.cumple_perfil) {
        renderApprovedResult(state.raw, state.evaluation);
        if (state.soportes) {
          sincronizarItemsChecklist();
          renderSoportesView();
        }
        if (document.getElementById("view-cierre").classList.contains("active")) {
          renderCierreView();
        }
      }
    }

    const VIEW_STORAGE_KEY = "banin_active_view";
    function activateView(viewId) {
      const views = document.querySelectorAll(".view"); const tabs = document.querySelectorAll(".nav-tab"); let found = false;
      views.forEach((v) => { if (v.id === viewId) { v.classList.add("active"); found = true; } else { v.classList.remove("active"); } });
      if (!found) viewId = "view-hoja-vida";
      tabs.forEach((t) => { t.classList.toggle("active", t.dataset.view === viewId); });
      try { localStorage.setItem(VIEW_STORAGE_KEY, viewId); } catch (e) { /* ignore */ }
      if (viewId === "view-hoja-vida" && state.evaluation && state.evaluation.cumple_perfil) renderGantt();
      if (viewId === "view-soportes") renderSoportesView();
      if (viewId === "view-cierre") renderCierreView();
    }

    function initNav() {
      document.querySelectorAll(".nav-tab").forEach((tab) => { tab.addEventListener("click", () => activateView(tab.dataset.view)); });
      let saved = null; try { saved = localStorage.getItem(VIEW_STORAGE_KEY); } catch (e) { /* ignore */ }
      const validViews = ["view-hoja-vida", "view-soportes", "view-cierre"];
      activateView(validViews.includes(saved) ? saved : "view-hoja-vida");
    }

    (function init() {
      const today = new Date().toISOString().slice(0, 10); $("cutoffDate").value = today;
      const savedKey = localStorage.getItem("deepseek_api_key"); if (savedKey) $("apiKey").value = savedKey;
      $("apiKey").addEventListener("change", (e) => { const val = e.target.value.trim(); if (val) localStorage.setItem("deepseek_api_key", val); else localStorage.removeItem("deepseek_api_key"); });

      const savedEval = localStorage.getItem("banin_evaluador_name") || "Héctor Fabio Hoyos";
      $("evaluadorName").value = savedEval;
      $("evaluadorName").addEventListener("change", (e) => {
        const val = e.target.value.trim() || "Héctor Fabio Hoyos";
        $("evaluadorName").value = val;
        localStorage.setItem("banin_evaluador_name", val);
      });

      const savedSheetsUrl = localStorage.getItem("banin_sheets_url") || DEFAULT_SHEETS_URL;
      $("sheetsWebAppUrl").value = savedSheetsUrl;
      $("sheetsWebAppUrl").addEventListener("change", (e) => {
        const val = e.target.value.trim() || DEFAULT_SHEETS_URL;
        $("sheetsWebAppUrl").value = val;
        localStorage.setItem("banin_sheets_url", val);
      });

      ["cutoffDate", "ruleDocencia", "ruleLicenciados", "ruleFusionar"].forEach((id) => { $(id).addEventListener("change", recalcIfReady); });

      $("btnTheme").addEventListener("click", () => {
        document.body.classList.toggle("dark");
        if (state.evaluation && state.evaluation.cumple_perfil) renderGantt();
        if (state.soportes) renderSoportesView();
        if (document.getElementById("view-cierre").classList.contains("active")) renderCierreView();
      });

      const dropzone = $("dropzone"); const fileInput = $("fileInput");
      dropzone.addEventListener("click", () => fileInput.click());
      dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("dragover"); });
      dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
      dropzone.addEventListener("drop", (e) => { e.preventDefault(); dropzone.classList.remove("dragover"); if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]); });
      fileInput.addEventListener("change", (e) => { if (e.target.files && e.target.files[0]) handleFile(e.target.files[0]); });

      $("btnReset").addEventListener("click", resetUI);
      $("btnEvaluate").addEventListener("click", runDeepSeekEvaluation);
      $("btnDownloadJson").addEventListener("click", downloadJSON);
      $("btnIrSoportesDesdeV1").addEventListener("click", () => activateView("view-soportes"));
      $("btnIrCierreDesdeV1").addEventListener("click", () => activateView("view-cierre"));
      $("btnIrVista1").addEventListener("click", () => activateView("view-hoja-vida"));
      $("btnIrVista1DesdeCierre").addEventListener("click", () => activateView("view-hoja-vida"));
      $("btnDownloadJsonSoportes").addEventListener("click", downloadSoportesJSON);
      $("btnValidarDocumentos").addEventListener("click", validarDocumentosSoportes);
      $("btnCerrarSidebar").addEventListener("click", cerrarSidebarDetalle);
      $("btnDescargarActaCierre").addEventListener("click", downloadActaCierreJSON);
      $("cierreObservaciones").addEventListener("input", (e) => { state.cierreObservaciones = e.target.value; });
      $("btnPingSheets").addEventListener("click", testSheetsConnection);
      $("btnGuardarSheetsV1").addEventListener("click", () => guardarEnGoogleSheets("sheetsStatusV1"));
      $("btnGuardarSheetsRechazoV1").addEventListener("click", () => guardarEnGoogleSheets("sheetsStatusRechazoV1"));
      $("btnIrCierreDesdeRechazoV1").addEventListener("click", () => activateView("view-cierre"));
      $("btnGuardarSheetsCierre").addEventListener("click", () => guardarEnGoogleSheets("sheetsStatusCierre"));

      wireSoporteDropzoneGlobal();
      initNav();
      initAuthSession();
    })();

    function setStatus(html, loading = false) {
      const el = $("statusLine"); if (!html) { el.classList.add("hidden"); el.innerHTML = ""; return; }
      el.classList.remove("hidden"); el.innerHTML = (loading ? '<span class="spinner"></span>' : '') + `<span>${html}</span>`;
    }

    function resetUI() {
      const prevCache = state.maestroCache || new Map();
      state = { raw: null, evaluation: null, cleanOutput: null, soportes: null, cierreObservaciones: "", maestroCache: prevCache };
      $("fileInput").value = ""; $("extractedSection").classList.add("hidden"); $("resultSection").classList.add("hidden");
      $("outOfProfileBox").style.display = "none"; $("btnReset").classList.add("hidden"); $("navBadgeSoportes").classList.add("hidden");
      ["sheetsStatusV1", "sheetsStatusRechazoV1", "sheetsStatusCierre"].forEach((id) => {
        if ($(id)) { $(id).classList.add("hidden"); $(id).innerHTML = ""; }
      });
      if ($("accFormacion")) $("accFormacion").open = true;
      if ($("accExperiencia")) $("accExperiencia").open = true;
      setStatus("");
      renderSoportesView();
      renderCierreView();
    }

    function normalizeText(str) { return String(str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
    function parseKeyValueBlock(text) {
      const obj = {}; if (!text) return obj;
      String(text).split(/\r?\n/).forEach((line) => { const idx = line.indexOf(":"); if (idx > -1) obj[line.slice(0, idx).trim()] = line.slice(idx + 1).trim(); });
      return obj;
    }

    function handleFile(file) {
      resetUI(); setStatus(`Leyendo archivo "${file.name}" localmente...`, true);
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const data = new Uint8Array(evt.target.result); const workbook = XLSX.read(data, { type: "array" });
          const sheetName = workbook.SheetNames.includes("Resumen") ? "Resumen" : workbook.SheetNames[0]; const sheet = workbook.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" }); const parsed = extractStructuredData(rows, file.name);
          state.raw = parsed; renderExtractedPreview(parsed); $("btnReset").classList.remove("hidden");
          setStatus(`Archivo procesado: ${parsed.formacion_formal.length} registros de educación y ${parsed.experiencias.length} de experiencia.`);
          renderSoportesView();
          renderCierreView();
        } catch (err) { setStatus(`Error al leer el archivo: ${err.message}`); }
      };
      reader.readAsArrayBuffer(file);
    }

    function extractPerfilInstructor(rows) {
      const maxSearchRows = Math.min(rows.length, 20);
      for (let r = 0; r < maxSearchRows; r++) {
        const row = rows[r] || [];
        for (let c = 0; c < Math.min(row.length, 6); c++) {
          const cellVal = String(row[c] || "").trim(); const norm = normalizeText(cellVal);
          if (norm.includes("perfil instructor") || norm.includes("perfil del instructor") || norm === "perfil" || norm.startsWith("perfil:")) {
            for (let nextC = c + 1; nextC < row.length; nextC++) { const val = String(row[nextC] || "").trim(); if (val) return { text: val, fuente: `Etiqueta "${cellVal}" (Fila ${r + 1})` }; }
            if (rows[r + 1] && String(rows[r + 1][c] || "").trim()) return { text: String(rows[r + 1][c]).trim(), fuente: `Etiqueta "${cellVal}" (Fila ${r + 2})` };
          }
          if ((norm.startsWith("perfil instructor") || norm.startsWith("perfil profesional")) && cellVal.length > 35) return { text: cellVal, fuente: `Bloque` };
        }
      }
      const fallback = rows[4] && rows[4][1] !== undefined ? String(rows[4][1]).trim() : "";
      return { text: fallback, fuente: fallback ? "Celda B5 (Estándar)" : "No detectado" };
    }

    function extractStructuredData(rows, fileName) {
      const getVal = (r, c) => (rows[r] && rows[r][c] !== undefined ? String(rows[r][c]).trim() : "");
      const idPostulacion = getVal(0, 1); const aspirante = getVal(1, 1); const necesidad = getVal(2, 1); const perfilInfo = extractPerfilInstructor(rows);
      const formacionFormal = [], experiencias = [], descartadosEstructurales = []; let expCounter = 1, eduCounter = 1, startRow = 8;
      for (let r = 0; r < Math.min(rows.length, 15); r++) { if (normalizeText(getVal(r, 0)) === "seccion") { startRow = r + 1; break; } }
      for (let i = startRow; i < rows.length; i++) {
        const seccion = getVal(i, 0), detalleRaw = getVal(i, 4); if (!seccion && !detalleRaw) continue;
        const kv = parseKeyValueBlock(detalleRaw), sec = normalizeText(kv["seccion"] || seccion);
        if (sec === "educacion_formal") {
          const nivel = kv["detalle.nivel"] || "", categoria = kv["detalle.categoria"] || ""; const titulo = kv["detalle.titulo_obtenido"] || kv["detalle.programa"] || kv["titulo"] || "";
          const programa = kv["detalle.programa"] || titulo, institucion = kv["institucion"] || ""; const fechaGrado = kv["detalle.fecha_ultimo_grado"] || kv["fecha_fin"] || "";
          const graduado = kv["graduado"] === "true", enCurso = kv["detalle.en_curso"] === "true";
          if (categoria === "media_secundaria" || normalizeText(nivel).includes("secundaria") || normalizeText(nivel).includes("basica") || normalizeText(titulo).includes("bachiller")) {
            descartadosEstructurales.push({ seccion: sec, titulo: titulo || "Educación básica/media", motivo: "Educación básica o media (AEM)" }); continue;
          }
          formacionFormal.push({ id: `EDU-${eduCounter++}`, categoria, nivel, programa, titulo, institucion, graduado, en_curso: enCurso, fecha_grado: fechaGrado });
        } else if (sec === "experiencia_tecnica" || sec === "experiencia_docente" || sec === "experiencia_instructor_sena") {
          const categoria = kv["detalle.categoria"] || sec.replace("experiencia_", ""); const titulo = kv["titulo"] || "", ocupacion = kv["detalle.ocupacion_nombre"] || "", institucion = kv["institucion"] || "";
          const fechaInicio = kv["fecha_inicio"] || "", fechaFin = kv["fecha_fin"] || "", actual = kv["detalle.actual"] === "true";
          experiencias.push({ id: `EXP-${expCounter++}`, seccion: sec, categoria, titulo, ocupacion, institucion, fecha_inicio: fechaInicio, fecha_fin: fechaFin, actual });
        } else {
          const titulo = kv["titulo"] || kv["detalle.tipo_estudio_nombre"] || sec;
          descartadosEstructurales.push({ seccion: sec, titulo, motivo: "Registro complementario" });
        }
      }
      return { archivo: fileName, id_postulacion: idPostulacion, aspirante, necesidad, perfil_requerido: perfilInfo.text, perfil_fuente: perfilInfo.fuente, formacion_formal: formacionFormal, experiencias, descartados_estructurales: descartadosEstructurales };
    }

    function escapeHtml(str) { return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

    function renderExtractedPreview(data) {
      $("extractedSection").classList.remove("hidden"); $("metaAspirante").textContent = data.aspirante || "Sin nombre"; $("metaId").textContent = data.id_postulacion || "";
      $("metaNecesidad").textContent = data.necesidad || ""; $("metaPerfilFuente").textContent = data.perfil_fuente || ""; $("metaPerfil").textContent = data.perfil_requerido || "Sin descripción de perfil";

      if ($("accFormacion")) $("accFormacion").open = true;
      if ($("accExperiencia")) $("accExperiencia").open = true;
      if ($("badgeCountEdu")) $("badgeCountEdu").textContent = `${data.formacion_formal.length} registro(s)`;
      if ($("badgeCountExp")) $("badgeCountExp").textContent = `${data.experiencias.length} registro(s)`;
      if ($("badgeCountRuido")) $("badgeCountRuido").textContent = `${data.descartados_estructurales.length} descartado(s)`;

      const tbodyEdu = $("tbodyEducacion");
      tbodyEdu.innerHTML = data.formacion_formal.length ? data.formacion_formal.map(e => `<tr><td><span class="badge badge-educacion">${escapeHtml(e.nivel || e.categoria)}</span></td><td><strong>${escapeHtml(e.titulo)}</strong></td><td>${escapeHtml(e.institucion)}</td><td>${e.graduado ? "Graduado" : (e.en_curso ? "En curso" : "No graduado")}</td><td>${escapeHtml(e.fecha_grado || "—")}</td></tr>`).join("") : `<tr><td colspan="5" style="color:var(--danger);font-weight:600;">No se encontraron registros de educación.</td></tr>`;
      const tbodyExp = $("tbodyExperiencia");
      tbodyExp.innerHTML = data.experiencias.length ? data.experiencias.map(x => `<tr><td><span class="badge ${x.categoria === 'docencia' ? 'badge-docente' : (x.categoria === 'instructor_sena' ? 'badge-sena' : 'badge-tecnica')}">${escapeHtml(x.categoria)}</span></td><td><strong>${escapeHtml(x.titulo)}</strong></td><td>${escapeHtml(x.ocupacion)}</td><td>${escapeHtml(x.institucion)}</td><td>${escapeHtml(x.fecha_inicio || "—")}</td><td>${x.actual ? "Actual" : escapeHtml(x.fecha_fin || "—")}</td></tr>`).join("") : `<tr><td colspan="6" style="color:var(--text-muted);">No hay registros.</td></tr>`;
      $("ruidoResumen").textContent = `${data.descartados_estructurales.length} registros descartados.`;
    }

    function limpiarYParsearJSON(texto) {
      let limpio = texto.trim();
      if (limpio.startsWith("```json")) { limpio = limpio.substring(7); }
      else if (limpio.startsWith("```")) { limpio = limpio.substring(3); }
      if (limpio.endsWith("```")) { limpio = limpio.substring(0, limpio.length - 3); }
      return JSON.parse(limpio.trim());
    }

    async function runDeepSeekEvaluation() {
      if (!state.raw) return;
      const apiKey = $("apiKey").value.trim();
      if (!apiKey) { alert("Ingresa tu DeepSeek API Key."); $("apiKey").focus(); return; }

      const model = $("modelSelect").value;
      $("btnEvaluate").disabled = true;
      $("resultSection").classList.add("hidden");
      $("outOfProfileBox").style.display = "none";
      setStatus("Consultando a DeepSeek...", true);

      const payloadForAI = {
        necesidad: state.raw.necesidad,
        perfil_instructor: state.raw.perfil_requerido,
        formacion_formal: state.raw.formacion_formal,
        experiencias: state.raw.experiencias,
        fuente_verdad_snies_nbc: SNIES_NBC_CATALOG
      };

      const systemPrompt = `Eres un auditor experto de perfiles ocupacionales, Núcleos Básicos del Conocimiento (NBC - Clasificación oficial SNIES del Ministerio de Educación Nacional de Colombia) y contratación de instructores SENA (Proceso BanIn).

Se te entrega el objeto "fuente_verdad_snies_nbc" con los códigos oficiales SNIES y sus denominaciones equivalentes.

REGLAS ESTRICTAS DE EVALUACIÓN:
1. COMPUERTA DE PROFESIÓN / FORMACIÓN USANDO FUENTE DE VERDAD SNIES NBC:
   - Determina primero cuál(es) Código(s) y Nombre(s) de NBC SNIES y qué nivel académico mínimo exige el "perfil_instructor" (ej. Técnico, Tecnólogo, Profesional, Especialización).
   - Evalúa si el candidato posee un título o formación que pertenezca al mismo NBC oficial y cumpla el nivel exigido (incluyendo denominaciones institucionales equivalentes dentro del mismo NBC SNIES).
   - Si el candidato tiene cadena de formación en el mismo NBC (ej. Técnico y luego Tecnólogo) y ambos cumplen el nivel mínimo permitido por el perfil, elige como "id_titulo_habilitante" el título pertinente MÁS ANTIGUO que cumpla el nivel exigido. Si el perfil exige estrictamente Tecnólogo o Profesional, elige el título que cumpla ese nivel específico.
   - Indica también si el perfil exige/contempla licenciatura y el candidato es licenciado graduado en área afín ("es_licenciado_afin": true/false).
   - Si el candidato NO cumple con la formación/nivel requerido, marca "cumple_perfil": false.

2. EXTRACCIÓN DE TIEMPOS MÍNIMOS DE EXPERIENCIA EXIGIDOS POR EL PERFIL ("requisitos_experiencia"):
   - Extrae exactamente cuántos meses mínimos exige el "perfil_instructor" (convierte años a meses multiplicando por 12, ej. 2 años = 24 meses; 18 meses = 18):
     * "meses_tecnica_min": número de meses de experiencia técnica/profesional/relacionada exigidos (0 si no exige).
     * "meses_docente_min": número de meses de experiencia docente / instrucción exigidos (0 si no exige).
     * "meses_total_min": número de meses totales combinados si el perfil expresa una bolsa total o alternativa única (0 si exige técnica y docente por separado).
     * "es_alternativa_o": true si el perfil dice "X meses de experiencia técnica O Y meses de experiencia docente"; false si exige ambos ("Y") o solo uno.

3. SÍNTESIS EJECUTIVA AL GRANO ("sintesis_directa"):
   - Escribe UNA SOLA ORACIÓN directa, contundente y sin rodeos (máximo 28 palabras) sobre el cumplimiento de la formación/profesión.

4. CRITERIO DIFERENCIADO ENTRE EXPERIENCIA TÉCNICA (NBC ESTRICTO) Y DOCENCIA (SIN RESTRICCIÓN DE NBC):
   - EXPERIENCIA TÉCNICA (categoria === "tecnica"): Exige pertinencia estricta con el NBC o áreas afines exigidas por el perfil. Marca "pertinente": true SOLO si el cargo/ocupación técnica corresponde al ejercicio de la profesión u oficio del perfil.
   - EXPERIENCIA DOCENTE E INSTRUCTOR SENA (categoria === "docencia" o "instructor_sena"): La labor docente NO se filtra ni se descarta por NBC ni por área temática, porque la docencia válida puede ejercerse en distintos NBC o áreas formativas. Marca SIEMPRE "pertinente": true en todo contrato de docencia o instrucción SENA formalmente acreditado, explicando en "motivo" la labor docente/instrucción ejercida (nunca la descartes por pertenecer a otro NBC).
   - CORTE TEMPORAL POR FECHA DE GRADO: El motor determinista en JavaScript se encargará automáticamente de partir las fechas respecto a la fecha de grado del título habilitante y excluir cualquier tramo docente o técnico ejercido antes de dicha graduación.

5. RESPUESTA EXCLUSIVAMENTE EN JSON VÁLIDO con esta estructura exacta:
{
  "cumple_perfil": true,
  "sintesis_directa": "Oración directa al grano sobre la titulación frente al perfil.",
  "id_titulo_habilitante": "EDU-1",
  "titulo_habilitante": "Nombre exacto del título que habilita, o 'Ninguno'",
  "codigo_nbc": "69",
  "nbc_identificado": "69 - ADMINISTRACIÓN",
  "es_licenciado_afin": false,
  "requisitos_experiencia": {
    "meses_tecnica_min": 24,
    "meses_docente_min": 12,
    "meses_total_min": 0,
    "es_alternativa_o": false,
    "resumen_requisito": "Ej. 24 meses de experiencia técnica y 12 meses de experiencia docente"
  },
  "justificacion_perfil": "Explicación técnica complementaria.",
  "formacion_evaluada": [
    { "id": "EDU-1", "pertinente": true, "motivo": "Breve justificación" }
  ],
  "experiencias_evaluadas": [
    { "id": "EXP-1", "pertinente": true, "motivo": "En técnica: relación con el NBC del perfil; en docencia/SENA: docencia válida (el corte post-grado se aplica por fecha de grado)" }
  ]
}`;

      try {
        const response = await fetch("https://api.deepseek.com/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            messages: [{ role: "system", content: systemPrompt }, { role: "user", content: JSON.stringify(payloadForAI) }],
            temperature: 0.1
          })
        });

        if (!response.ok) throw new Error(`HTTP ${response.status}: ${await response.text()}`);

        const result = await response.json();
        const parsedEval = limpiarYParsearJSON(result.choices[0].message.content);
        state.evaluation = parsedEval;
        state.soportes = null;

        if ($("accFormacion")) $("accFormacion").open = false;
        if ($("accExperiencia")) $("accExperiencia").open = false;

        if (!parsedEval.cumple_perfil) {
          $("rejectDirectReason").textContent = parsedEval.sintesis_directa || parsedEval.justificacion_perfil || "No cumple.";
          $("rejectNbcInfo").innerHTML = parsedEval.nbc_identificado ? ` | <strong>NBC requerido:</strong> ${escapeHtml(parsedEval.nbc_identificado)}` : "";
          $("outOfProfileBox").style.display = "block"; setStatus("NO CUMPLE con la titulación exigida.");
          $("navBadgeSoportes").classList.add("hidden");
        } else {
          renderApprovedResult(state.raw, parsedEval);
          state.soportes = initSoportesState();
          sincronizarItemsChecklist();
        }
        renderSoportesView();
        renderCierreView();
      } catch (err) {
        setStatus(`Error: ${err.message}`);
      } finally {
        $("btnEvaluate").disabled = false;
      }
    }

    function parseDateSafe(str, fallbackDate) {
      if (!str) return fallbackDate ? new Date(fallbackDate + "T00:00:00") : null;
      const clean = String(str).trim().slice(0, 10);
      const d = new Date(clean + "T00:00:00");
      return isNaN(d.getTime()) ? null : d;
    }
    function formatDateISO(dateObj) {
      if (!dateObj || isNaN(dateObj.getTime())) return "";
      return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}`;
    }
    function calcMonths(start, end) {
      if (!start || !end || end <= start) return 0;
      return +(((end - start) / (1000 * 60 * 60 * 24)) / 30.44).toFixed(2);
    }

    function mergeIntervalsList(intervals) {
      const valid = intervals.filter((iv) => iv.start && iv.end && iv.end > iv.start);
      if (!valid.length) return [];
      const sorted = [...valid].sort((a, b) => a.start.getTime() - b.start.getTime());
      const merged = [{ start: new Date(sorted[0].start.getTime()), end: new Date(sorted[0].end.getTime()), sources: [sorted[0]] }];
      for (let i = 1; i < sorted.length; i++) {
        const last = merged[merged.length - 1], curr = sorted[i];
        if (curr.start.getTime() <= last.end.getTime()) {
          if (curr.end.getTime() > last.end.getTime()) last.end = new Date(curr.end.getTime());
          last.sources.push(curr);
        } else {
          merged.push({ start: new Date(curr.start.getTime()), end: new Date(curr.end.getTime()), sources: [curr] });
        }
      }
      return merged.map((m) => ({
        start: m.start,
        end: m.end,
        meses: calcMonths(m.start, m.end),
        sources: m.sources
      }));
    }

    function computeOverlapWindows(intervals) {
      const valid = intervals.filter((iv) => iv.start && iv.end && iv.end > iv.start);
      if (valid.length < 2) return [];
      const points = [];
      valid.forEach((iv) => {
        points.push({ t: iv.start.getTime(), delta: 1, item: iv });
        points.push({ t: iv.end.getTime(), delta: -1, item: iv });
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
          const s = new Date(pt.t), e = new Date(nextT);
          const meses = calcMonths(s, e);
          if (meses >= 0.03) {
            overlaps.push({
              start: s,
              end: e,
              meses,
              count: active.length,
              labels: active.map((a) => a.label || a.titulo || a.id)
            });
          }
        }
      }
      return overlaps;
    }

    function sumIntervals(intervals, mergeOverlaps) {
      const valid = intervals.filter((iv) => iv.start && iv.end && iv.end > iv.start);
      if (!valid.length) return 0;
      if (!mergeOverlaps) return +valid.reduce((acc, iv) => acc + calcMonths(iv.start, iv.end), 0).toFixed(2);
      const merged = mergeIntervalsList(valid);
      return +merged.reduce((acc, iv) => acc + iv.meses, 0).toFixed(2);
    }

    function resolveGraduationCutoff(raw, evalData) {
      if (evalData.id_titulo_habilitante) {
        const matchById = raw.formacion_formal.find((e) => e.id === evalData.id_titulo_habilitante && e.fecha_grado);
        if (matchById) return { date: parseDateSafe(matchById.fecha_grado), dateStr: matchById.fecha_grado, titulo: matchById.titulo };
      }
      const eduEvalMap = new Map((evalData.formacion_evaluada || []).map((x) => [x.id, x]));
      const pertinentesConGrado = raw.formacion_formal.filter((e) => { const ev = eduEvalMap.get(e.id); return (ev ? ev.pertinente : e.graduado) && e.fecha_grado; }).sort((a, b) => a.fecha_grado.localeCompare(b.fecha_grado));
      if (pertinentesConGrado.length > 0) return { date: parseDateSafe(pertinentesConGrado[0].fecha_grado), dateStr: pertinentesConGrado[0].fecha_grado, titulo: pertinentesConGrado[0].titulo };
      return { date: null, dateStr: null, titulo: evalData.titulo_habilitante || "Sin fecha" };
    }

    function splitExperienceAroundGraduation(dStart, dEnd, gradDate, requirePostGrad) {
      if (!dStart || !dEnd || dEnd <= dStart) return { preSegment: null, postSegment: null, mesesPre: 0, mesesPost: 0, mesesValidos: 0, estadoParticion: "sin_rango" };
      if (!gradDate) return { preSegment: null, postSegment: { start: dStart, end: dEnd, valid: true }, mesesPre: 0, mesesPost: calcMonths(dStart, dEnd), mesesValidos: calcMonths(dStart, dEnd), estadoParticion: "sin_fecha_grado" };
      if (dEnd.getTime() <= gradDate.getTime()) return { preSegment: { start: dStart, end: dEnd, valid: !requirePostGrad }, postSegment: null, mesesPre: calcMonths(dStart, dEnd), mesesPost: 0, mesesValidos: requirePostGrad ? 0 : calcMonths(dStart, dEnd), estadoParticion: "solo_pregrado" };
      if (dStart.getTime() >= gradDate.getTime()) return { preSegment: null, postSegment: { start: dStart, end: dEnd, valid: true }, mesesPre: 0, mesesPost: calcMonths(dStart, dEnd), mesesValidos: calcMonths(dStart, dEnd), estadoParticion: "solo_postgrado" };
      const mPre = calcMonths(dStart, gradDate), mPost = calcMonths(gradDate, dEnd);
      return { preSegment: { start: dStart, end: gradDate, valid: !requirePostGrad }, postSegment: { start: gradDate, end: dEnd, valid: true }, mesesPre: mPre, mesesPost: mPost, mesesValidos: +((requirePostGrad ? 0 : mPre) + mPost).toFixed(2), estadoParticion: "partido_pre_post" };
    }

    function evaluateTimeCompliance(reqExp, mesesTecnicaValida, mesesDocenciaValida, mesesTotalCombinado) {
      const req = reqExp || {}, reqTec = Number(req.meses_tecnica_min) || 0, reqDoc = Number(req.meses_docente_min) || 0, reqTot = Number(req.meses_total_min) || 0, isOr = Boolean(req.es_alternativa_o);
      const faltantes = [];
      if (reqTot > 0 && reqTec === 0 && reqDoc === 0) { if (mesesTotalCombinado < reqTot) faltantes.push(`requiere ${reqTot} m totales (acredita ${mesesTotalCombinado} m)`); }
      else if (isOr && reqTec > 0 && reqDoc > 0) { if (mesesTecnicaValida < reqTec && mesesDocenciaValida < reqDoc) faltantes.push(`requiere ${reqTec} m técnicos o ${reqDoc} m docentes`); }
      else {
        if (reqTec > 0 && mesesTecnicaValida < reqTec) faltantes.push(`técnica post-grado: ${mesesTecnicaValida} m de ${reqTec} m`);
        if (reqDoc > 0 && mesesDocenciaValida < reqDoc) faltantes.push(`docente post-grado: ${mesesDocenciaValida} m de ${reqDoc} m`);
        if (reqTot > 0 && mesesTotalCombinado < reqTot) faltantes.push(`total post-grado: ${mesesTotalCombinado} m de ${reqTot} m`);
      }
      return { cumpleTiempos: faltantes.length === 0, faltantes, reqTec, reqDoc, reqTot };
    }

    function renderApprovedResult(raw, evalData) {
      $("resultSection").classList.remove("hidden");
      const gradInfo = resolveGraduationCutoff(raw, evalData);
      const ruleDocencia = $("ruleDocencia").value;
      const postGradTec = true, postGradDoc = true;
      const ruleLicenciados = $("ruleLicenciados").checked, ruleFusionar = $("ruleFusionar").checked;
      const isLicenciado = Boolean(evalData.es_licenciado_afin) || normalizeText(evalData.titulo_habilitante).includes("licenciad");
      const licenciadoAplicado = ruleLicenciados && isLicenciado;
      const cutoffStr = $("cutoffDate").value || new Date().toISOString().slice(0, 10);
      const cutoffDate = parseDateSafe(cutoffStr);
      const eduEvalMap = new Map((evalData.formacion_evaluada || []).map((x) => [x.id, x]));
      const expEvalMap = new Map((evalData.experiencias_evaluadas || []).map((x) => [x.id, x]));
      const formacionPertinente = raw.formacion_formal.filter((e) => { const ev = eduEvalMap.get(e.id); return ev ? ev.pertinente : true; });
      const expEvaluadasDetalle = [];
      const tbodyAudit = $("tbodyAudit");
      tbodyAudit.innerHTML = "";
      let auditRowsCount = 0;

      raw.formacion_formal.forEach((e) => {
        const ev = eduEvalMap.get(e.id) || { pertinente: true, motivo: "Incluido" };
        auditRowsCount++;
        tbodyAudit.innerHTML += `<tr><td><span class="badge ${ev.pertinente ? "badge-docente" : "badge-danger"}">${ev.pertinente ? "Pertinente" : "Descartado"}</span></td><td><span class="badge badge-educacion">Formación</span></td><td><strong>${escapeHtml(e.titulo)}</strong><br><span style="color:var(--text-muted)">${escapeHtml(e.institucion)}</span></td><td>Grado: ${escapeHtml(e.fecha_grado || "En curso")}</td><td>—</td><td>—</td><td>${escapeHtml(ev.motivo)}</td></tr>`;
      });

      const ivTecnica = [], ivDocenteExterna = [], ivSena = [], ivTecnicaPreGrado = [], ivDocenteConsolidadaPreGrado = [];
      raw.experiencias.forEach((x) => {
        const esDocencia = x.categoria === "docencia" || x.categoria === "instructor_sena";
        const rawEv = expEvalMap.get(x.id);
        const ev = esDocencia ? { pertinente: true, motivo: (rawEv && rawEv.pertinente && rawEv.motivo) ? rawEv.motivo : "Docencia acreditada." } : (rawEv || { pertinente: false, motivo: "Sin evaluar" });
        const dStart = parseDateSafe(x.fecha_inicio), dEnd = x.actual ? cutoffDate : parseDateSafe(x.fecha_fin, cutoffStr);
        let requirePostGrad = true;
        if (x.categoria === "tecnica") requirePostGrad = postGradTec; else if (x.categoria === "docencia") requirePostGrad = postGradDoc; else if (x.categoria === "instructor_sena") requirePostGrad = postGradDoc;
        const split = splitExperienceAroundGraduation(dStart, dEnd, gradInfo.date, requirePostGrad);
        if (ev.pertinente) {
          if (split.preSegment) {
            if (x.categoria === "tecnica") ivTecnicaPreGrado.push({ start: split.preSegment.start, end: split.preSegment.end });
            else if (esDocencia) ivDocenteConsolidadaPreGrado.push({ start: split.preSegment.start, end: split.preSegment.end });
          }
          const pushValidSegments = (targetArr) => {
            if (split.preSegment && split.preSegment.valid) targetArr.push({ start: split.preSegment.start, end: split.preSegment.end, id: x.id, label: x.titulo });
            if (split.postSegment && split.postSegment.valid) targetArr.push({ start: split.postSegment.start, end: split.postSegment.end, id: x.id, label: x.titulo });
          };
          if (x.categoria === "tecnica") pushValidSegments(ivTecnica);
          else if (x.categoria === "docencia") pushValidSegments(ivDocenteExterna);
          else if (x.categoria === "instructor_sena") pushValidSegments(ivSena);

          expEvaluadasDetalle.push({
            ...x,
            pertinente: true,
            estado_particion: split.estadoParticion,
            tramo_pre_grado: split.preSegment ? { inicio: formatDateISO(split.preSegment.start), fin: formatDateISO(split.preSegment.end), meses: split.mesesPre, computado: split.preSegment.valid } : null,
            tramo_post_grado: split.postSegment ? { inicio: formatDateISO(split.postSegment.start), fin: formatDateISO(split.postSegment.end), meses: split.mesesPost, computado: split.postSegment.valid } : null,
            meses_validos: split.mesesValidos,
            motivo_ia: ev.motivo
          });
        }
        const badgeCat = x.categoria === "docencia" ? "badge-docente" : (x.categoria === "instructor_sena" ? "badge-sena" : "badge-tecnica");
        let estadoBadge = `<span class="badge badge-danger">Descartado</span>`;
        if (ev.pertinente) {
          if (split.estadoParticion === "partido_pre_post") estadoBadge = `<span class="badge badge-warning">Partido Pre/Post</span>`;
          else if (split.estadoParticion === "solo_pregrado" && requirePostGrad) estadoBadge = `<span class="badge badge-neutral">Excluido (Pre-grado)</span>`;
          else estadoBadge = `<span class="badge badge-docente">Válido Post-Grado</span>`;
        }
        const rangoHtml = `<div>${escapeHtml(x.fecha_inicio)} → ${x.actual ? `${cutoffStr} (Actual)` : escapeHtml(x.fecha_fin)}</div>` + (ev.pertinente && split.estadoParticion === "partido_pre_post" ? `<div style="font-size:0.75rem;color:var(--warning);margin-top:2px;">Pre: ${formatDateISO(split.preSegment.start)}→${formatDateISO(split.preSegment.end)} (${split.mesesPre}m) | Post: ${formatDateISO(split.postSegment.start)}→${formatDateISO(split.postSegment.end)} (${split.mesesPost}m)</div>` : "");
        const preCol = ev.pertinente && split.mesesPre > 0 ? `<span style="color:var(--text-muted);">${split.mesesPre} m (excluido)</span>` : "0";
        const valCol = ev.pertinente && split.mesesValidos > 0 ? `<strong style="color:var(--docente);">${split.mesesValidos} m</strong>` : `<span style="color:var(--text-muted);">0 m</span>`;
        auditRowsCount++;
        tbodyAudit.innerHTML += `<tr><td>${estadoBadge}</td><td><span class="badge ${badgeCat}">${escapeHtml(x.categoria)}</span></td><td><strong>${escapeHtml(x.titulo)}</strong><br><span style="color:var(--text-muted)">${escapeHtml(x.institucion)}</span></td><td>${rangoHtml}</td><td>${preCol}</td><td>${valCol}</td><td>${escapeHtml(ev.motivo)}</td></tr>`;
      });

      if ($("accAuditoria")) {
        $("accAuditoria").open = false;
        if ($("accAuditoriaBadge")) $("accAuditoriaBadge").textContent = `${auditRowsCount} registro(s)`;
      }

      const mesesTecnicaPreGrado = sumIntervals(ivTecnicaPreGrado, ruleFusionar), mesesDocenciaPreGrado = sumIntervals(ivDocenteConsolidadaPreGrado, ruleFusionar);
      const mesesTecnicaPura = sumIntervals(ivTecnica, ruleFusionar), mesesDocenciaExterna = sumIntervals(ivDocenteExterna, ruleFusionar), mesesSena = sumIntervals(ivSena, ruleFusionar);
      const mesesDocenciaTotal = ruleDocencia === "B" ? sumIntervals([...ivDocenteExterna, ...ivSena], ruleFusionar) : mesesDocenciaExterna;
      const mesesDocenciaMasSenaFusionado = sumIntervals([...ivDocenteExterna, ...ivSena], true);
      const mesesDocenciaMasSenaBruto = +(mesesDocenciaExterna + mesesSena).toFixed(2);
      const solapeDocSena = Math.max(0, +(mesesDocenciaMasSenaBruto - mesesDocenciaMasSenaFusionado).toFixed(2));
      const mesesTecnicaRespaldada = licenciadoAplicado ? sumIntervals([...ivTecnica, ...ivDocenteExterna, ...(ruleDocencia === "B" ? ivSena : [])], ruleFusionar) : mesesTecnicaPura;
      const mesesTotalCombinado = sumIntervals([...ivTecnica, ...ivDocenteExterna, ...ivSena], ruleFusionar);
      const timeCheck = evaluateTimeCompliance(evalData.requisitos_experiencia, licenciadoAplicado ? mesesTecnicaRespaldada : mesesTecnicaPura, mesesDocenciaTotal, mesesTotalCombinado);
      const cumpleIntegral = Boolean(evalData.cumple_perfil) && timeCheck.cumpleTiempos;
      const dictamenBox = $("dictamenBox"), verdictBanner = $("verdictBanner"), verdictPill = $("verdictPill");

      if (cumpleIntegral) {
        dictamenBox.style.borderLeft = "4px solid var(--docente)";
        verdictBanner.className = "verdict-banner verdict-cumple";
        verdictPill.className = "verdict-pill cumple";
        verdictPill.textContent = "CUMPLE";
        $("approveDirectReason").textContent = evalData.sintesis_directa || "Acredita título y tiempos.";
        setStatus("CUMPLE integralmente.");
      } else {
        dictamenBox.style.borderLeft = "4px solid var(--danger)";
        verdictBanner.className = "verdict-banner verdict-nocumple";
        verdictPill.className = "verdict-pill nocumple";
        verdictPill.textContent = "NO CUMPLE";
        $("approveDirectReason").textContent = `No cumple tiempos (${timeCheck.faltantes.join("; ")}).`;
        setStatus("NO CUMPLE tiempos mínimos.");
      }

      const tagClass = cumpleIntegral ? "lit-tag" : "lit-tag warn";
      $("approveCriteriaList").innerHTML = `<li><span class="${tagClass}">[a]</span> Título habilitante: <strong>${escapeHtml(evalData.titulo_habilitante)}</strong> (Grado: <strong>${escapeHtml(gradInfo.dateStr || "—")}</strong>).</li><li><span class="${tagClass}">[b]</span> Técnica pre-grado descontada: <strong>${mesesTecnicaPreGrado.toFixed(2)} m</strong> | Técnica post-grado neta: <strong>${mesesTecnicaPura.toFixed(2)} m</strong>.</li><li><span class="${tagClass}">[c]</span> Docente pre-grado descontada: <strong>${mesesDocenciaPreGrado.toFixed(2)} m</strong> | Docente post-grado neta: <strong>${mesesDocenciaTotal.toFixed(2)} m</strong>.</li>`;
      $("approveReason").innerHTML = `<strong>Título:</strong> ${escapeHtml(evalData.titulo_habilitante)} | <strong>NBC:</strong> ${escapeHtml(evalData.nbc_identificado || "—")} | <strong>Corte Post-Grado:</strong> ${escapeHtml(gradInfo.dateStr || "—")} | <strong>Total Neto Combinado:</strong> ${mesesTotalCombinado.toFixed(2)} m`;

      const avisoSolapeDocSena = solapeDocSena > 0
        ? `Fusionado (depura ${solapeDocSena.toFixed(2)} m de solapamiento)`
        : `Fusionado (contempla solapamientos sin doble conteo)`;

      $("kpiGrid").innerHTML = `
        <div class="kpi-card"><div class="meta-label">Exp. Técnica Neta</div><div class="kpi-val" style="color:var(--tecnica)">${mesesTecnicaPura.toFixed(2)} m</div><div class="kpi-sub">Post-grado sin solapes</div></div>
        <div class="kpi-card"><div class="meta-label">Exp. Docente Neta</div><div class="kpi-val" style="color:var(--docente)">${mesesDocenciaTotal.toFixed(2)} m</div><div class="kpi-sub">${ruleDocencia === "B" ? "Externa + SENA" : "Solo externa"}</div></div>
        <div class="kpi-card"><div class="meta-label">Instructor SENA</div><div class="kpi-val" style="color:var(--sena)">${mesesSena.toFixed(2)} m</div><div class="kpi-sub">Post-grado neta</div></div>
        <div class="kpi-card" title="Fusión determinista de intervalos de docencia externa + instructor SENA con divisor 30.44 d/m"><div class="meta-label">Docencia + SENA (Neto)</div><div class="kpi-val" style="color:var(--primary)">${mesesDocenciaMasSenaFusionado.toFixed(2)} m</div><div class="kpi-sub">${avisoSolapeDocSena}</div></div>
      `;

      const cleanOutput = {
        aspirante: raw.aspirante,
        necesidad: raw.necesidad,
        fecha_corte: cutoffStr,
        reglas_aplicadas: { regla_docencia: ruleDocencia, fusionar_traslapes: ruleFusionar, licenciados: ruleLicenciados, licenciado_aplicado: licenciadoAplicado },
        validacion_perfil: {
          veredicto: cumpleIntegral ? "CUMPLE" : "NO CUMPLE",
          titulo: evalData.titulo_habilitante,
          fecha_grado_habilitante: gradInfo.dateStr,
          requisitos: evalData.requisitos_experiencia || null,
          faltantes: timeCheck.faltantes
        },
        resumen_meses: {
          tecnica: mesesTecnicaPura,
          tecnica_pre_grado: mesesTecnicaPreGrado,
          docente: mesesDocenciaTotal,
          docente_externa: mesesDocenciaExterna,
          docente_pre_grado: mesesDocenciaPreGrado,
          sena: mesesSena,
          docencia_mas_sena_fusionado: mesesDocenciaMasSenaFusionado,
          solape_docencia_sena: solapeDocSena,
          tecnica_respaldada: mesesTecnicaRespaldada,
          total_neto_combinado: mesesTotalCombinado
        },
        formacion_pertinente: formacionPertinente,
        experiencias_particionadas: expEvaluadasDetalle
      };
      $("jsonPreview").textContent = JSON.stringify(cleanOutput, null, 2);
      state.cleanOutput = cleanOutput;
      renderGantt(formacionPertinente, expEvaluadasDetalle, cutoffDate, gradInfo.date, "ganttContainer");
    }

    function renderGantt(formacionList, expList, cutoffDate, gradDate, targetContainerId = "ganttContainer") {
      const container = $(targetContainerId);
      const accSolapamientos = $("accSolapamientos");
      const overlapSummaryEl = $("ganttOverlapSummary");
      if (!formacionList && state.cleanOutput) {
        formacionList = state.cleanOutput.formacion_pertinente;
        expList = state.cleanOutput.experiencias_particionadas || [];
        cutoffDate = parseDateSafe(state.cleanOutput.fecha_corte);
        gradDate = parseDateSafe(state.cleanOutput.validacion_perfil.fecha_grado_habilitante);
      }

      const rows = [];
      formacionList.forEach((f) => {
        const d = parseDateSafe(f.fecha_grado);
        if (d) rows.push({ tipo: "educacion", label: `[Grado] ${f.titulo}`, sub: `${f.institucion}`, isMilestone: true, milestoneDate: d, segments: [] });
      });

      const validPostIntervals = [];
      const allPertinentIntervals = [];

      [...expList].sort((a, b) => a.fecha_inicio.localeCompare(b.fecha_inicio)).forEach((x) => {
        const segments = [];
        if (x.tramo_pre_grado) {
          const s = parseDateSafe(x.tramo_pre_grado.inicio), e = parseDateSafe(x.tramo_pre_grado.fin);
          if (s && e && e > s) {
            segments.push({ start: s, end: e, isPre: true, valid: x.tramo_pre_grado.computado, meses: x.tramo_pre_grado.meses });
            allPertinentIntervals.push({ start: s, end: e, label: `${x.titulo} (Pre-grado)` });
          }
        }
        if (x.tramo_post_grado) {
          const s = parseDateSafe(x.tramo_post_grado.inicio), e = parseDateSafe(x.tramo_post_grado.fin);
          if (s && e && e > s) {
            segments.push({ start: s, end: e, isPre: false, valid: x.tramo_post_grado.computado, meses: x.tramo_post_grado.meses });
            allPertinentIntervals.push({ start: s, end: e, label: `${x.titulo}` });
            if (x.tramo_post_grado.computado) {
              validPostIntervals.push({ start: s, end: e, id: x.id, label: x.titulo, categoria: x.categoria });
            }
          }
        }
        if (segments.length > 0) {
          const badgeNote = x.meses_validos > 0 ? `${x.meses_validos} m netos` : `0 m (Solo Pre-grado)`;
          rows.push({ tipo: x.categoria, label: x.titulo, sub: `${x.institucion} · ${badgeNote}`, isMilestone: false, excludedPreOnly: x.meses_validos === 0, segments });
        }
      });

      if (!rows.length) {
        container.innerHTML = `<div style="padding:20px;color:var(--text-muted);">No hay registros para dibujar.</div>`;
        if (targetContainerId === "ganttContainer" && accSolapamientos) accSolapamientos.classList.add("hidden");
        return;
      }

      const overlapWindows = computeOverlapWindows(allPertinentIntervals);
      const netMergedBlocks = mergeIntervalsList(validPostIntervals);
      const totalNetMonths = +netMergedBlocks.reduce((acc, b) => acc + b.meses, 0).toFixed(2);

      rows.push({
        tipo: "neto_consolidado",
        label: `TIEMPO NETO CONSOLIDADO`,
        sub: `Total efectivo post-grado: ${totalNetMonths.toFixed(2)} m (${netMergedBlocks.length} tramo(s))`,
        isMilestone: false,
        isNetSummary: true,
        segments: netMergedBlocks.map((b) => ({ start: b.start, end: b.end, isPre: false, valid: true, meses: b.meses }))
      });

      const allDates = [];
      rows.forEach(r => {
        if (r.isMilestone && r.milestoneDate) allDates.push(r.milestoneDate.getTime());
        r.segments.forEach(s => allDates.push(s.start.getTime(), s.end.getTime()));
      });
      let minTime = Math.min(...allDates), maxTime = Math.max(...allDates);
      if (minTime === maxTime) { minTime -= 1.5e10; maxTime += 1.5e10; }
      const startYear = new Date(minTime).getFullYear(), endYear = new Date(maxTime).getFullYear() + 1;
      const t0 = new Date(`${startYear}-01-01T00:00:00`).getTime(), t1 = new Date(`${endYear}-01-01T00:00:00`).getTime(), span = t1 - t0;

      const labelWidth = 335, chartWidth = 880, totalWidth = labelWidth + chartWidth + 30, rowHeight = 46, topMargin = 38, totalHeight = topMargin + rows.length * rowHeight + 24;
      const isDark = document.body.classList.contains("dark");
      const textColor = isDark ? "#f3f4f6" : "#1d1d1f", mutedColor = isDark ? "#9ca3af" : "#6e6e73", gridColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)", redLineColor = isDark ? "#f87171" : "#dc2626";
      const primaryColor = isDark ? "#3b82f6" : "#2563eb", warningColor = isDark ? "#fbbf24" : "#d97706";
      const colors = { educacion: isDark ? "#a78bfa" : "#7c3aed", tecnica: isDark ? "#38bdf8" : "#0284c7", docencia: isDark ? "#10b981" : "#059669", instructor_sena: isDark ? "#4ade80" : "#39a900", neto_consolidado: primaryColor };
      const xPos = (dateObj) => labelWidth + ((dateObj.getTime() - t0) / span) * chartWidth;

      const uid = targetContainerId;
      let svg = `<svg width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}" xmlns="http://www.w3.org/2000/svg" style="font-family: sans-serif;">
        <defs>
          <pattern id="hatchPre_${uid}" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="6" stroke="${mutedColor}" stroke-width="2" stroke-opacity="0.45" />
          </pattern>
          <pattern id="hatchOverlap_${uid}" width="8" height="8" patternTransform="rotate(-45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="8" stroke="${warningColor}" stroke-width="2" stroke-opacity="0.28" />
          </pattern>
        </defs>`;

      const chartBodyHeight = (rows.length - 1) * rowHeight;
      overlapWindows.forEach((ov) => {
        const ox1 = xPos(ov.start), ox2 = Math.max(ox1 + 4, xPos(ov.end)), ow = ox2 - ox1;
        svg += `<rect x="${ox1}" y="${topMargin}" width="${ow}" height="${chartBodyHeight}" fill="url(#hatchOverlap_${uid})" />`;
        svg += `<rect x="${ox1}" y="${topMargin}" width="${ow}" height="${chartBodyHeight}" fill="${warningColor}" fill-opacity="0.09" stroke="${warningColor}" stroke-width="1" stroke-dasharray="3,2" />`;
      });

      for (let y = startYear; y <= endYear; y++) {
        const x = xPos(new Date(`${y}-01-01T00:00:00`));
        svg += `<line x1="${x}" y1="${topMargin - 10}" x2="${x}" y2="${totalHeight - 10}" stroke="${gridColor}" stroke-width="1" />`;
        if (y < endYear) svg += `<text x="${x + 4}" y="${topMargin - 16}" fill="${mutedColor}" font-size="11">${y}</text>`;
      }

      rows.forEach((row, idx) => {
        const y = topMargin + idx * rowHeight, color = colors[row.tipo] || colors.tecnica;
        if (row.isNetSummary) {
          svg += `<rect x="0" y="${y}" width="${totalWidth}" height="${rowHeight}" fill="${primaryColor}" fill-opacity="0.09" />`;
          svg += `<line x1="0" y1="${y}" x2="${totalWidth}" y2="${y}" stroke="${primaryColor}" stroke-width="1.5" />`;
        }
        svg += `<line x1="0" y1="${y + rowHeight}" x2="${totalWidth}" y2="${y + rowHeight}" stroke="${gridColor}" stroke-width="1" />`;
        svg += `<text x="8" y="${y + 18}" fill="${row.isNetSummary ? primaryColor : (row.excludedPreOnly ? mutedColor : textColor)}" font-size="12" font-weight="${row.isNetSummary ? '800' : '700'}">${escapeHtml(row.label.slice(0, 40))}</text>`;
        svg += `<text x="8" y="${y + 34}" fill="${mutedColor}" font-size="10.5">${escapeHtml(row.sub.slice(0, 52))}</text>`;

        if (row.isMilestone) {
          const cx = xPos(row.milestoneDate), cy = y + rowHeight / 2;
          svg += `<polygon points="${cx},${cy - 8} ${cx + 8},${cy} ${cx},${cy + 8} ${cx - 8},${cy}" fill="${color}" /><text x="${cx + 12}" y="${cy + 4}" fill="${color}" font-size="11" font-weight="700">${formatDateISO(row.milestoneDate)}</text>`;
        } else {
          row.segments.forEach((seg) => {
            const x1 = xPos(seg.start), x2 = Math.max(x1 + 6, xPos(seg.end)), w = x2 - x1;
            if (row.isNetSummary) {
              svg += `<rect x="${x1}" y="${y + 10}" width="${w}" height="24" rx="5" fill="${primaryColor}" opacity="0.95" />`;
              const labelTxt = `${seg.meses.toFixed(1)}m`;
              if (w >= 38) {
                svg += `<text x="${x1 + w / 2}" y="${y + 26}" fill="#ffffff" font-size="10.5" font-weight="800" text-anchor="middle">${labelTxt}</text>`;
              } else {
                svg += `<text x="${x2 + 4}" y="${y + 26}" fill="${primaryColor}" font-size="10" font-weight="800">${labelTxt}</text>`;
              }
            } else if (seg.isPre && !seg.valid) {
              svg += `<rect x="${x1}" y="${y + 12}" width="${w}" height="20" rx="4" fill="url(#hatchPre_${uid})" stroke="${mutedColor}" stroke-width="1" stroke-dasharray="3,2" />`;
            } else if (seg.isPre && seg.valid) {
              svg += `<rect x="${x1}" y="${y + 12}" width="${w}" height="20" rx="4" fill="${color}" opacity="0.55" />`;
            } else {
              svg += `<rect x="${x1}" y="${y + 12}" width="${w}" height="20" rx="4" fill="${color}" opacity="0.92" />`;
              if (w >= 42) {
                svg += `<text x="${x1 + w / 2}" y="${y + 26}" fill="#ffffff" font-size="10" font-weight="700" text-anchor="middle">${seg.meses.toFixed(1)}m</text>`;
              }
            }
          });
        }
      });

      if (gradDate && gradDate.getTime() >= t0 && gradDate.getTime() <= t1) {
        const gx = xPos(gradDate);
        svg += `<line x1="${gx}" y1="${topMargin - 12}" x2="${gx}" y2="${totalHeight - 8}" stroke="${redLineColor}" stroke-width="2" stroke-dasharray="5,4" /><text x="${gx + 4}" y="${topMargin - 16}" fill="${redLineColor}" font-size="10.5" font-weight="800">Corte (${formatDateISO(gradDate)})</text>`;
      }
      svg += `</svg>`;
      container.innerHTML = svg;

      if (targetContainerId === "ganttContainer" && accSolapamientos && overlapSummaryEl) {
        if (overlapWindows.length > 0) {
          accSolapamientos.classList.remove("hidden");
          accSolapamientos.open = false;
          $("accSolapamientosTitle").textContent = `⚠️ Franjas de solapamiento detectadas (${overlapWindows.length})`;
          $("accSolapamientosBadge").textContent = `${overlapWindows.length} cruce(s)`;
          const ovListHtml = overlapWindows.map((ov) => `<li><strong>${formatDateISO(ov.start)} → ${formatDateISO(ov.end)}</strong> (${ov.meses} m): ${escapeHtml(ov.labels.join(" + "))}</li>`).join("");
          overlapSummaryEl.innerHTML = `<ul style="margin:0;padding-left:18px;">${ovListHtml}</ul><div style="margin-top:6px;color:var(--text-muted);">La banda azul inferior del diagrama consolida el tiempo neto sin doble conteo.</div>`;
        } else {
          accSolapamientos.classList.add("hidden");
          overlapSummaryEl.innerHTML = "";
        }
      }
    }

    function downloadJSON() {
      if (!state.cleanOutput) return;
      const blob = new Blob([JSON.stringify(state.cleanOutput, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = `gantt_banin_${(state.raw.id_postulacion || "aspirante").replace(/[\u0300-\u036f]/g, "_")}.json`;
      a.click(); URL.revokeObjectURL(url);
    }

    /* ============================================================
       ==== VISTA 2: DASHBOARD CHECKLIST + ASISTENTE DE MÍNIMOS ===
       ============================================================ */
    function initSoportesState() {
      return {
        cola: [],
        itemsAceptados: [],
        asignaciones: {},
        decisiones: {},
        notas: {},
        veredicto: "INCOMPLETO",
        procesando: false,
        _totalProcesar: 0,
        _procesados: 0,
        _detalleActivoIdx: null,
        _checklistSeleccionadoId: null
      };
    }

    function construirItemsAceptados() {
      if (!state.raw || !state.evaluation || !state.evaluation.cumple_perfil) return [];
      const evalData = state.evaluation;
      const eduEvalMap = new Map((evalData.formacion_evaluada || []).map((x) => [x.id, x]));
      const expPartMap = new Map(((state.cleanOutput && state.cleanOutput.experiencias_particionadas) || []).map((x) => [x.id, x]));
      const items = [];

      const tituloAceptado = state.raw.formacion_formal.find((e) => e.id === evalData.id_titulo_habilitante)
        || state.raw.formacion_formal.find((e) => { const ev = eduEvalMap.get(e.id); return ev ? ev.pertinente : false; });
      if (tituloAceptado) {
        items.push({
          id: "titulo",
          tipo: "titulo",
          subtipo: "titulo",
          etiquetaCorta: `[a] Título · ${tituloAceptado.titulo || "Título habilitante"}`,
          institucion: tituloAceptado.institucion || "",
          rangoExcel: `Grado: ${tituloAceptado.fecha_grado || "—"}`,
          mesesNetos: null,
          postStart: null,
          postEnd: null,
          itemAceptado: tituloAceptado
        });
      }

      state.raw.experiencias.forEach((x) => {
        const expEval = expPartMap.get(x.id);
        if (!expEval || !expEval.pertinente || !(expEval.meses_validos > 0)) return;

        const rangoPost = expEval.tramo_post_grado
          ? `${expEval.tramo_post_grado.inicio} → ${expEval.tramo_post_grado.fin}`
          : `${x.fecha_inicio} → ${x.actual ? "Actual" : x.fecha_fin}`;
        const pStart = expEval.tramo_post_grado ? parseDateSafe(expEval.tramo_post_grado.inicio) : parseDateSafe(x.fecha_inicio);
        const pEnd = expEval.tramo_post_grado ? parseDateSafe(expEval.tramo_post_grado.fin) : (x.actual ? parseDateSafe($("cutoffDate").value) : parseDateSafe(x.fecha_fin));

        if (x.categoria === "tecnica") {
          items.push({
            id: x.id,
            tipo: "tecnica",
            subtipo: "tecnica",
            etiquetaCorta: `[b] ${x.id} · ${x.titulo || "Técnica"}`,
            institucion: x.institucion || "",
            rangoExcel: `${x.fecha_inicio} → ${x.actual ? "Actual" : x.fecha_fin}`,
            rangoPostGrado: rangoPost,
            mesesNetos: expEval.meses_validos,
            postStart: pStart,
            postEnd: pEnd,
            estadoParticion: expEval.estado_particion,
            itemAceptado: x
          });
        } else if (x.categoria === "docencia" || x.categoria === "instructor_sena") {
          items.push({
            id: x.id,
            tipo: "docente",
            subtipo: x.categoria === "instructor_sena" ? "sena" : "docente",
            etiquetaCorta: `[c] ${x.id} · ${x.titulo || "Docente"}`,
            institucion: x.institucion || "",
            rangoExcel: `${x.fecha_inicio} → ${x.actual ? "Actual" : x.fecha_fin}`,
            rangoPostGrado: rangoPost,
            mesesNetos: expEval.meses_validos,
            postStart: pStart,
            postEnd: pEnd,
            estadoParticion: expEval.estado_particion,
            itemAceptado: x
          });
        }
      });

      return items;
    }

    function calcularAsistenciaMinimos() {
      if (!state.evaluation || !state.soportes) return null;
      const req = state.evaluation.requisitos_experiencia || {};
      const reqTec = Number(req.meses_tecnica_min) || 0;
      const reqDoc = Number(req.meses_docente_min) || 0;
      const reqTot = Number(req.meses_total_min) || 0;
      const isOr = Boolean(req.es_alternativa_o);

      const ruleDocencia = (state.cleanOutput && state.cleanOutput.reglas_aplicadas && state.cleanOutput.reglas_aplicadas.regla_docencia) || $("ruleDocencia").value;
      const ruleFusionar = (state.cleanOutput && state.cleanOutput.reglas_aplicadas) ? Boolean(state.cleanOutput.reglas_aplicadas.fusionar_traslapes) : $("ruleFusionar").checked;
      const licenciadoAplicado = Boolean(state.cleanOutput && state.cleanOutput.reglas_aplicadas && state.cleanOutput.reglas_aplicadas.licenciado_aplicado);

      const items = state.soportes.itemsAceptados || [];
      const sugeridosSet = new Set();

      if (items.some((i) => i.id === "titulo")) sugeridosSet.add("titulo");

      const seleccionarSubconjuntoOptimo = (candidatos, metaMeses) => {
        if (metaMeses <= 0 || !candidatos.length) return [];
        const elegidos = [];
        const pendientes = [...candidatos];
        let acumulado = 0;

        while (acumulado < metaMeses && pendientes.length > 0) {
          let mejorIdx = -1;
          let mejorNuevoTotal = acumulado;
          for (let i = 0; i < pendientes.length; i++) {
            const prueba = [...elegidos, pendientes[i]].map((it) => ({ start: it.postStart, end: it.postEnd }));
            const totalPrueba = sumIntervals(prueba, ruleFusionar);
            if (totalPrueba > mejorNuevoTotal + 0.009) {
              mejorNuevoTotal = totalPrueba;
              mejorIdx = i;
            }
          }
          if (mejorIdx === -1) break;
          elegidos.push(pendientes[mejorIdx]);
          acumulado = mejorNuevoTotal;
          pendientes.splice(mejorIdx, 1);
        }
        return elegidos.map((it) => it.id);
      };

      const candTecnica = items.filter((it) => it.tipo === "tecnica" || (licenciadoAplicado && it.tipo === "docente" && (ruleDocencia === "B" || it.subtipo === "docente")));
      const candDocente = items.filter((it) => it.tipo === "docente" && (ruleDocencia === "B" || it.subtipo === "docente"));
      const candTodos = items.filter((it) => it.tipo === "tecnica" || it.tipo === "docente");

      if (reqTot > 0 && reqTec === 0 && reqDoc === 0) {
        seleccionarSubconjuntoOptimo(candTodos, reqTot).forEach((id) => sugeridosSet.add(id));
      } else if (isOr && reqTec > 0 && reqDoc > 0) {
        const rutaTec = seleccionarSubconjuntoOptimo(candTecnica, reqTec);
        const rutaDoc = seleccionarSubconjuntoOptimo(candDocente, reqDoc);
        const elegida = (rutaTec.length > 0 && (rutaDoc.length === 0 || rutaTec.length <= rutaDoc.length)) ? rutaTec : rutaDoc;
        elegida.forEach((id) => sugeridosSet.add(id));
      } else {
        if (reqTec > 0) seleccionarSubconjuntoOptimo(candTecnica, reqTec).forEach((id) => sugeridosSet.add(id));
        if (reqDoc > 0) seleccionarSubconjuntoOptimo(candDocente, reqDoc).forEach((id) => sugeridosSet.add(id));
        if (reqTot > 0) seleccionarSubconjuntoOptimo(candTodos, reqTot).forEach((id) => sugeridosSet.add(id));
      }

      const ivTecVal = [], ivDocVal = [], ivDocSenaVal = [], ivTotVal = [];
      let tituloValidado = false;

      items.forEach((it) => {
        const asig = state.soportes.asignaciones[it.id] || [];
        const est = estadoItem(it.id, asig);
        if (est !== "verde") return;
        if (it.tipo === "titulo") {
          tituloValidado = true;
          return;
        }
        if (!it.postStart || !it.postEnd) return;
        const iv = { start: it.postStart, end: it.postEnd };
        ivTotVal.push(iv);
        if (it.tipo === "tecnica") ivTecVal.push(iv);
        if (it.tipo === "docente") {
          ivDocSenaVal.push(iv);
          if (ruleDocencia === "B" || it.subtipo === "docente") {
            ivDocVal.push(iv);
            if (licenciadoAplicado) ivTecVal.push(iv);
          }
        }
      });

      const valTecMeses = sumIntervals(ivTecVal, ruleFusionar);
      const valDocMeses = sumIntervals(ivDocVal, ruleFusionar);
      const valDocSenaMeses = sumIntervals(ivDocSenaVal, true);
      const valTotMeses = sumIntervals(ivTotVal, ruleFusionar);

      let cumpleExpMinima = true;
      if (reqTot > 0 && reqTec === 0 && reqDoc === 0) {
        cumpleExpMinima = valTotMeses >= reqTot - 0.01;
      } else if (isOr && reqTec > 0 && reqDoc > 0) {
        cumpleExpMinima = (valTecMeses >= reqTec - 0.01) || (valDocMeses >= reqDoc - 0.01);
      } else {
        if (reqTec > 0 && valTecMeses < reqTec - 0.01) cumpleExpMinima = false;
        if (reqDoc > 0 && valDocMeses < reqDoc - 0.01) cumpleExpMinima = false;
        if (reqTot > 0 && valTotMeses < reqTot - 0.01) cumpleExpMinima = false;
      }

      const hasAnyReq = (reqTec > 0 || reqDoc > 0 || reqTot > 0);
      const metaAlcanzada = tituloValidado && cumpleExpMinima;

      return {
        reqTec,
        reqDoc,
        reqTot,
        isOr,
        hasAnyReq,
        sugeridosSet,
        tituloValidado,
        valTecMeses,
        valDocMeses,
        valDocSenaMeses,
        valTotMeses,
        metaAlcanzada,
        totalCandidatosExp: candTodos.length
      };
    }

    function renderMinimosAssistant(info) {
      const box = $("minimosAssistant");
      if (!box) return;
      if (!info) {
        box.classList.add("hidden");
        box.innerHTML = "";
        return;
      }

      box.classList.remove("hidden");
      box.classList.toggle("meta-cumplida", info.metaAlcanzada);

      const sugList = Array.from(info.sugeridosSet);
      const sugLabels = sugList.map((id) => {
        const it = state.soportes.itemsAceptados.find((x) => x.id === id);
        return it ? it.id.toUpperCase() : id;
      }).join(", ");

      let barsHtml = "";
      barsHtml += `
        <div class="minimo-meter">
          <div class="minimo-meter-head">
            <span>🎓 Título habilitante</span>
            <span style="color:${info.tituloValidado ? 'var(--success)' : 'var(--text-muted)'}">${info.tituloValidado ? 'Validado (1/1)' : 'Pendiente (0/1)'}</span>
          </div>
          <div class="minimo-track"><div class="minimo-fill ${info.tituloValidado ? 'done' : ''}" style="width:${info.tituloValidado ? 100 : 0}%"></div></div>
        </div>
      `;

      if (info.reqTec > 0) {
        const pct = Math.min(100, Math.round((info.valTecMeses / info.reqTec) * 100));
        const ok = info.valTecMeses >= info.reqTec - 0.01;
        barsHtml += `
          <div class="minimo-meter">
            <div class="minimo-meter-head">
              <span>🔧 Exp. Técnica mínima</span>
              <span style="color:${ok ? 'var(--success)' : 'var(--primary)'}">${info.valTecMeses.toFixed(1)} / ${info.reqTec} m ${ok ? '✓' : ''}</span>
            </div>
            <div class="minimo-track"><div class="minimo-fill ${ok ? 'done' : ''}" style="width:${pct}%"></div></div>
          </div>
        `;
      }

      if (info.reqDoc > 0) {
        const pct = Math.min(100, Math.round((info.valDocMeses / info.reqDoc) * 100));
        const ok = info.valDocMeses >= info.reqDoc - 0.01;
        barsHtml += `
          <div class="minimo-meter">
            <div class="minimo-meter-head">
              <span>📚 Exp. Docente mínima</span>
              <span style="color:${ok ? 'var(--success)' : 'var(--primary)'}">${info.valDocMeses.toFixed(1)} / ${info.reqDoc} m ${ok ? '✓' : ''}</span>
            </div>
            <div class="minimo-track"><div class="minimo-fill ${ok ? 'done' : ''}" style="width:${pct}%"></div></div>
          </div>
        `;
      }

      if (info.reqTot > 0 && info.reqTec === 0 && info.reqDoc === 0) {
        const pct = Math.min(100, Math.round((info.valTotMeses / info.reqTot) * 100));
        const ok = info.valTotMeses >= info.reqTot - 0.01;
        barsHtml += `
          <div class="minimo-meter">
            <div class="minimo-meter-head">
              <span>⏱️ Exp. Total mínima</span>
              <span style="color:${ok ? 'var(--success)' : 'var(--primary)'}">${info.valTotMeses.toFixed(1)} / ${info.reqTot} m ${ok ? '✓' : ''}</span>
            </div>
            <div class="minimo-track"><div class="minimo-fill ${ok ? 'done' : ''}" style="width:${pct}%"></div></div>
          </div>
        `;
      }

      const badgeEstado = info.metaAlcanzada
        ? `<span class="badge badge-success">🎉 ¡MÍNIMOS DEL PERFIL ALCANZADOS / SUPERADOS!</span>`
        : `<span class="badge badge-primary">🧭 Guía de ruta mínima (${sugList.length} de ${state.soportes.itemsAceptados.length} ítems)</span>`;

      const mensajeGuia = info.metaAlcanzada
        ? `Ya has respaldado con soportes válidos en verde el título habilitante y los tiempos mínimos exigidos por el perfil. <strong>Puedes continuar validando las demás certificaciones</strong> si deseas dejar trazabilidad completa o pasar al Cierre.`
        : `Para cubrir los mínimos del perfil de forma óptima, prioriza los ítems marcados con <strong>⭐ Ruta mínima</strong> (${escapeHtml(sugLabels || "título")}). Puedes auditar igualmente cualquier otro soporte sin restricción.`;

      box.innerHTML = `
        <div class="minimos-top">
          <div class="minimos-title">Asistente de Cobertura Mínima del Perfil</div>
          ${badgeEstado}
        </div>
        <div class="minimos-bars">${barsHtml}</div>
        <div class="minimos-hint">${mensajeGuia}</div>
      `;
    }

    function sincronizarItemsChecklist() {
      if (!state.soportes) state.soportes = initSoportesState();
      const nuevosItems = construirItemsAceptados();
      const prevAsignaciones = state.soportes.asignaciones || {};
      const nuevasAsignaciones = {};
      nuevosItems.forEach((it) => {
        nuevasAsignaciones[it.id] = prevAsignaciones[it.id] || [];
      });
      state.soportes.itemsAceptados = nuevosItems;
      state.soportes.asignaciones = nuevasAsignaciones;
      if (state.soportes._checklistSeleccionadoId && !nuevosItems.some((i) => i.id === state.soportes._checklistSeleccionadoId)) {
        state.soportes._checklistSeleccionadoId = null;
      }
      const badge = $("navBadgeSoportes");
      if (badge) {
        badge.textContent = String(nuevosItems.length);
        badge.classList.remove("hidden");
      }
    }

    function wireSoporteDropzoneGlobal() {
      const drop = $("soporteDropzoneGlobal"), input = $("soporteFileInput");
      if (!drop || !input) return;
      drop.addEventListener("click", () => { if (!drop.classList.contains("deshabilitado")) input.click(); });
      drop.addEventListener("dragover", (e) => { e.preventDefault(); if (!drop.classList.contains("deshabilitado")) drop.classList.add("dragover"); });
      drop.addEventListener("dragleave", () => drop.classList.remove("dragover"));
      drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("dragover"); if (!drop.classList.contains("deshabilitado") && e.dataTransfer.files && e.dataTransfer.files.length) agregarArchivosACola(Array.from(e.dataTransfer.files)); });
      input.addEventListener("change", (e) => { if (e.target.files && e.target.files.length) agregarArchivosACola(Array.from(e.target.files)); e.target.value = ""; });
    }

    function agregarArchivosACola(files) {
      if (!state.soportes) return;
      files.forEach((f) => {
        if (!f.name.toLowerCase().endsWith(".pdf")) { alert(`"${f.name}" no es PDF.`); return; }
        state.soportes.cola.push({
          file: f,
          nombre: f.name,
          estado: "en_cola",
          textoExtraido: "",
          itemId: null,
          confianza: null,
          motivoClasificacion: "",
          contraste: null,
          resumenIA: "",
          errorDetalle: null
        });
      });
      renderSoportesView();
    }

    function renderSoportesView() {
      const alerta = $("soporteAlertaVista1"), contenido = $("soporteContenido");
      if (!state.raw || !state.evaluation || !state.evaluation.cumple_perfil) {
        alerta.classList.remove("hidden");
        contenido.classList.add("hidden");
        return;
      }
      alerta.classList.add("hidden");
      contenido.classList.remove("hidden");
      if (!state.soportes) {
        state.soportes = initSoportesState();
        sincronizarItemsChecklist();
      }

      $("soporteMetaAspirante").textContent = state.raw.aspirante || "—";
      $("soporteMetaNecesidad").textContent = state.raw.necesidad || "";
      $("soporteMetaCorte").textContent = (state.cleanOutput && state.cleanOutput.validacion_perfil && state.cleanOutput.validacion_perfil.fecha_grado_habilitante) || "—";

      const drop = $("soporteDropzoneGlobal"), btn = $("btnValidarDocumentos");
      if (state.soportes.procesando) {
        drop.classList.add("deshabilitado");
        btn.disabled = true;
      } else {
        drop.classList.remove("deshabilitado");
        btn.disabled = state.soportes.cola.filter(a => a.estado === "en_cola").length === 0;
      }

      const infoMinimos = calcularAsistenciaMinimos();
      renderMinimosAssistant(infoMinimos);
      renderChecklistDashboard(infoMinimos);
      renderSoporteCrossAuditAlerts();
      renderSoporteVerdict();
      renderSoporteCola();
      renderSoporteTablaClasificacion();
      renderSoporteProgreso();
      renderSoporteJsonPreview();
    }

    function renderChecklistDashboard(infoMinimos) {
      const grid = $("checklistGrid"), statsEl = $("checklistStats"), totalEl = $("chkTotalCount"), inspector = $("chkInspector");
      if (!grid || !state.soportes) return;
      const items = state.soportes.itemsAceptados || [];
      totalEl.textContent = String(items.length);
      const sugeridosSet = (infoMinimos && infoMinimos.sugeridosSet) || new Set();

      let cargados = 0, noCargados = 0, verdes = 0, amarillos = 0, rojos = 0;
      grid.innerHTML = "";

      items.forEach((it) => {
        const asignados = state.soportes.asignaciones[it.id] || [];
        const isLoaded = asignados.length > 0;
        if (isLoaded) cargados++; else noCargados++;

        const est = estadoItem(it.id, asignados);
        let semClass = "sem-gris", semBadge = `<span class="chk-pill pend">⬜ Pendiente</span>`;
        if (isLoaded) {
          if (est === "verde") { semClass = "sem-verde"; semBadge = `<span class="chk-pill ok">🟢 Correcto</span>`; verdes++; }
          else if (est === "amarillo" || est === "revisar") { semClass = "sem-amarillo"; semBadge = `<span class="chk-pill warn">🟡 Ilegible / Revisar</span>`; amarillos++; }
          else if (est === "rojo" || est === "error") { semClass = "sem-rojo"; semBadge = `<span class="chk-pill bad">🔴 Incorrecto</span>`; rojos++; }
          else { semClass = "sem-amarillo"; semBadge = `<span class="chk-pill pend">⏳ Procesando</span>`; }
        }

        const isSugerido = sugeridosSet.has(it.id);
        const sugBadge = isSugerido ? `<span class="chk-pill sug" title="Forma parte de la combinación mínima sugerida para cumplir el perfil">⭐ Ruta mínima</span>` : "";

        const loadBadge = isLoaded
          ? `<span class="chk-pill loaded">📎 Cargado (${asignados.length})</span>`
          : `<span class="chk-pill unloaded">No cargado</span>`;

        const isSelected = state.soportes._checklistSeleccionadoId === it.id;
        const archivosList = isLoaded ? asignados.map(a => a.nombre).join(", ") : "Sin PDF asignado aún";

        const card = document.createElement("div");
        card.className = `chk-card ${semClass} ${isSugerido ? "sugerido-minimo" : ""} ${isSelected ? "selected" : ""}`;
        card.innerHTML = `
          <div class="chk-top">
            <div class="chk-title">${escapeHtml(it.etiquetaCorta)}</div>
          </div>
          <div class="chk-sub">${escapeHtml(it.institucion)} · ${escapeHtml(it.rangoPostGrado || it.rangoExcel)}</div>
          <div class="chk-badges">
            ${sugBadge}
            ${loadBadge}
            ${semBadge}
            ${it.mesesNetos !== null ? `<span class="badge badge-neutral">${it.mesesNetos} m</span>` : `<span class="badge badge-educacion">Título</span>`}
          </div>
          <div style="font-size:0.73rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(archivosList)}">📄 ${escapeHtml(archivosList)}</div>
        `;
        card.addEventListener("click", () => {
          state.soportes._checklistSeleccionadoId = (state.soportes._checklistSeleccionadoId === it.id) ? null : it.id;
          renderChecklistDashboard(infoMinimos);
        });
        grid.appendChild(card);
      });

      statsEl.innerHTML = `
        <span class="stat-chip">📎 Cargados: <strong>${cargados}/${items.length}</strong></span>
        <span class="stat-chip" style="color:var(--success);">🟢 Correcto: <strong>${verdes}</strong></span>
        <span class="stat-chip" style="color:var(--warning);">🟡 Ilegible/Rev: <strong>${amarillos}</strong></span>
        <span class="stat-chip" style="color:var(--danger);">🔴 Incorrecto: <strong>${rojos}</strong></span>
        <span class="stat-chip">⬜ Faltantes: <strong>${noCargados}</strong></span>
      `;

      if (!state.soportes._checklistSeleccionadoId) {
        inspector.classList.add("hidden");
        inspector.innerHTML = "";
        return;
      }

      const selItem = items.find((x) => x.id === state.soportes._checklistSeleccionadoId);
      if (!selItem) { inspector.classList.add("hidden"); return; }

      const asignadosSel = state.soportes.asignaciones[selItem.id] || [];
      const detalleDocsHtml = asignadosSel.length > 0
        ? asignadosSel.map((a) => {
            const idxG = state.soportes.cola.indexOf(a);
            const dec = state.soportes.decisiones[idxG] || "sin decisión humana";
            return `<li style="margin-bottom:4px;"><strong>📄 ${escapeHtml(a.nombre)}</strong> — Estado IA: <strong>${escapeHtml(a.estado.toUpperCase())}</strong> · Decisión: <strong>${escapeHtml(dec)}</strong><br><span style="color:var(--text-muted);font-size:0.78rem;">${escapeHtml(a.resumenIA || "")}</span></li>`;
          }).join("")
        : `<li style="color:var(--danger);font-weight:600;">Aún no hay ningún PDF asociado a este ítem. Súbelo abajo o reasígnalo con el selector.</li>`;

      inspector.classList.remove("hidden");
      inspector.innerHTML = `
        <div class="chk-inspector-head">
          <div>
            <span class="badge ${selItem.tipo === 'titulo' ? 'badge-educacion' : (selItem.subtipo === 'sena' ? 'badge-sena' : (selItem.tipo === 'docente' ? 'badge-docente' : 'badge-tecnica'))}">${escapeHtml(selItem.subtipo.toUpperCase())}</span>
            ${sugeridosSet.has(selItem.id) ? `<span class="badge badge-primary" style="margin-left:4px;">⭐ Ruta mínima</span>` : ""}
            <strong style="margin-left:6px;font-size:0.92rem;">Detalle del requisito: ${escapeHtml(selItem.etiquetaCorta)}</strong>
          </div>
          <button class="btn" id="btnCerrarChkInspector" type="button" style="padding:4px 10px;">Cerrar detalle ✕</button>
        </div>
        <div class="chk-inspector-grid">
          <div class="chk-field-box"><div class="lbl">Entidad / Institución</div><div class="val">${escapeHtml(selItem.institucion || "—")}</div></div>
          <div class="chk-field-box"><div class="lbl">Cargo / Programa exigido</div><div class="val">${escapeHtml(selItem.itemAceptado.titulo || "—")}</div></div>
          <div class="chk-field-box"><div class="lbl">Rango declarado en Excel</div><div class="val">${escapeHtml(selItem.rangoExcel || "—")}</div></div>
          <div class="chk-field-box"><div class="lbl">Tramo Post-Grado Válido</div><div class="val">${escapeHtml(selItem.rangoPostGrado || selItem.rangoExcel || "—")} ${selItem.mesesNetos !== null ? `(${selItem.mesesNetos} m)` : ""}</div></div>
        </div>
        <div style="margin-top:10px;font-size:0.82rem;">
          <div class="meta-label">PDF(s) soportando este ítem (${asignadosSel.length})</div>
          <ul style="margin:4px 0 0;padding-left:18px;">${detalleDocsHtml}</ul>
        </div>
      `;
      const btnClose = $("btnCerrarChkInspector");
      if (btnClose) {
        btnClose.addEventListener("click", () => {
          state.soportes._checklistSeleccionadoId = null;
          renderChecklistDashboard(infoMinimos);
        });
      }
    }

    function renderSoporteCrossAuditAlerts() {
      const box = $("soporteAuditorCrossAlert");
      if (!box || !state.soportes) return;
      const alerts = [];
      const allPdfIntervals = [];

      (state.soportes.itemsAceptados || []).forEach((it) => {
        const asignados = state.soportes.asignaciones[it.id] || [];
        if (asignados.length > 1) {
          alerts.push(`<strong>Múltiples certificados en "${escapeHtml(it.etiquetaCorta)}" (${asignados.length} PDFs):</strong> verifica que correspondan a periodos distintos o complementarios de <em>${escapeHtml(it.institucion)}</em> y no a certificaciones duplicadas o solapadas.`);
        }
        asignados.forEach((a) => {
          const campos = (a.contraste && a.contraste.campos) || {};
          const fIni = campos.fecha_inicio && campos.fecha_inicio.pdf ? parseDateSafe(campos.fecha_inicio.pdf) : parseDateSafe(it.itemAceptado.fecha_inicio);
          const fFinRaw = campos.fecha_fin && campos.fecha_fin.pdf ? campos.fecha_fin.pdf : (it.itemAceptado.actual ? $("cutoffDate").value : it.itemAceptado.fecha_fin);
          const fFin = normalizeText(fFinRaw).includes("actual") ? parseDateSafe($("cutoffDate").value) : parseDateSafe(fFinRaw);
          if (fIni && fFin && fFin > fIni && it.tipo !== "titulo") {
            allPdfIntervals.push({ start: fIni, end: fFin, label: `${a.nombre} (${it.id})` });
          }
        });
      });

      const pdfOverlaps = computeOverlapWindows(allPdfIntervals);
      if (pdfOverlaps.length > 0) {
        const desc = pdfOverlaps.map((o) => `${formatDateISO(o.start)} → ${formatDateISO(o.end)} (${o.meses} m: ${o.labels.join(" ↔ ")})`).join(" | ");
        alerts.push(`<strong>Cruce de fechas entre soportes PDF (${pdfOverlaps.length}):</strong> ${escapeHtml(desc)}. Revisa compatibilidad horaria; el sistema consolida el tiempo neto sin doble conteo.`);
      }

      if (!alerts.length) {
        box.innerHTML = "";
        return;
      }
      box.innerHTML = `<div class="audit-alert-box">${alerts.map((a) => `<div style="margin-bottom:4px;">⚠️ ${a}</div>`).join("")}</div>`;
    }

    function renderSoporteVerdict() {
      if (!state.soportes) return;
      const items = state.soportes.itemsAceptados || [];
      let faltantes = 0, rojos = 0, amarillos = 0, verdes = 0;
      items.forEach((it) => {
        const asignados = state.soportes.asignaciones[it.id] || [];
        if (asignados.length === 0) { faltantes += 1; return; }
        const estado = estadoItem(it.id, asignados);
        if (estado === "rojo" || estado === "error") rojos += 1;
        else if (estado === "amarillo" || estado === "revisar") amarillos += 1;
        else if (estado === "verde") verdes += 1;
      });
      let veredicto = "INCOMPLETO", clase = "incompleto", mensaje = "";
      if (items.length === 0) { veredicto = "INCOMPLETO"; mensaje = "No hay ítems válidos post-grado para soportar."; }
      else if (faltantes > 0) { veredicto = "INCOMPLETO"; mensaje = `Faltan ${faltantes} de ${items.length} soportes del checklist.`; }
      else if (rojos > 0) { veredicto = "NO CUMPLE"; clase = "nocumple"; mensaje = `${rojos} ítem(s) marcados como incorrectos o inválidos.`; }
      else if (amarillos > 0) { veredicto = "CUMPLE CON OBSERVACIÓN"; clase = "incompleto"; mensaje = `Todos los ítems tienen soporte cargado; ${amarillos} requieren revisión humana (ilegible/parcial).`; }
      else { veredicto = "CUMPLE"; clase = "cumple"; mensaje = "Todos los ítems válidos post-grado están soportados y correctos (🟢)."; }

      state.soportes.veredicto = veredicto;
      $("soporteVerdictPill").textContent = veredicto;
      $("soporteVerdictPill").className = `verdict-pill ${clase}`;
      $("soporteVerdictBanner").className = `verdict-banner verdict-${clase}`;
      $("soporteVerdictTexto").textContent = mensaje;
      const detalles = [];
      if (verdes > 0) detalles.push(`🟢 Correctos: ${verdes}`);
      if (amarillos > 0) detalles.push(`🟡 Ilegible/Revisar: ${amarillos}`);
      if (rojos > 0) detalles.push(`🔴 Incorrectos: ${rojos}`);
      if (faltantes > 0) detalles.push(`⬜ Sin cargar: ${faltantes}`);
      $("soporteVerdictDetalle").textContent = detalles.join(" · ");
    }

    function estadoItem(itemId, asignados) {
      if (!asignados || asignados.length === 0) return "faltante";
      const decisiones = asignados.map((a) => state.soportes.decisiones[state.soportes.cola.indexOf(a)] || null);
      if (decisiones.includes("negado")) return "rojo";
      if (decisiones.includes("validado") || decisiones.includes("corregido")) return "verde";
      const estados = asignados.map((a) => a.estado);
      if (estados.includes("error")) return "error";
      if (estados.includes("rojo")) return "rojo";
      if (estados.includes("amarillo") || estados.includes("revisar")) return "amarillo";
      if (estados.every((e) => e === "verde")) return "verde";
      if (estados.includes("procesando")) return "procesando";
      if (estados.includes("en_cola")) return "pendiente";
      return "pendiente";
    }

    function renderSoporteCola() {
      const ul = $("soporteColaPdfs"); if (!ul) return; ul.innerHTML = "";
      if (!state.soportes || state.soportes.cola.filter(a => a.estado === "en_cola").length === 0) {
        ul.innerHTML = `<li style="color:var(--text-muted);justify-content:center;">No hay PDFs pendientes en cola. Arrastra archivos en el recuadro superior.</li>`;
        return;
      }
      state.soportes.cola.forEach((a, idx) => {
        if (a.estado !== "en_cola") return;
        ul.innerHTML += `<li><span>📄 ${escapeHtml(a.nombre)}</span><button class="btn-quitar" data-idx="${idx}" type="button">✕</button></li>`;
      });
      ul.querySelectorAll(".btn-quitar").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (state.soportes.procesando) return;
          state.soportes.cola.splice(Number(btn.dataset.idx), 1);
          renderSoportesView();
        });
      });
    }

    function renderSoporteProgreso() {
      const wrap = $("soporteProgresoWrap"), fill = $("soporteProgresoFill"), txt = $("soporteProgresoTexto");
      if (!state.soportes || !state.soportes.procesando) { wrap.classList.add("hidden"); fill.style.width = "0%"; txt.textContent = ""; return; }
      const total = state.soportes._totalProcesar || 0, hechos = state.soportes._procesados || 0, pct = total > 0 ? Math.round((hechos / total) * 100) : 0;
      wrap.classList.remove("hidden"); fill.style.width = `${pct}%`;
      txt.innerHTML = `<span class="spinner"></span> Procesando ${hechos} de ${total}${state.soportes._archivoActual ? `: ${escapeHtml(state.soportes._archivoActual)}` : '...'}`;
    }

    function renderSoporteTablaClasificacion() {
      const tbody = $("soporteTablaClasificacion"); if (!tbody) return; tbody.innerHTML = ""; if (!state.soportes) return;

      if (state.soportes.cola.length === 0) {
        tbody.innerHTML = `<tr><td colspan="3" style="color:var(--text-muted);text-align:center;padding:16px;">Aún no hay PDFs cargados.</td></tr>`;
        return;
      }

      state.soportes.cola.forEach((a) => {
        const idxGlobal = state.soportes.cola.indexOf(a);
        let asignadoHtml = "", estadoBadge = "", esActivo = false;

        if (a.estado === "en_cola") {
          asignadoHtml = `<span style="color:var(--text-muted);font-size:0.8rem;">En cola (pulsa Validar documentos con IA)</span>`;
          estadoBadge = `<span class="badge badge-neutral">EN COLA</span>`;
        } else if (a.estado === "procesando") {
          asignadoHtml = `<span style="color:var(--text-muted);font-size:0.8rem;">Analizando PDF...</span>`;
          estadoBadge = `<span class="badge badge-neutral">PROCESANDO</span>`;
        } else {
          asignadoHtml = `<select class="selector-asignacion" data-idx="${idxGlobal}">${opcionesSelectAsignacion(a.itemId || "")}</select>`;
          estadoBadge = badgeEstadoArchivo(a, idxGlobal);
          esActivo = (state.soportes._detalleActivoIdx === idxGlobal);
        }

        tbody.innerHTML += `<tr class="fila-expandible ${esActivo ? 'fila-activa' : ''}" data-idx="${idxGlobal}"><td>📄 <strong>${escapeHtml(a.nombre)}</strong></td><td>${asignadoHtml}</td><td>${estadoBadge}</td></tr>`;
      });

      tbody.querySelectorAll(".selector-asignacion").forEach((sel) => {
        sel.addEventListener("click", (e) => e.stopPropagation());
        sel.addEventListener("change", (e) => { reasignarArchivo(Number(sel.dataset.idx), e.target.value); });
      });
      tbody.querySelectorAll(".fila-expandible").forEach((tr) => {
        tr.addEventListener("click", () => { abrirSidebarDetalle(Number(tr.dataset.idx)); });
      });
    }

    function opcionesSelectAsignacion(selectedId) {
      let html = `<option value="">— Sin asignar (Seleccionar soporte) —</option>`;
      (state.soportes.itemsAceptados || []).forEach((it) => {
        html += `<option value="${escapeHtml(it.id)}" ${it.id === selectedId ? "selected" : ""}>${escapeHtml(it.etiquetaCorta)}</option>`;
      });
      return html;
    }

    function badgeEstadoArchivo(a, idxGlobal) {
      const dec = idxGlobal !== undefined ? state.soportes.decisiones[idxGlobal] : null;
      if (dec === "negado") return `<span class="badge badge-danger">🔴 INCORRECTO (Humano)</span>`;
      if (dec === "validado" || dec === "corregido") return `<span class="badge badge-success">🟢 CORRECTO (Humano)</span>`;
      if (a.estado === "verde") return `<span class="badge badge-success">🟢 CORRECTO</span>`;
      if (a.estado === "amarillo") return `<span class="badge badge-warning">🟡 ILEGIBLE / REVISAR</span>`;
      if (a.estado === "rojo") return `<span class="badge badge-danger">🔴 INCORRECTO</span>`;
      if (a.estado === "revisar") return `<span class="badge badge-warning">🟡 REVISAR</span>`;
      if (a.estado === "procesando") return `<span class="badge badge-neutral">PROCESANDO</span>`;
      if (a.estado === "sin_clasificar") return `<span class="badge badge-warning">🟡 SIN ASIGNAR</span>`;
      if (a.estado === "error") return `<span class="badge badge-danger">🔴 ERROR</span>`;
      return `<span class="badge badge-neutral">${escapeHtml(a.estado.toUpperCase())}</span>`;
    }

    function reasignarArchivo(idxGlobal, nuevoItemId) {
      if (!state.soportes) return;
      const archivo = state.soportes.cola[idxGlobal];
      if (!archivo) return;

      Object.keys(state.soportes.asignaciones).forEach((itemId) => {
        const arr = state.soportes.asignaciones[itemId];
        const pos = arr.indexOf(archivo);
        if (pos > -1) arr.splice(pos, 1);
      });

      if (!nuevoItemId) {
        archivo.itemId = null;
        archivo.estado = "sin_clasificar";
        archivo.contraste = null;
        archivo.resumenIA = "Sin asignar en el checklist.";
        renderSoportesView();
        return;
      }

      archivo.itemId = nuevoItemId;
      state.soportes.asignaciones[nuevoItemId].push(archivo);

      const apiKey = $("apiKey").value.trim();
      if (archivo.textoExtraido && archivo.textoExtraido.trim().length >= 30 && apiKey) {
        const item = state.soportes.itemsAceptados.find((it) => it.id === nuevoItemId);
        if (item) {
          archivo.estado = "procesando";
          renderSoportesView();
          contrastarConIA(item, archivo.textoExtraido, apiKey).then((resultado) => {
            archivo.contraste = resultado.contraste;
            archivo.resumenIA = resultado.resumenIA;
            archivo.estado = resultado.estado;
            renderSoportesView();
            if (state.soportes._detalleActivoIdx === idxGlobal) abrirSidebarDetalle(idxGlobal);
          }).catch((err) => {
            archivo.estado = "error";
            archivo.errorDetalle = err.message;
            renderSoportesView();
          });
          return;
        }
      } else if (!archivo.textoExtraido || archivo.textoExtraido.trim().length < 30) {
        archivo.estado = "amarillo";
        archivo.resumenIA = "Asignado manualmente. PDF sin capa de texto legible (escaneo); requiere validación visual.";
      } else {
        archivo.estado = "revisar";
      }
      renderSoportesView();
    }

    function abrirSidebarDetalle(idxGlobal) {
      if (!state.soportes) return;
      const a = state.soportes.cola[idxGlobal];
      if (!a) return;
      state.soportes._detalleActivoIdx = idxGlobal;
      const sidebar = $("detalleSidebar"), title = $("detalleSidebarTitle"), viewer = $("pdfViewerContainer"), content = $("detalleSidebarContent");
      sidebar.classList.remove("hidden");
      title.textContent = a.nombre;

      if (!a._pdfUrl) { a._pdfUrl = URL.createObjectURL(a.file); }
      viewer.innerHTML = `<iframe src="${a._pdfUrl}#toolbar=0&navpanes=0"></iframe>`;

      const decision = state.soportes.decisiones[idxGlobal] || null, nota = state.soportes.notas[idxGlobal] || "", campos = (a.contraste && a.contraste.campos) || {};
      let tablaHtml = "";
      if (a.estado === "error") tablaHtml = `<div style="color:var(--danger);font-weight:600;margin-bottom:12px;">Error: ${escapeHtml(a.errorDetalle || 'Fallo desconocido')}</div>`;
      else if (Object.keys(campos).length > 0) {
        tablaHtml = `<table class="soporte-tabla-contraste"><thead><tr><th>Campo</th><th>Excel</th><th>PDF</th><th>Estado</th></tr></thead><tbody>`;
        Object.keys(campos).forEach((campo) => {
          const c = campos[campo];
          let icono = "🟡";
          if (c.coincide === true) icono = "🟢";
          else if (c.coincide === false) icono = "🔴";
          tablaHtml += `<tr><td><strong>${escapeHtml(campo)}</strong></td><td>${escapeHtml(c.excel || "—")}</td><td>${escapeHtml(c.pdf || "—")}</td><td>${icono}</td></tr>`;
        });
        tablaHtml += `</tbody></table>`;
      } else tablaHtml = `<div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:8px;">Sin contraste automático (puedes asignarlo o validarlo visualmente con el PDF de arriba).</div>`;

      let retryBtn = "";
      if (a.estado === "error" || a.estado === "sin_clasificar" || a.estado === "amarillo") {
        retryBtn = `<button class="btn btn-warning" id="btnReintentar" type="button" style="width:100%;margin-bottom:8px;">Reintentar Procesamiento IA</button>`;
      }

      content.innerHTML = `
        ${retryBtn}
        ${tablaHtml}
        <div class="meta-label">Resumen IA</div>
        <textarea class="soporte-resumen-ia" readonly>${escapeHtml(a.resumenIA || "")}</textarea>
        <div class="meta-label">Nota del validador</div>
        <textarea class="soporte-nota-validador" id="nota-${idxGlobal}" placeholder="Observaciones sobre legibilidad, fechas o compatibilidad...">${escapeHtml(nota)}</textarea>
        <div class="soporte-decision-row">
          <button class="btn btn-success btn-decision" data-idx="${idxGlobal}" data-decision="validado" type="button">Validar (Correcto)</button>
          <button class="btn btn-warning btn-decision" data-idx="${idxGlobal}" data-decision="corregido" type="button">Aprobar con ajuste</button>
          <button class="btn btn-danger btn-decision" data-idx="${idxGlobal}" data-decision="negado" type="button">Negar (Incorrecto)</button>
        </div>
        <div style="font-size:0.8rem;color:var(--text-muted);margin-top:8px;">Decisión humana actual: <strong>${decision || "pendiente"}</strong></div>
      `;

      content.querySelectorAll(".btn-decision").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.soportes.decisiones[idxGlobal] = btn.dataset.decision;
          renderSoportesView();
          abrirSidebarDetalle(idxGlobal);
        });
      });

      const btnReintentar = content.querySelector("#btnReintentar");
      if (btnReintentar) {
        btnReintentar.addEventListener("click", () => {
          a.estado = "en_cola"; a.itemId = null; a.contraste = null; a.resumenIA = "";
          Object.keys(state.soportes.asignaciones).forEach((itemId) => {
            const arr = state.soportes.asignaciones[itemId];
            const pos = arr.indexOf(a);
            if (pos > -1) arr.splice(pos, 1);
          });
          cerrarSidebarDetalle();
          renderSoportesView();
        });
      }

      const notaEl = content.querySelector(".soporte-nota-validador");
      if (notaEl) notaEl.addEventListener("input", (e) => { state.soportes.notas[idxGlobal] = e.target.value; renderSoporteJsonPreview(); });
      renderSoporteTablaClasificacion();
    }

    function cerrarSidebarDetalle() {
      $("detalleSidebar").classList.add("hidden");
      if (state.soportes) state.soportes._detalleActivoIdx = null;
      renderSoporteTablaClasificacion();
    }

    async function validarDocumentosSoportes() {
      if (!state.soportes || state.soportes.procesando) return;
      const apiKey = $("apiKey").value.trim();
      if (!apiKey) { alert("Ingresa tu DeepSeek API Key."); $("apiKey").focus(); return; }
      const enCola = state.soportes.cola.filter((a) => a.estado === "en_cola");
      if (enCola.length === 0) return;

      state.soportes.procesando = true;
      state.soportes._totalProcesar = enCola.length;
      state.soportes._procesados = 0;
      $("btnValidarDocumentos").disabled = true;
      renderSoportesView();
      const model = $("modelSelect").value;

      for (let i = 0; i < enCola.length; i++) {
        const archivo = enCola[i];
        archivo.estado = "procesando";
        state.soportes._archivoActual = archivo.nombre;
        renderSoportesView();
        try {
          const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout de 60s excedido")), 60000));
          const texto = await Promise.race([extraerTextoPDF(archivo.file), timeoutPromise]);
          archivo.textoExtraido = texto;

          if (!texto || texto.trim().length < 30) {
            archivo.estado = "amarillo";
            archivo.itemId = null;
            archivo.resumenIA = "PDF sin capa de texto legible (escaneo). Asígnalo manualmente en el selector y revísalo en el visor.";
            archivo.contraste = { campos: {}, ilegible: true };
          } else {
            const clasificacion = await clasificarPDF(texto, apiKey, model);
            archivo.itemId = clasificacion.item_id || null;
            archivo.confianza = clasificacion.confianza || "baja";
            archivo.motivoClasificacion = clasificacion.motivo || "";
            if (!archivo.itemId) {
              archivo.estado = "sin_clasificar";
              archivo.resumenIA = `Sin asignación automática. ${archivo.motivoClasificacion}`;
            } else {
              const item = state.soportes.itemsAceptados.find((it) => it.id === archivo.itemId);
              if (!item) {
                archivo.estado = "sin_clasificar";
                archivo.itemId = null;
                archivo.resumenIA = "Clasificación apuntó a un ítem excluido o desconocido.";
              } else {
                const contraste = await Promise.race([contrastarConIA(item, texto, apiKey), timeoutPromise]);
                archivo.contraste = contraste.contraste;
                archivo.resumenIA = contraste.resumenIA;
                if (archivo.confianza === "baja") archivo.estado = "revisar";
                else if (archivo.confianza === "media") archivo.estado = contraste.estado === "rojo" ? "rojo" : "revisar";
                else archivo.estado = contraste.estado;
                state.soportes.asignaciones[archivo.itemId].push(archivo);
              }
            }
          }
        } catch (err) {
          console.error(err);
          archivo.estado = "error";
          archivo.errorDetalle = err.message;
          archivo.resumenIA = `Error: ${err.message}`;
        }
        state.soportes._procesados = i + 1;
        renderSoportesView();
      }
      state.soportes.procesando = false;
      state.soportes._archivoActual = null;
      renderSoportesView();
    }

    async function extraerTextoPDF(file) {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let texto = "";
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        texto += content.items.map((it) => it.str).join(" ") + "\n";
      }
      return texto;
    }

    async function clasificarPDF(textoPDF, apiKey, model) {
      const items = state.soportes.itemsAceptados.map((it) => ({
        id: it.id,
        tipo: it.tipo,
        subtipo: it.subtipo,
        datos: it.tipo === "titulo"
          ? { titulo: it.itemAceptado.titulo, institucion: it.itemAceptado.institucion, fecha_grado: it.itemAceptado.fecha_grado }
          : { cargo: it.itemAceptado.titulo, ocupacion: it.itemAceptado.ocupacion, institucion: it.itemAceptado.institucion, fecha_inicio: it.itemAceptado.fecha_inicio, fecha_fin: it.itemAceptado.actual ? "Actual" : it.itemAceptado.fecha_fin }
      }));

      const systemPrompt = `Eres un clasificador documental. Recibes el texto extraído de un PDF (soporte) y la lista de ítems aceptados post-grado del aspirante. Debes decidir a cuál ítem corresponde el PDF.
REGLAS:
- Si el PDF es un diploma, acta de grado o tarjeta profesional, asígnalo al ítem de tipo "titulo".
- Si es un certificado laboral, contrato o carta de experiencia, asígnalo al ítem de tipo "tecnica" o "docente" cuyo cargo, institución y fechas coincidan mejor.
- Si no puedes decidir con seguridad, devuelve "item_id": null y "confianza": "baja".
- Devuelve "confianza": "alta" solo si hay coincidencia clara de institución, cargo y fechas.
- Devuelve "confianza": "media" si hay coincidencia parcial.

FORMATO DE RESPUESTA:
Debes responder ÚNICAMENTE con un objeto JSON VÁLIDO, con esta estructura exacta:
{
  "item_id": "EXP-3" | "titulo" | null,
  "confianza": "alta" | "media" | "baja",
  "motivo": "Explicación breve (máx 25 palabras)"
}
Devuelve solo el json, sin explicaciones adicionales ni bloques de código.`;

      const userPrompt = JSON.stringify({ items_aceptados: items, texto_pdf: textoPDF.slice(0, 10000) });
      const response = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
        body: JSON.stringify({ model, messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }], temperature: 0.1 })
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      const result = await response.json();
      return limpiarYParsearJSON(result.choices[0].message.content);
    }

    async function contrastarConIA(item, textoPDF, apiKey) {
      const itemAceptado = item.itemAceptado;
      let datosEsperados = {}, camposEsperados = [];
      if (item.tipo === "titulo") {
        datosEsperados = { titulo: itemAceptado.titulo || "", institucion: itemAceptado.institucion || "", fecha_grado: itemAceptado.fecha_grado || "" };
        camposEsperados = ["titulo", "institucion", "fecha_grado"];
      } else {
        datosEsperados = { cargo: itemAceptado.titulo || "", ocupacion: itemAceptado.ocupacion || "", institucion: itemAceptado.institucion || "", fecha_inicio: itemAceptado.fecha_inicio || "", fecha_fin: itemAceptado.actual ? "Actual" : (itemAceptado.fecha_fin || "") };
        camposEsperados = ["cargo", "ocupacion", "institucion", "fecha_inicio", "fecha_fin"];
      }

      const systemPrompt = `Eres un auditor documental experto. Recibes el texto extraído de un PDF (soporte) y los datos esperados registrados en el Excel del aspirante. Tu tarea es:
1. Extraer del texto del PDF los campos solicitados (normalizando fechas a AAAA-MM-DD cuando sea posible).
2. Comparar cada campo del PDF contra el dato esperado del Excel.
3. Devolver un objeto JSON VÁLIDO.

FORMATO DE RESPUESTA (solo el json, sin explicaciones):
{
  "campos": {
    "nombre_del_campo": { 
      "pdf": "valor extraído o 'NO_LEGIBLE'", 
      "excel": "valor esperado", 
      "coincide": true | false | null, 
      "confianza": "alta" | "media" | "baja" 
    }
  },
  "resumen": "Una frase breve (máx 40 palabras) que resuma si el soporte corresponde o no al dato del Excel."
}

Reglas de comparación:
- Si un campo no aparece en el PDF o es ilegible, usa "coincide": null y "confianza": "baja".
- Si el campo aparece y coincide con el Excel (aunque con diferencias menores de formato), usa "coincide": true.
- Si el campo aparece y NO coincide, usa "coincide": false.
- Responde EXCLUSIVAMENTE con el objeto json válido.`;

      const userPrompt = JSON.stringify({ tipo_soporte: item.tipo, subtipo: item.subtipo, datos_esperados_excel: datosEsperados, campos_a_extraer: camposEsperados, texto_pdf: textoPDF.slice(0, 12000) });
      const response = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
        body: JSON.stringify({ model: $("modelSelect").value, messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }], temperature: 0.1 })
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      const result = await response.json();
      const parsed = limpiarYParsearJSON(result.choices[0].message.content);

      const campos = parsed.campos || {};
      let hayRojo = false, hayAmarillo = false;
      Object.keys(campos).forEach((k) => {
        if (campos[k].coincide === false) hayRojo = true;
        else if (campos[k].coincide === null || campos[k].confianza === "baja") hayAmarillo = true;
      });
      let estado = "verde";
      if (hayRojo) estado = "rojo";
      else if (hayAmarillo) estado = "amarillo";
      return { contraste: { campos }, resumenIA: parsed.resumen || "", estado };
    }

    function renderSoporteJsonPreview() {
      const el = $("soporteJsonPreview");
      if (el) el.textContent = JSON.stringify(construirSoportesCleanOutput(), null, 2);
    }

    function construirSoportesCleanOutput() {
      if (!state.soportes) return null;
      const items = state.soportes.itemsAceptados || [], asignacionesSerial = {};
      const infoMin = calcularAsistenciaMinimos();
      items.forEach((it) => {
        asignacionesSerial[it.id] = {
          etiqueta: it.etiquetaCorta,
          tipo: it.tipo,
          sugerido_ruta_minima: infoMin ? infoMin.sugeridosSet.has(it.id) : false,
          meses_netos_post_grado: it.mesesNetos,
          item_aceptado: { id: it.itemAceptado.id, titulo: it.itemAceptado.titulo, institucion: it.itemAceptado.institucion },
          archivos: (state.soportes.asignaciones[it.id] || []).map((a) => {
            const idx = state.soportes.cola.indexOf(a);
            return {
              nombre: a.nombre,
              estado: a.estado,
              confianza_clasificacion: a.confianza,
              motivo_clasificacion: a.motivoClasificacion,
              resumen_ia: a.resumenIA,
              contraste: a.contraste,
              decision_humano: state.soportes.decisiones[idx] || null,
              nota_validador: state.soportes.notas[idx] || "",
              error: a.errorDetalle || null
            };
          })
        };
      });
      const sinClasificar = state.soportes.cola.filter((a) => a.estado === "sin_clasificar" || a.estado === "error" || (!a.itemId && a.estado !== "en_cola")).map((a) => {
        const idx = state.soportes.cola.indexOf(a);
        return { nombre: a.nombre, estado: a.estado, resumen_ia: a.resumenIA, decision_humano: state.soportes.decisiones[idx] || null, nota_validador: state.soportes.notas[idx] || "", error: a.errorDetalle || null };
      });
      return {
        aspirante: state.raw.aspirante,
        necesidad: state.raw.necesidad,
        id_postulacion: state.raw.id_postulacion,
        fecha_generacion: new Date().toISOString(),
        veredicto_soportes: state.soportes.veredicto,
        cobertura_minimos_validados: infoMin ? {
          meta_alcanzada: infoMin.metaAlcanzada,
          titulo_validado: infoMin.tituloValidado,
          meses_tecnica_validados: infoMin.valTecMeses,
          meses_docente_validados: infoMin.valDocMeses,
          meses_docencia_sena_validados: infoMin.valDocSenaMeses,
          meses_total_validados: infoMin.valTotMeses
        } : null,
        asignaciones: asignacionesSerial,
        sin_clasificar: sinClasificar
      };
    }

    function downloadSoportesJSON() {
      const cleanOutput = construirSoportesCleanOutput(); if (!cleanOutput) return;
      const blob = new Blob([JSON.stringify(cleanOutput, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = `soportes_banin_${(state.raw.id_postulacion || "aspirante").replace(/[\u0300-\u036f]/g, "_")}.json`;
      a.click(); URL.revokeObjectURL(url);
    }

    /* ============================================================
       ================ VISTA 3: CIERRE CONSOLIDADO ===============
       ============================================================ */
    function renderCierreView() {
      const alerta = $("cierreAlertaVista1"), contenido = $("cierreContenido");
      if (!state.raw || !state.evaluation) {
        alerta.classList.remove("hidden");
        contenido.classList.add("hidden");
        return;
      }
      alerta.classList.add("hidden");
      contenido.classList.remove("hidden");

      if (state.evaluation.cumple_perfil && !state.soportes) {
        state.soportes = initSoportesState();
        sincronizarItemsChecklist();
      }

      const cumplePerfil = Boolean(state.evaluation.cumple_perfil);
      const cumpleHV = Boolean(state.cleanOutput && state.cleanOutput.validacion_perfil && state.cleanOutput.validacion_perfil.veredicto === "CUMPLE");
      const gradDateStr = (state.cleanOutput && state.cleanOutput.validacion_perfil && state.cleanOutput.validacion_perfil.fecha_grado_habilitante)
        || (resolveGraduationCutoff(state.raw, state.evaluation).dateStr)
        || "—";

      // 1. Encabezado del aspirante, necesidad y corte post-grado
      $("cierreMetaAspirante").textContent = `${state.raw.aspirante || "Sin nombre"}${state.raw.id_postulacion ? " · " + state.raw.id_postulacion : ""}`;
      $("cierreMetaNecesidad").textContent = state.raw.necesidad || "—";
      $("cierreMetaCorte").textContent = gradDateStr;

      const pdfsCargados = state.soportes ? state.soportes.cola.length : 0;
      const pasoPorFase2 = pdfsCargados > 0;
      const rutaBadge = $("cierreRutaBadge");
      const estadoSopTag = $("cierreEstadoSoportesTag");

      if (pasoPorFase2) {
        rutaBadge.textContent = `Ruta: Fase 1 → Fase 2 (${pdfsCargados} PDF) → Fase 3`;
        rutaBadge.className = "badge badge-primary";
      } else {
        rutaBadge.textContent = "Ruta: Salto directo Fase 1 → Fase 3 (Sin soportes)";
        rutaBadge.className = "badge badge-warning";
      }

      const verSop = pasoPorFase2 ? ((state.soportes && state.soportes.veredicto) || "INCOMPLETO") : "SIN SOPORTES (F1 → F3)";
      const infoMin = calcularAsistenciaMinimos();

      const dictamenBox = $("cierreDictamenBox");
      const pill = $("cierreVerdictPill"), banner = $("cierreVerdictBanner"), txt = $("cierreVerdictTexto");
      const criteriaList = $("cierreCriteriaList"), resumenLinea = $("cierreResumenLinea");

      // 2. Dictamen Integral de Perfil
      if (!cumplePerfil || !cumpleHV) {
        dictamenBox.style.borderLeft = "4px solid var(--danger)";
        pill.textContent = "NO CUMPLE";
        pill.className = "verdict-pill nocumple";
        banner.className = "verdict-banner verdict-nocumple";
        const faltantes = (state.cleanOutput && state.cleanOutput.validacion_perfil && state.cleanOutput.validacion_perfil.faltantes) || [];
        txt.textContent = !cumplePerfil
          ? (state.evaluation.sintesis_directa || "No cumple con la titulación exigida por el perfil.")
          : `No cumple tiempos mínimos post-grado (${faltantes.join("; ")}).`;
        estadoSopTag.textContent = pasoPorFase2 ? `Soportes: ${verSop}` : "Soportes: No evaluados (Salto F1→F3)";
        estadoSopTag.className = "badge badge-danger";
      } else if (pasoPorFase2 && verSop === "NO CUMPLE") {
        dictamenBox.style.borderLeft = "4px solid var(--danger)";
        pill.textContent = "NO CUMPLE";
        pill.className = "verdict-pill nocumple";
        banner.className = "verdict-banner verdict-nocumple";
        txt.textContent = "La Hoja de Vida cumple tiempos, pero existen soportes documentales inválidos o negados en Fase 2.";
        estadoSopTag.textContent = "Soportes: NO CUMPLE";
        estadoSopTag.className = "badge badge-danger";
      } else {
        dictamenBox.style.borderLeft = "4px solid var(--docente)";
        pill.textContent = "CUMPLE";
        pill.className = "verdict-pill cumple";
        banner.className = "verdict-banner verdict-cumple";
        txt.textContent = state.evaluation.sintesis_directa || "Acredita título habilitante y tiempos mínimos exigidos por el perfil.";

        if (!pasoPorFase2) {
          estadoSopTag.textContent = "Soportes Fase 2: Pendientes (Salto F1→F3)";
          estadoSopTag.className = "badge badge-warning";
        } else if (verSop === "CUMPLE") {
          estadoSopTag.textContent = "Soportes Fase 2: Validados 100% 🟢";
          estadoSopTag.className = "badge badge-success";
        } else if (infoMin && infoMin.metaAlcanzada) {
          estadoSopTag.textContent = "Soportes Fase 2: Mínimos cubiertos 🟢";
          estadoSopTag.className = "badge badge-success";
        } else {
          estadoSopTag.textContent = `Soportes Fase 2: ${verSop}`;
          estadoSopTag.className = "badge badge-warning";
        }
      }

      const resM = (state.cleanOutput && state.cleanOutput.resumen_meses) || {
        tecnica: 0, tecnica_pre_grado: 0, docente: 0, docente_pre_grado: 0,
        sena: 0, docencia_mas_sena_fusionado: 0, solape_docencia_sena: 0, total_neto_combinado: 0
      };
      const tagClass = (cumplePerfil && cumpleHV && (!pasoPorFase2 || verSop !== "NO CUMPLE")) ? "lit-tag" : "lit-tag warn";

      criteriaList.innerHTML = `
        <li><span class="${tagClass}">[a]</span> Título habilitante: <strong>${escapeHtml(state.evaluation.titulo_habilitante || "Ninguno")}</strong> (Grado: <strong>${escapeHtml(gradDateStr)}</strong>).</li>
        <li><span class="${tagClass}">[b]</span> Técnica pre-grado descontada: <strong>${Number(resM.tecnica_pre_grado || 0).toFixed(2)} m</strong> | Técnica post-grado neta: <strong>${Number(resM.tecnica || 0).toFixed(2)} m</strong>.</li>
        <li><span class="${tagClass}">[c]</span> Docente pre-grado descontada: <strong>${Number(resM.docente_pre_grado || 0).toFixed(2)} m</strong> | Docente post-grado neta: <strong>${Number(resM.docente || 0).toFixed(2)} m</strong> (Docencia + SENA fusionado: <strong>${Number(resM.docencia_mas_sena_fusionado || 0).toFixed(2)} m</strong>).</li>
      `;

      resumenLinea.innerHTML = `<strong>Título:</strong> ${escapeHtml(state.evaluation.titulo_habilitante || "Ninguno")} | <strong>NBC:</strong> ${escapeHtml(state.evaluation.nbc_identificado || "—")} | <strong>Corte Post-Grado:</strong> ${escapeHtml(gradDateStr)} | <strong>Total Neto Combinado:</strong> ${Number(resM.total_neto_combinado || 0).toFixed(2)} m`;

      // 3. Dashboard Consolidado de Meses: Hoja de Vida (Fase 1) vs. Validado en Fase 2
      const valTecF2 = pasoPorFase2 && infoMin ? Number(infoMin.valTecMeses || 0) : 0;
      const valDocSenaF2 = pasoPorFase2 && infoMin ? Number(infoMin.valDocSenaMeses || 0) : 0;
      const valTotF2 = pasoPorFase2 && infoMin ? Number(infoMin.valTotMeses || 0) : 0;

      const items = (state.soportes && state.soportes.itemsAceptados) || [];
      const verdesCount = pasoPorFase2
        ? items.filter((it) => estadoItem(it.id, state.soportes.asignaciones[it.id] || []) === "verde").length
        : 0;

      const badgeF2Tec = pasoPorFase2
        ? `<span class="badge ${valTecF2 > 0 ? 'badge-success' : 'badge-neutral'}">🟢 ${valTecF2.toFixed(2)} m validados F2</span>`
        : `<span class="badge badge-neutral">0.00 m validados F2</span>`;
      const badgeF2Doc = pasoPorFase2
        ? `<span class="badge ${valDocSenaF2 > 0 ? 'badge-success' : 'badge-neutral'}">🟢 ${valDocSenaF2.toFixed(2)} m validados F2</span>`
        : `<span class="badge badge-neutral">0.00 m validados F2</span>`;
      const badgeF2Tot = pasoPorFase2
        ? `<span class="badge ${valTotF2 > 0 ? 'badge-success' : 'badge-neutral'}">🟢 ${valTotF2.toFixed(2)} m validados F2</span>`
        : `<span class="badge badge-neutral">0.00 m validados F2</span>`;

      $("cierreGrid").innerHTML = `
        <div class="cierre-box">
          <h4>Experiencia Técnica Neta (Post-Grado)</h4>
          <div class="cierre-metric" style="color:var(--tecnica)">${Number(resM.tecnica || 0).toFixed(2)} m <span style="font-size:0.78rem;font-weight:600;color:var(--text-muted);">en HV</span></div>
          <div class="cierre-sub-metric">
            <span style="color:var(--text-muted);">Respaldo documental:</span>
            ${badgeF2Tec}
          </div>
        </div>
        <div class="cierre-box">
          <h4>Docencia + SENA (Neto Fusionado)</h4>
          <div class="cierre-metric" style="color:var(--docente)">${Number(resM.docencia_mas_sena_fusionado || 0).toFixed(2)} m <span style="font-size:0.78rem;font-weight:600;color:var(--text-muted);">en HV</span></div>
          <div style="font-size:0.74rem;color:var(--text-muted);">Doc. regla: ${Number(resM.docente || 0).toFixed(2)} m · SENA: ${Number(resM.sena || 0).toFixed(2)} m ${resM.solape_docencia_sena > 0 ? `(depura ${resM.solape_docencia_sena.toFixed(2)} m solape)` : "(contempla solapes)"}</div>
          <div class="cierre-sub-metric">
            <span style="color:var(--text-muted);">Respaldo documental:</span>
            ${badgeF2Doc}
          </div>
        </div>
        <div class="cierre-box">
          <h4>Total Neto Consolidado y Soportes</h4>
          <div class="cierre-metric" style="color:var(--primary)">${Number(resM.total_neto_combinado || 0).toFixed(2)} m <span style="font-size:0.78rem;font-weight:600;color:var(--text-muted);">en HV</span></div>
          <div style="font-size:0.74rem;color:var(--text-muted);">Checklist Fase 2: ${verdesCount} de ${items.length} ítem(s) en verde</div>
          <div class="cierre-sub-metric">
            <span style="color:var(--text-muted);">Respaldo documental:</span>
            ${badgeF2Tot}
          </div>
        </div>
      `;

      // 4. Diagrama de Gantt al cierre
      const ganttSec = $("cierreGanttSection");
      if (cumplePerfil && state.cleanOutput) {
        ganttSec.classList.remove("hidden");
        renderGantt(
          state.cleanOutput.formacion_pertinente,
          state.cleanOutput.experiencias_particionadas || [],
          parseDateSafe(state.cleanOutput.fecha_corte),
          parseDateSafe(state.cleanOutput.validacion_perfil.fecha_grado_habilitante),
          "cierreGanttContainer"
        );
      } else {
        ganttSec.classList.add("hidden");
      }

      if ($("badgeCierreItemsCount")) $("badgeCierreItemsCount").textContent = `${items.length} ítem(s)`;
      const tbody = $("tbodyCierreConsolidado");
      tbody.innerHTML = "";
      if (!items.length) {
        tbody.innerHTML = `<tr><td colspan="6" style="color:var(--text-muted);text-align:center;">No hay ítems válidos post-grado registrados.</td></tr>`;
      } else {
        items.forEach((it) => {
          const asig = (state.soportes && state.soportes.asignaciones[it.id]) || [];
          const est = estadoItem(it.id, asig);
          let semHtml = `<span class="badge badge-neutral">⬜ ${pasoPorFase2 ? "Sin cargar" : "No evaluado (F1→F3)"}</span>`;
          if (asig.length > 0) {
            if (est === "verde") semHtml = `<span class="badge badge-success">🟢 Correcto</span>`;
            else if (est === "amarillo" || est === "revisar") semHtml = `<span class="badge badge-warning">🟡 Revisar</span>`;
            else if (est === "rojo" || est === "error") semHtml = `<span class="badge badge-danger">🔴 Incorrecto</span>`;
          }
          const pdfNames = asig.length > 0 ? asig.map((a) => a.nombre).join(", ") : "—";
          const obs = asig.map((a) => {
            const idx = state.soportes.cola.indexOf(a);
            return state.soportes.notas[idx] || a.resumenIA || "";
          }).filter(Boolean).join(" | ");

          tbody.innerHTML += `
            <tr>
              <td><strong>${escapeHtml(it.etiquetaCorta)}</strong><br><span style="color:var(--text-muted);font-size:0.75rem;">${escapeHtml(it.institucion)}</span></td>
              <td>${escapeHtml(it.rangoPostGrado || it.rangoExcel)}</td>
              <td>${it.mesesNetos !== null ? `<strong>${it.mesesNetos} m</strong>` : "Habilitante"}</td>
              <td>${escapeHtml(pdfNames)}</td>
              <td>${semHtml}</td>
              <td style="font-size:0.78rem;">${escapeHtml(obs || "—")}</td>
            </tr>
          `;
        });
      }
    }

    function downloadActaCierreJSON() {
      const pasoPorFase2 = Boolean(state.soportes && state.soportes.cola.length > 0);
      const infoMin = calcularAsistenciaMinimos();
      const payload = {
        proceso: "Validación Perfiles BanIn SENA (v19)",
        fecha_cierre: new Date().toISOString(),
        ruta_ejecutada: pasoPorFase2 ? "F1 -> F2 -> F3" : "F1 -> F3 (sin soportes)",
        hoja_de_vida: state.cleanOutput,
        resumen_validado_fase2: {
          ejecutada: pasoPorFase2,
          meses_tecnica_validados: pasoPorFase2 && infoMin ? infoMin.valTecMeses : 0,
          meses_docencia_sena_validados: pasoPorFase2 && infoMin ? infoMin.valDocSenaMeses : 0,
          meses_total_validados: pasoPorFase2 && infoMin ? infoMin.valTotMeses : 0
        },
        soportes: construirSoportesCleanOutput(),
        observaciones_validador: state.cierreObservaciones || ""
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url;
      a.download = `acta_cierre_banin_v20_${((state.raw && state.raw.id_postulacion) || "aspirante").replace(/[\u0300-\u036f]/g, "_")}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }

    /* ============================================================
       ======== INTEGRACIÓN GOOGLE SHEETS (DATALOGGING v20) =======
       ============================================================ */
    function showSheetsBanner(targetId, type, htmlMsg) {
      const el = $(targetId);
      if (!el) return;
      el.className = `sheets-status-banner ${type}`;
      el.classList.remove("hidden");
      el.innerHTML = `<span>${htmlMsg}</span>`;
    }

    async function testSheetsConnection() {
      const url = ($("sheetsWebAppUrl").value || "").trim();
      const badge = $("sheetsConnBadge");
      if (!url) {
        alert("Ingresa la URL del Web App de Google Apps Script.");
        return;
      }
      badge.className = "badge badge-neutral";
      badge.textContent = "Conectando...";
      try {
        const res = await fetch(`${url}?action=bootstrap`, { method: "GET" });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || "Respuesta no válida");
        if (Array.isArray(data.postulaciones)) {
          data.postulaciones.forEach((p) => {
            if (p.id_inscripcion) state.maestroCache.set(String(p.id_inscripcion).trim().toUpperCase(), p);
          });
        }
        const totalPost = (data.resumen && data.resumen.total_postulaciones) || state.maestroCache.size || 0;
        const evalCount = (data.resumen && data.resumen.evaluados) || 0;
        badge.className = "badge badge-success";
        badge.textContent = `🟢 Conectado (${evalCount}/${totalPost} eval.)`;
      } catch (err) {
        badge.className = "badge badge-danger";
        badge.textContent = "🔴 Error de conexión";
        alert(`No se pudo conectar con Google Sheets: ${err.message}`);
      }
    }

    function extractCodigoNecFromText(text) {
      const m = String(text || "").match(/NEC-\d{4}-\d+/i);
      return m ? m[0].toUpperCase() : "";
    }

    function extractIdInscripcionFromRaw(raw) {
      const direct = String((raw && raw.id_postulacion) || "").trim().toUpperCase();
      const m = direct.match(/ASP-\d{4}-\d+/i);
      if (m) return m[0].toUpperCase();
      const fromFile = String((raw && raw.archivo) || "").match(/ASP-\d{4}-\d+/i);
      return fromFile ? fromFile[0].toUpperCase() : direct;
    }

    function construirPayloadDataloggingSheets() {
      if (!state.raw || !state.evaluation) {
        throw new Error("No hay evaluación activa para guardar.");
      }

      const idInscripcion = extractIdInscripcionFromRaw(state.raw);
      if (!idInscripcion) {
        throw new Error("No se detectó el id_inscripcion (ASP-2026-...) en el archivo del aspirante.");
      }

      const maestro = state.maestroCache.get(idInscripcion) || {};
      const codigoNec = extractCodigoNecFromText(state.raw.necesidad) || maestro.codigo_nec || "";
      const programaFormacion = maestro.programa_formacion || String(state.raw.necesidad || "").replace(/^NEC-\d{4}-\d+\s*[-–:]?\s*/i, "").trim();
      const evaluador = ($("evaluadorName").value || "Héctor Fabio Hoyos").trim();

      const cumplePerfil = Boolean(state.evaluation.cumple_perfil);
      const cumpleHV = Boolean(state.cleanOutput && state.cleanOutput.validacion_perfil && state.cleanOutput.validacion_perfil.veredicto === "CUMPLE");
      const pdfsCargados = state.soportes ? state.soportes.cola.length : 0;
      const pasoPorFase2 = pdfsCargados > 0;
      const rutaEvaluacion = pasoPorFase2 ? "F1 -> F2 -> F3" : "F1 -> F3 (sin soportes)";
      const verSop = pasoPorFase2 ? ((state.soportes && state.soportes.veredicto) || "INCOMPLETO") : "SIN SOPORTES (F1->F3)";
      const infoMin = calcularAsistenciaMinimos();

      const gradDateStr = (state.cleanOutput && state.cleanOutput.validacion_perfil && state.cleanOutput.validacion_perfil.fecha_grado_habilitante)
        || (resolveGraduationCutoff(state.raw, state.evaluation).dateStr)
        || "";

      const resM = (state.cleanOutput && state.cleanOutput.resumen_meses) || {
        tecnica: 0, docente: 0, docente_externa: 0, sena: 0,
        docencia_mas_sena_fusionado: 0, solape_docencia_sena: 0, total_neto_combinado: 0
      };

      const ruleDocencia = (state.cleanOutput && state.cleanOutput.reglas_aplicadas && state.cleanOutput.reglas_aplicadas.regla_docencia) || $("ruleDocencia").value;
      const ruleLicenciados = (state.cleanOutput && state.cleanOutput.reglas_aplicadas) ? Boolean(state.cleanOutput.reglas_aplicadas.licenciados) : $("ruleLicenciados").checked;
      const ruleFusionar = (state.cleanOutput && state.cleanOutput.reglas_aplicadas) ? Boolean(state.cleanOutput.reglas_aplicadas.fusionar_traslapes) : $("ruleFusionar").checked;

      // Meses brutos post-grado (sin fusionar traslapes) vs meses validados en Fase 2
      let mTecBrutos = Number(resM.tecnica || 0);
      let mDocBrutos = Number(resM.docente_externa || resM.docente || 0);
      if (state.cleanOutput && Array.isArray(state.cleanOutput.experiencias_particionadas)) {
        const ivTecRaw = [], ivDocRaw = [];
        state.cleanOutput.experiencias_particionadas.forEach((x) => {
          if (!x.pertinente || !(x.meses_validos > 0)) return;
          if (x.categoria === "tecnica") ivTecRaw.push(Number(x.meses_validos) || 0);
          else if (x.categoria === "docencia") ivDocRaw.push(Number(x.meses_validos) || 0);
        });
        mTecBrutos = +ivTecRaw.reduce((a, b) => a + b, 0).toFixed(2);
        mDocBrutos = +ivDocRaw.reduce((a, b) => a + b, 0).toFixed(2);
      }

      const mSena = Number(resM.sena || 0);
      const mTecValidados = pasoPorFase2 && infoMin ? Number(infoMin.valTecMeses || 0) : 0;
      const mDocValidados = pasoPorFase2 && infoMin ? Number(infoMin.valDocSenaMeses || 0) : 0;

      // Veredicto final y causal
      let veredictoFinal = "NO CUMPLE";
      let causalNoCumple = "N/A";
      const faltantes = (state.cleanOutput && state.cleanOutput.validacion_perfil && state.cleanOutput.validacion_perfil.faltantes) || [];

      if (!cumplePerfil) {
        veredictoFinal = "NO CUMPLE";
        causalNoCumple = "No acredita formación / título habilitante exigido por el perfil";
      } else if (!cumpleHV) {
        veredictoFinal = "NO CUMPLE";
        causalNoCumple = `Experiencia post-grado insuficiente (${faltantes.join("; ")})`;
      } else if (pasoPorFase2 && verSop === "NO CUMPLE") {
        veredictoFinal = "NO CUMPLE";
        causalNoCumple = "Soportes documentales inválidos o negados en Fase 2";
      } else {
        veredictoFinal = "CUMPLE";
        causalNoCumple = "N/A";
      }

      // Estado de soportes completos y resumen Fase 2
      const items = (state.soportes && state.soportes.itemsAceptados) || [];
      const verdesCount = pasoPorFase2
        ? items.filter((it) => estadoItem(it.id, state.soportes.asignaciones[it.id] || []) === "verde").length
        : 0;

      let soportesCompletos = "No evaluado (Salto F1->F3)";
      let veredictoFase2 = "SIN SOPORTES (F1->F3)";
      let resumenFase2 = `Salto directo F1->F3: 0.00 m validados documentalmente (HV neta: ${Number(resM.tecnica || 0).toFixed(2)} m tec, ${Number(resM.docencia_mas_sena_fusionado || 0).toFixed(2)} m doc+SENA).`;

      if (pasoPorFase2) {
        if (verSop === "CUMPLE") {
          soportesCompletos = `Sí (${verdesCount}/${items.length})`;
          veredictoFase2 = "CUMPLE";
        } else if (infoMin && infoMin.metaAlcanzada) {
          soportesCompletos = `Mínimos cubiertos (${verdesCount}/${items.length})`;
          veredictoFase2 = "MÍNIMOS CUBIERTOS";
        } else if (verSop === "NO CUMPLE") {
          soportesCompletos = `No cumple (${verdesCount}/${items.length})`;
          veredictoFase2 = "NO CUMPLE";
        } else {
          soportesCompletos = `Parcial (${verdesCount}/${items.length})`;
          veredictoFase2 = "CON OBSERVACIÓN";
        }
        resumenFase2 = `${verdesCount}/${items.length} soportes verdes (${pdfsCargados} PDF): ${mTecValidados.toFixed(2)} m tec y ${mDocValidados.toFixed(2)} m doc+SENA validados.`;
      }

      // Resumen ejecutivo consolidado
      const resumenBase = cumplePerfil
        ? `${state.evaluation.sintesis_directa || "Acredita titulación habilitante."} Exp. Técnica neta HV: ${Number(resM.tecnica || 0).toFixed(2)} m; Docencia+SENA neta HV: ${Number(resM.docencia_mas_sena_fusionado || 0).toFixed(2)} m.${pasoPorFase2 ? ` Validado F2: ${mTecValidados.toFixed(2)} m tec y ${mDocValidados.toFixed(2)} m doc+SENA.` : " Evaluación sin cargue de soportes (F1->F3)."}`
        : `${state.evaluation.sintesis_directa || "No cumple con el perfil académico exigido."}`;

      // Observaciones trazables (sin duplicación)
      const reglaTag = `Reglas: docencia=${ruleDocencia}; licenciado=${ruleLicenciados ? "sí" : "no"}; fusion=${ruleFusionar ? "sí" : "no"} | HV_neta=(tec:${Number(resM.tecnica || 0).toFixed(2)}m, doc+SENA:${Number(resM.docencia_mas_sena_fusionado || 0).toFixed(2)}m)`;
      const notaManual = (state.cierreObservaciones || "").trim();
      const observacionesFinales = notaManual ? `${notaManual} || ${reglaTag}` : reglaTag;

      const titulosAcad = cumplePerfil
        ? `${state.evaluation.titulo_habilitante || "Habilitado"}${state.evaluation.nbc_identificado ? ` (${state.evaluation.nbc_identificado})` : ""}`
        : (state.raw.formacion_formal.map((f) => f.titulo).filter(Boolean).join(" | ") || "Ninguno");

      // Soportes adjuntos para Auditoria_Soportes (14 cols)
      const soportesAdjuntos = [];
      if (pasoPorFase2 && state.soportes) {
        state.soportes.cola.forEach((a, idx) => {
          const item = items.find((it) => it.id === a.itemId);
          const dec = state.soportes.decisiones[idx] || null;
          const nota = state.soportes.notas[idx] || "";
          const estFinal = dec === "negado" ? "rojo" : ((dec === "validado" || dec === "corregido") ? "verde" : a.estado);
          const campos = (a.contraste && a.contraste.campos) || {};
          const fechaSop = (campos.fecha_grado && campos.fecha_grado.pdf)
            || (campos.fecha_fin && campos.fecha_fin.pdf)
            || (campos.fecha_inicio && campos.fecha_inicio.pdf)
            || "";
          const esLegible = (a.textoExtraido && a.textoExtraido.trim().length >= 30) || dec === "validado" || dec === "corregido";

          soportesAdjuntos.push({
            categoria_soporte: item ? item.subtipo : "sin_asignar",
            nombre_archivo: a.nombre,
            fecha_soporte: fechaSop,
            legible: esLegible ? "SÍ" : "NO",
            meses_respaldados: (item && item.mesesNetos !== null && estFinal === "verde") ? Number(item.mesesNetos) : 0,
            estado_item: estFinal.toUpperCase(),
            resumen_ia: nota ? `${a.resumenIA || ""} [Nota: ${nota}]`.trim() : (a.resumenIA || "")
          });
        });
      }

      return {
        evaluador,
        id_inscripcion: idInscripcion,
        codigo_nec: codigoNec,
        proceso_centro: maestro.proceso_centro || "",
        programa_formacion: programaFormacion,
        contratos_requeridos_nec: maestro.contratos_requeridos || 1,
        tipo_documento: maestro.tipo_documento || "CC",
        numero_documento: maestro.numero_documento || "",
        nombre_aspirante: String(state.raw.aspirante || maestro.nombre_aspirante || "").trim(),
        estado_prefiltro_banin: maestro.estado_banco || "Inscrito",
        motivo_prefiltro_banin: "N/A",
        titulos_academicos: titulosAcad,
        meses_tecnicos_brutos: mTecBrutos,
        meses_docentes_brutos: mDocBrutos,
        meses_instructor_sena: mSena,
        meses_tecnicos_validados: mTecValidados,
        meses_docentes_validados: mDocValidados,
        soportes_completos: soportesCompletos,
        alternativa_evaluada: (state.evaluation.requisitos_experiencia && state.evaluation.requisitos_experiencia.es_alternativa_o) ? "Alternativa O" : "Perfil estándar",
        veredicto_final: veredictoFinal,
        causal_no_cumple: causalNoCumple,
        resumen_ejecutivo: resumenBase,
        observaciones_evaluador: observacionesFinales,
        veredicto_fase2: veredictoFase2,
        resumen_fase2: resumenFase2,
        fecha_grado_usada: gradDateStr,
        ruta_evaluacion: rutaEvaluacion,
        soportes_adjuntos: soportesAdjuntos
      };
    }

    async function guardarEnGoogleSheets(statusTargetId) {
      const url = ($("sheetsWebAppUrl").value || "").trim();
      if (!url) {
        alert("Configura primero la URL del Web App de Google Sheets en la barra superior.");
        $("sheetsWebAppUrl").focus();
        return;
      }

      let payload;
      try {
        payload = construirPayloadDataloggingSheets();
      } catch (err) {
        showSheetsBanner(statusTargetId, "err", `⚠️ ${escapeHtml(err.message)}`);
        return;
      }

      const btns = ["btnGuardarSheetsV1", "btnGuardarSheetsRechazoV1", "btnGuardarSheetsCierre"].map((id) => $(id)).filter(Boolean);
      btns.forEach((b) => { b.disabled = true; });
      showSheetsBanner(statusTargetId, "loading", `<span class="spinner" style="margin-right:6px;"></span> Guardando <strong>${escapeHtml(payload.id_inscripcion)}</strong> (${escapeHtml(payload.veredicto_final)} · ${escapeHtml(payload.ruta_evaluacion)}) en Google Sheets...`);

      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload)
        });
        const data = await response.json();
        if (!data.ok) throw new Error(data.error || "Error desconocido en Apps Script");

        const badge = $("sheetsConnBadge");
        if (badge && data.resumen) {
          badge.className = "badge badge-success";
          badge.textContent = `🟢 Sincronizado (${data.resumen.evaluados}/${data.resumen.total_postulaciones} eval.)`;
        }

        const sopMsg = data.soportes_guardados > 0 ? ` · <strong>${data.soportes_guardados}</strong> soporte(s) en Auditoria_Soportes` : "";
        showSheetsBanner(
          statusTargetId,
          "ok",
          `✅ Guardado en Google Sheets · Fila <strong>${data.row}</strong> · Revisión <strong>v${data.version_revision}</strong> · Veredicto: <strong>${escapeHtml(payload.veredicto_final)}</strong> (${escapeHtml(payload.veredicto_fase2)})${sopMsg}`
        );
      } catch (err) {
        showSheetsBanner(statusTargetId, "err", `❌ Error al guardar en Google Sheets: ${escapeHtml(err.message)}`);
      } finally {
        btns.forEach((b) => { b.disabled = false; });
      }
    }

    /* ============================================================
       =========== CONTROL DE ACCESO / SESIÓN (v21) ==============
       ============================================================ */
    const SESSION_STORAGE_KEY = "banin_auth_user";

    function getActiveUser() {
      try {
        const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }

    function applyAuthenticatedUser(userObj) {
      if (!userObj) return;
      try { sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(userObj)); } catch (e) { /* ignore */ }
      const displayName = userObj.nombre_completo || userObj.usuario || "Evaluador";
      const rolLabel = (userObj.rol || "evaluador").toUpperCase();

      if ($("evaluadorName")) {
        $("evaluadorName").value = displayName;
        localStorage.setItem("banin_evaluador_name", displayName);
      }
      if ($("userSessionBadge")) {
        $("userSessionBadge").textContent = `👤 ${displayName} (${rolLabel})`;
      }
      if ($("userSessionPill")) {
        $("userSessionPill").classList.remove("hidden");
      }
      if ($("loginOverlay")) {
        $("loginOverlay").classList.add("hidden");
      }
    }

    function showLoginModal(prefillUser = "") {
      const overlay = $("loginOverlay");
      if (!overlay) return;
      overlay.classList.remove("hidden");
      if ($("loginErrorMsg")) {
        $("loginErrorMsg").classList.add("hidden");
        $("loginErrorMsg").textContent = "";
      }
      if ($("loginPassword")) $("loginPassword").value = "";
      if ($("loginUsuario")) {
        if (prefillUser) $("loginUsuario").value = prefillUser;
        setTimeout(() => $("loginUsuario").focus(), 40);
      }
    }

    function logoutUser() {
      const prev = getActiveUser();
      try { sessionStorage.removeItem(SESSION_STORAGE_KEY); } catch (e) { /* ignore */ }
      if ($("userSessionPill")) $("userSessionPill").classList.add("hidden");
      showLoginModal(prev ? prev.usuario : "");
    }

    async function handleLoginSubmit(e) {
      e.preventDefault();
      const usuario = ($("loginUsuario").value || "").trim();
      const password = ($("loginPassword").value || "").trim();
      const errBox = $("loginErrorMsg");
      const btnSubmit = $("btnLoginSubmit");
      const url = ($("sheetsWebAppUrl").value || DEFAULT_SHEETS_URL).trim();

      if (!usuario || !password) {
        errBox.textContent = "Ingresa usuario y contraseña.";
        errBox.classList.remove("hidden");
        return;
      }

      errBox.classList.add("hidden");
      btnSubmit.disabled = true;
      btnSubmit.textContent = "Verificando en Google Sheets...";

      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ accion: "login", usuario, password })
        });
        const data = await res.json();
        if (!data.ok || !data.user) {
          throw new Error(data.error || "Credenciales inválidas.");
        }
        applyAuthenticatedUser(data.user);
      } catch (err) {
        errBox.textContent = `❌ ${err.message}`;
        errBox.classList.remove("hidden");
      } finally {
        btnSubmit.disabled = false;
        btnSubmit.textContent = "Ingresar al sistema";
      }
    }

    function initAuthSession() {
      const form = $("loginForm");
      if (form) form.addEventListener("submit", handleLoginSubmit);

      const btnToggle = $("btnTogglePass");
      if (btnToggle && $("loginPassword")) {
        btnToggle.addEventListener("click", () => {
          const inp = $("loginPassword");
          inp.type = inp.type === "password" ? "text" : "password";
        });
      }

      const btnDemo = $("btnLoginDemo");
      if (btnDemo) {
        btnDemo.addEventListener("click", () => {
          const fallbackName = ($("evaluadorName").value || "Héctor Fabio Hoyos").trim();
          applyAuthenticatedUser({
            usuario: "modo_prueba",
            nombre_completo: fallbackName,
            rol: "prueba_local"
          });
        });
      }

      const btnLogout = $("btnLogout");
      if (btnLogout) btnLogout.addEventListener("click", logoutUser);

      const active = getActiveUser();
      if (active) {
        applyAuthenticatedUser(active);
      } else {
        showLoginModal("administrador");
      }
    }

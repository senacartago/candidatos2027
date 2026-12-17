function switchAppView(viewKey) {
  const targetId = `view-${viewKey}`;
  document.querySelectorAll(".view-section").forEach((sec) => {
    const isMatch = sec.id === targetId;
    sec.classList.toggle("active", isMatch);
    sec.classList.toggle("hidden", !isMatch);
  });

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    const isMatch = btn.dataset.view === viewKey;
    btn.classList.toggle("active", isMatch);
    btn.setAttribute("aria-selected", isMatch ? "true" : "false");
  });

  if (viewKey === "valorar-hv" && state.selectedUid) {
    renderSelectedCandidateDetail();
  }
  if (viewKey === "cierre" && typeof populateCierrePostuladoSelect === "function") {
    populateCierrePostuladoSelect(true);
  }
}

(function init() {
  initAuthGate();

  if (typeof initFuentesVerdadDashboard === "function") {
    initFuentesVerdadDashboard();
  }
  if (typeof initCierreModule === "function") {
    initCierreModule();
  }
  if (typeof initAuditoriaModule === "function") {
    initAuditoriaModule();
  }

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchAppView(btn.dataset.view));
  });

  document.querySelectorAll("[data-jump-view]").forEach((btn) => {
    btn.addEventListener("click", () => switchAppView(btn.dataset.jumpView));
  });

  switchAppView("inicio");

  $("cutoffDate").value = new Date().toISOString().slice(0, 10);
  if (state.sniesCatalog.size > 0 && $("catalogStatusLine")) {
    $("catalogStatusLine").innerHTML = `Catálogo SNIES/NBC precargado (<code>js/nbc.js</code>): <strong style="color:var(--success);">${state.sniesCatalog.size} denominaciones indexadas</strong> (+ carga externa opcional).`;
  }

  const savedWorker = localStorage.getItem("banin_cf_worker_url");
  if (savedWorker && $("cfWorkerUrl")) $("cfWorkerUrl").value = savedWorker;
  $("cfWorkerUrl")?.addEventListener("change", (e) => {
    const v = e.target.value.trim();
    if (v) localStorage.setItem("banin_cf_worker_url", v);
    else localStorage.removeItem("banin_cf_worker_url");
  });

  const savedKey = localStorage.getItem("deepseek_api_key");
  if (savedKey) $("apiKey").value = savedKey;
  $("apiKey").addEventListener("change", (e) => {
    const v = e.target.value.trim();
    if (v) localStorage.setItem("deepseek_api_key", v);
    else localStorage.removeItem("deepseek_api_key");
  });

  $("btnTheme").addEventListener("click", () => {
    document.body.classList.toggle("dark");
    renderSelectedCandidateDetail();
  });

  const dropzone = $("dropzone");
  const fileInput = $("fileInput");
  const catalogInput = $("catalogInput");

  dropzone.addEventListener("click", () => fileInput.click());
  $("btnAddMore").addEventListener("click", () => fileInput.click());
  if ($("btnLoadCatalog") && catalogInput) $("btnLoadCatalog").addEventListener("click", () => catalogInput.click());

  dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("dragover"); });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    if (e.dataTransfer.files) handleFilesBatch(e.dataTransfer.files);
  });

  fileInput.addEventListener("change", (e) => {
    if (e.target.files) handleFilesBatch(e.target.files);
    e.target.value = "";
  });

  if (catalogInput) catalogInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) handleCatalogFile(e.target.files[0]);
    e.target.value = "";
  });

  $("btnRestoreAllPertinence").addEventListener("click", () => {
    if (isReadOnlyRole()) return;
    const cand = state.candidates.find((c) => c.uid === state.selectedUid);
    if (!cand) return;
    cand.experiencias.forEach((e) => { e.manualPertinente = true; });
    recalculateAndRenderAll();
  });

  $("btnRemoveInvalid").addEventListener("click", () => {
    state.candidates = state.candidates.filter((c) => c.eval.status !== "SIN PERFIL" && c.eval.status !== "OTRO PERFIL");
    recalculateAndRenderAll();
  });

  $("btnClearAll").addEventListener("click", () => {
    state.candidates = [];
    state.selectedUid = null;
    state.aiAuditExecuted = false;
    const acc = $("inspectorAccordion");
    if (acc) {
      acc.removeAttribute("open");
      acc.classList.add("hidden");
    }
    state.masterPerfil = "";
    state.masterNecesidad = "";
    state.masterNBCInfo = { requiredNBCs: [], hasUnclassifiedOption: false, levelRequired: "any" };
    $("perfilMaestroBox").textContent = "Sube al menos un archivo Excel para extraer automáticamente el perfil del instructor y los requisitos de experiencia.";
    $("badgeNecesidadMaestro").textContent = "Sin necesidad cargada";
    renderMasterNBCBadges();
    recalculateAndRenderAll();
  });

  ["cutoffDate", "reqTec1", "reqDoc1", "reqTec2", "reqDoc2", "ruleDocSena"].forEach((id) => {
    $(id).addEventListener("change", recalculateAndRenderAll);
  });

  $("searchInput").addEventListener("input", renderCandidateTable);
  document.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest("#btnToggleLicenciado");
    if (!btn || isReadOnlyRole()) return;
    const cand = state.candidates.find((c) => c.uid === state.selectedUid);
    if (!cand || !cand.eval) return;
    const next = !cand.eval.licenciado.active;
    cand.licenciadoOverride = next === cand.eval.licenciado.auto ? null : next;
    recalculateAndRenderAll();
  });
  $("btnAuditBatchAI").addEventListener("click", () => {
    if (isReadOnlyRole()) return;
    runBatchAIAudit();
  });
  if ($("btnExportDatos")) $("btnExportDatos").addEventListener("click", exportBatchLogData);
  if ($("btnExportCSV")) $("btnExportCSV").addEventListener("click", exportCSV);
  if ($("btnCargarResultados")) $("btnCargarResultados").addEventListener("click", uploadBatchResultsToSheets);
})();

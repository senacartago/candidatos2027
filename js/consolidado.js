// Consolidado BanIn: NEC general, por proceso, por aspirante y sugerencia de NBC por profesión.
// Solo lectura. Usa la misma conexión de Apps Script que la suite (acciones GET get_banco_necesidades y get_evaluaciones).

const CONS_WEBAPP_URL = "https://script.google.com/macros/s/AKfycbw-VnLMIgkayQVSbqUM23JzfSe5RSLzkadcQihIveRT_IZPBaxqZmC_eug-O7g1bTrilA/exec";

// Nombres completos de los procesos. TICS, COMPL y VICTIMAS quedan con su código hasta confirmarlos.
const CONS_PROCESOS = {
  "AEM": "Articulación con la educación media",
  "FAVA": "Formación en Ambientes Virtuales de Aprendizaje",
  "CCIO": "Comercio y Servicios",
  "ET PROD": "Etapa productiva",
  "TICS": "TICS",
  "COMPL PRESENC": "COMPL PRESENC",
  "COMPL VIRTUAL": "COMPL VIRTUAL",
  "COMPL PRESENC VICTIMAS": "COMPL PRESENC VICTIMAS"
};
const CONS_SIN_PROCESO = "Sin proceso asignado";

const cons = { banco: [], necesidades: [], evaluaciones: [], catalogo: [], vista: "nec", ultimaTabla: [], filtroVerif: "Todos", necFiltro: "Todos", seleccionado: null, snapCache: new Map() };
const CONS_VERIFICACIONES = ["Todos", "Coincide", "Discrepa", "Pendiente de revisar", "Sin evaluar"];

const consEsc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const consNum = (v) => Number(v) || 0;
const consEstadoEl = () => document.getElementById("cons-estado");

// Un proceso legible. "#N/A", vacío o desconocido quedan como sin proceso.
function consProceso(codigo) {
  const c = String(codigo || "").trim();
  if (!c || c === "#N/A") return CONS_SIN_PROCESO;
  return CONS_PROCESOS[c] || c;
}

// Clasificación de la necesidad: proceso de la hoja Necesidades o, si no está, del catálogo.
function consProcesoDeNec(n) {
  const enHoja = n["PROCESO CENTRO"];
  if (enHoja && enHoja !== "#N/A") return consProceso(enHoja);
  const cat = cons.catalogo.find((c) => c.codigo_nec === n["CÓDIGO"]);
  return consProceso(cat ? cat.proceso_centro : "");
}

function consEvaluacionesVigentes() {
  // Una sola evaluación por inscripción: la más reciente.
  const mapa = new Map();
  cons.evaluaciones.forEach((e) => {
    const previa = mapa.get(e.id_inscripcion);
    if (!previa || String(e.timestamp_evaluacion) > String(previa.timestamp_evaluacion)) mapa.set(e.id_inscripcion, e);
  });
  return mapa;
}

function consCoincidencia(estadoBanco, veredicto) {
  if (!veredicto) return { txt: "Sin evaluar", clase: "b-neutro" };
  const banco = String(estadoBanco || "").toLowerCase();
  const eval_ = String(veredicto).toUpperCase();
  if (banco === "si cumple" && eval_ === "CUMPLE") return { txt: "Coincide", clase: "b-ok" };
  if (banco === "no cumple" && eval_ === "NO CUMPLE") return { txt: "Coincide", clase: "b-ok" };
  if ((banco === "si cumple" && eval_ === "NO CUMPLE") || (banco === "no cumple" && eval_ === "CUMPLE")) return { txt: "Discrepa", clase: "b-mal" };
  return { txt: "Pendiente de revisar", clase: "b-pend" };
}

async function consCargar() {
  const estado = consEstadoEl();
  estado.textContent = "Cargando datos desde Google Sheets…";
  try {
    const [b, f] = await Promise.all([
      fetch(`${CONS_WEBAPP_URL}?action=get_banco_necesidades`).then((r) => r.json()),
      fetch(`${CONS_WEBAPP_URL}?action=get_evaluaciones`).then((r) => r.json())
    ]);
    if (!b || !b.ok) throw new Error((b && b.error) || "No se pudo leer Banco y Necesidades.");
    cons.banco = b.banco_instructores || [];
    cons.necesidades = (b.necesidades || []).filter((n) => String(n["CÓDIGO"] || "").startsWith("NEC-"));
    cons.evaluaciones = (f && f.evaluaciones) || [];
    cons.catalogo = (f && f.catalogo_nec) || [];
    estado.textContent = `${cons.necesidades.length} NEC · ${cons.banco.length} inscripciones en banco · ${consEvaluacionesVigentes().size} aspirantes evaluados · corte ${b.timestamp || ""}`;
    consRender();
  } catch (err) {
    estado.innerHTML = `<span style="color:#b91c1c;">No se cargaron los datos: ${consEsc(err.message)}</span>`;
  }
}

// ---------- Vistas ----------

function consFiltrar(filas) {
  const q = (document.getElementById("cons-filtro").value || "").trim().toLowerCase();
  if (!q) return filas;
  return filas.filter((f) => Object.values(f).some((v) => String(v ?? "").toLowerCase().includes(q)));
}

function consVistaNec() {
  const vig = consEvaluacionesVigentes();
  const filas = cons.necesidades.map((n) => {
    const codigo = n["CÓDIGO"];
    const inscritos = cons.banco.filter((b) => b["Código Contratación"] === codigo);
    const cumplenBanco = inscritos.filter((b) => String(b["Estado en el banco"]).toLowerCase() === "si cumple").length;
    const evaluados = inscritos.filter((b) => vig.has(b["Id inscripción"]));
    const cumplenEval = evaluados.filter((b) => String(vig.get(b["Id inscripción"]).veredicto_final).toUpperCase() === "CUMPLE").length;
    return {
      NEC: codigo,
      Título: n["TÍTULO DE LA NECESIDAD"] || "",
      Proceso: consProcesoDeNec(n),
      Modalidad: String(n["TIPO DE FORMACIÓN"] || "").replace("Formación para el trabajo - ", ""),
      Tipo: n["TIPO DE NECESIDAD"] || "",
      "Instructores requeridos": consNum(n["INSTRUCTORES REQUERIDOS"]),
      "Inscritos en banco": inscritos.length,
      "Cumplen (banco)": cumplenBanco,
      "Evaluados": evaluados.length,
      "Cumplen (evaluación)": cumplenEval
    };
  });
  return { filas: consFiltrar(filas), titulo: "NEC general" };
}

function consVistaProceso() {
  const grupos = new Map();
  cons.necesidades.forEach((n) => {
    const p = consProcesoDeNec(n);
    if (!grupos.has(p)) grupos.set(p, []);
    grupos.get(p).push(n);
  });
  const orden = [...grupos.keys()].sort((a, b) => (a === CONS_SIN_PROCESO) - (b === CONS_SIN_PROCESO) || a.localeCompare(b));
  const filas = [];
  orden.forEach((p) => {
    const necs = grupos.get(p);
    const inscritos = necs.reduce((acc, n) => acc + cons.banco.filter((b) => b["Código Contratación"] === n["CÓDIGO"]).length, 0);
    filas.push({ Proceso: p, NEC: `${necs.length} necesidad(es)`, "Inscritos en banco": inscritos, Códigos: necs.map((n) => n["CÓDIGO"]).join(", ") });
  });
  return { filas: consFiltrar(filas), titulo: "Por proceso" };
}

function consVistaAspirante() {
  const vig = consEvaluacionesVigentes();
  const base = cons.necFiltro === "Todos" ? cons.banco : cons.banco.filter((b) => b["Código Contratación"] === cons.necFiltro);
  const todas = base.map((b) => {
    const ev = vig.get(b["Id inscripción"]);
    const veredicto = ev ? ev.veredicto_final : "";
    const cr = consCoincidencia(b["Estado en el banco"], veredicto);
    const nec = cons.necesidades.find((n) => n["CÓDIGO"] === b["Código Contratación"]);
    return {
      "ID inscripción": b["Id inscripción"],
      Aspirante: b["Nombre asp"] || "",
      NEC: b["Código Contratación"] || "",
      Proceso: nec ? consProcesoDeNec(nec) : CONS_SIN_PROCESO,
      "Estado en banco": b["Estado en el banco"] || "",
      "Veredicto evaluación": veredicto || "Sin evaluar",
      Verificación: cr.txt,
      "Fecha estado": b["Fecha Estado"] || ""
    };
  });
  const porVerif = cons.filtroVerif === "Todos" ? todas : todas.filter((f) => f.Verificación === cons.filtroVerif);
  return { filas: consFiltrar(porVerif), titulo: "Por aspirante", clave: "ID inscripción", clasesCol: { Verificación: (v) => (v === "Coincide" ? "b-ok" : v === "Discrepa" ? "b-mal" : v === "Sin evaluar" ? "b-neutro" : "b-pend") } };
}

function consRender() {
  if (typeof audRefrescarNec === "function") audRefrescarNec();
  const main = document.getElementById("cons-main");
  if (cons.vista === "profesion") return consRenderProfesion(main);
  const esAspirante = cons.vista === "aspirante";
  const modoNec = esAspirante && cons.necFiltro !== "Todos";
  const scrollPrevio = document.getElementById("cons-tabla-wrap") ? document.getElementById("cons-tabla-wrap").scrollTop : (cons.scrollTabla || 0);
  const necs = [...new Set(cons.banco.map((b) => b["Código Contratación"]))].filter(Boolean).sort();
  const filtroHtml = esAspirante ? `<div class="cons-filtros-fijos" style="position:sticky; top:0; z-index:5; background:#fff; padding:6px 0; display:flex; gap:12px; flex-wrap:wrap; align-items:flex-end;"><label style="font-size:0.8rem;">NEC
      <select id="cons-nec"><option value="Todos">Todos</option>${necs.map((n) => `<option value="${n}" ${n === cons.necFiltro ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <label style="font-size:0.8rem;">Verificación
      <select id="cons-verif">${CONS_VERIFICACIONES.map((v) => `<option value="${v}" ${v === cons.filtroVerif ? "selected" : ""}>${v}</option>`).join("")}</select></label>
    <button type="button" class="btn btn-xs" id="cons-limpiar">Limpiar filtros</button></div>` : "";
  const pie = `<div class="cons-nota">Los procesos TICS, COMPL PRESENC, COMPL VIRTUAL y COMPL PRESENC VICTIMAS se muestran con su código hasta confirmar su nombre.</div>`;

  if (modoNec) {
    main.innerHTML = `
      <h3 style="margin:0 0 6px;">Posición en listado · NEC ${consEsc(cons.necFiltro)}</h3>
      ${filtroHtml}
      <div id="cons-tabla-wrap" class="cons-tabla-wrap" style="margin-top:8px; max-height:30vh;"><div class="cons-nota" style="padding:8px;">Cargando posiciones…</div></div>
      <div class="card" id="cons-detalle" style="margin-top:12px;"><div class="cons-nota">Cargando…</div></div>${pie}`;
    consBindFiltrosAspirante();
    consPintarPosicionNec(cons.necFiltro, scrollPrevio);
    return;
  }

  const vista = { nec: consVistaNec, proceso: consVistaProceso, aspirante: consVistaAspirante }[cons.vista]();
  cons.ultimaTabla = vista.filas;
  const cabeceras = vista.filas.length ? Object.keys(vista.filas[0]) : [];
  const cuerpo = vista.filas.map((f) => `<tr ${vista.clave ? `data-id="${consEsc(f[vista.clave])}" data-nec="${consEsc(f.NEC)}" class="cons-fila" style="cursor:pointer;${cons.seleccionado === String(f[vista.clave]) ? "background:#eef2ff;" : ""}"` : ""}>${cabeceras.map((c) => {
    const v = f[c];
    const clase = vista.clasesCol && vista.clasesCol[c] ? `<span class="cons-badge ${vista.clasesCol[c](v)}">${consEsc(v)}</span>` : consEsc(v);
    return `<td>${clase}</td>`;
  }).join("")}</tr>`).join("");
  main.innerHTML = `
    <h3 style="margin:0 0 6px;">${consEsc(vista.titulo)} <span style="font-weight:400; color:#6b7280;">(${vista.filas.length} fila(s))</span></h3>
    ${filtroHtml}
    <div id="cons-tabla-wrap" class="cons-tabla-wrap" style="margin-top:8px;${esAspirante ? " max-height:30vh;" : ""}"><table class="cons-tabla"><thead><tr>${cabeceras.map((c) => `<th>${consEsc(c)}</th>`).join("")}</tr></thead>
    <tbody>${cuerpo || `<tr><td colspan="${cabeceras.length || 1}">Sin resultados.</td></tr>`}</tbody></table></div>
    ${esAspirante ? `<div class="card" id="cons-detalle" style="margin-top:12px;"><div class="cons-nota">Haga clic en una fila para ver el resumen de la postulación guardada.</div></div>` : ""}
    ${pie}`;
  if (esAspirante) {
    consBindFiltrosAspirante();
    const wrap = document.getElementById("cons-tabla-wrap");
    if (wrap) wrap.scrollTop = scrollPrevio;
    if (cons.seleccionado) consPintarDetalle(cons.seleccionado);
  }
}

function consBindFiltrosAspirante() {
  document.getElementById("cons-verif").addEventListener("change", (e) => { cons.filtroVerif = e.target.value; consRender(); });
  document.getElementById("cons-nec").addEventListener("change", (e) => { cons.necFiltro = e.target.value; cons.seleccionado = null; consRender(); });
}

// ---------- Profesión → NBC ----------

function consRenderProfesion(main) {
  main.innerHTML = `
    <h3 style="margin:0 0 6px;">Profesión → NBC posibles</h3>
    <div class="cons-nota">Solo se envía el texto de la profesión a DeepSeek, con el catálogo de NBC. No se envían datos del aspirante. El resultado es una sugerencia que el evaluador confirma con el título y su soporte.</div>
    <label style="font-size:0.82rem;">Profesión (texto libre)
      <textarea id="cons-profesion" rows="2" style="width:100%;" placeholder="Ej.: Licenciada en comunicación e informática educativa"></textarea>
    </label>
    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-top:8px;">
      <label style="font-size:0.8rem;">Clave DeepSeek <input id="cons-clave" type="password" autocomplete="off" style="min-width:260px;"></label>
      <button type="button" class="btn btn-xs btn-primary" id="cons-sugerir">Sugerir NBC</button>
    </div>
    <div class="cons-nota">La clave solo vive en esta pantalla y no se guarda. Si la suite usa un worker de Cloudflare (banin_cf_worker_url), se usa el mismo.</div>
    <div id="cons-profesion-res" style="margin-top:10px;"></div>`;
  document.getElementById("cons-sugerir").addEventListener("click", consSugerirNBC);
}

async function consSugerirNBC() {
  const texto = document.getElementById("cons-profesion").value.trim();
  const clave = document.getElementById("cons-clave").value.trim();
  const out = document.getElementById("cons-profesion-res");
  if (!texto) { out.innerHTML = `<span style="color:#b91c1c;">Escriba la profesión.</span>`; return; }
  const workerUrl = (localStorage.getItem("banin_cf_worker_url") || "").trim();
  if (!clave && !workerUrl) { out.innerHTML = `<span style="color:#b91c1c;">Falta la clave de DeepSeek o el worker.</span>`; return; }
  out.textContent = "Consultando DeepSeek…";
  const catalogo = [...new Map(NBC_KNOWLEDGE_BASE.map((x) => [x.cod_nbc + "|" + x.nbc, x])).values()];
  const lista = catalogo.map((x) => `${x.cod_nbc} | ${x.nbc}`).join("\n");
  const headers = { "Content-Type": "application/json" };
  if (workerUrl) { if (clave) headers["x-deepseek-key"] = clave; }
  else headers["Authorization"] = `Bearer ${clave}`;
  const body = {
    model: "deepseek-chat", temperature: 0, response_format: { type: "json_object" },
    messages: [
      { role: "system", content: 'Relacionas una profesión con los NBC de la lista. Responde solo JSON con la forma {"sugerencias":[{"cod_nbc":"","nbc":"","razon":""}]}. Usa solo códigos y nombres de la lista, máximo 5, ordenados de más a menos afín. Si no hay relación clara, devuelve una lista vacía.' },
      { role: "user", content: `Profesión: ${texto}\n\nNBC disponibles (código | nombre):\n${lista}` }
    ]
  };
  try {
    const res = await fetch(workerUrl || "https://api.deepseek.com/chat/completions", { method: "POST", headers, body: JSON.stringify(body) });
    const data = await res.json();
    const contenido = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || "{}";
    const sugerencias = (JSON.parse(contenido).sugerencias || []).map((s) => {
      const existe = catalogo.some((x) => String(x.cod_nbc) === String(s.cod_nbc) && x.nbc === s.nbc);
      return { ...s, validado: existe };
    });
    out.innerHTML = sugerencias.length ? `
      <table class="cons-tabla"><thead><tr><th>Código NBC</th><th>NBC</th><th>Razón</th><th>En catálogo</th></tr></thead><tbody>
      ${sugerencias.map((s) => `<tr><td>${consEsc(s.cod_nbc)}</td><td>${consEsc(s.nbc)}</td><td>${consEsc(s.razon)}</td>
        <td><span class="cons-badge ${s.validado ? "b-ok" : "b-mal"}">${s.validado ? "Sí" : "No: revisar"}</span></td></tr>`).join("")}
      </tbody></table>
      <div class="cons-nota">Sugerencia para el evaluador. Confirme con el título y su soporte antes de usarla.</div>`
      : `<span>DeepSeek no encontró NBC claros para esta profesión. Revise el título manualmente.</span>`;
  } catch (err) {
    out.innerHTML = `<span style="color:#b91c1c;">No se pudo consultar DeepSeek: ${consEsc(err.message)}</span>`;
  }
}

// ---------- Posiciones y resumen de la postulación guardada (solo lectura) ----------

function consFilaClic(e) {
  const bc = e.target.closest("[data-cons-constatar]");
  if (bc && typeof audAbrirConstatacion === "function") { audAbrirConstatacion(bc.dataset.consConstatar); return; }
  if (e.target.closest("#aud-enviar") && typeof audEnviarAjuste === "function") { audEnviarAjuste(); return; }
  if (e.target.closest("#cons-limpiar")) {
    cons.necFiltro = "Todos"; cons.filtroVerif = "Todos"; cons.seleccionado = null;
    document.getElementById("cons-filtro").value = "";
    consRender(); return;
  }
  if (e.target.closest("#cons-volver")) { cons.seleccionado = null; consRender(); return; }
  const tr = e.target.closest("tr[data-id], .cons-card-persona[data-id]");
  if (!tr) return;
  const wrap = document.getElementById("cons-tabla-wrap");
  cons.scrollTabla = wrap ? wrap.scrollTop : 0;
  // Desde la lista general, el clic abre la lista de posiciones de su NEC.
  if ((!cons.necFiltro || cons.necFiltro === "Todos") && tr.dataset.nec) cons.necFiltro = tr.dataset.nec;
  cons.seleccionado = tr.dataset.id;
  consRender();
}

async function consObtenerSnapshot(id, nec) {
  const clave = id + "|" + nec;
  if (cons.snapCache.has(clave)) return cons.snapCache.get(clave);
  const url = `${CONS_WEBAPP_URL}?action=get_snapshot&id_inscripcion=${encodeURIComponent(id)}&codigo_nec=${encodeURIComponent(nec)}`;
  const data = await fetch(url).then((r) => r.json());
  cons.snapCache.set(clave, data);
  return data;
}

// Orden de mérito como en la suite: CUMPLE, luego SENA, Docencia+SENA y Técnica. Sin evaluación al final.
async function consPosicionesNec(nec) {
  // Lista completa del NEC, sin filtro de verificación, para ver la posición de cada persona.
  const filas = cons.banco.filter((b) => b["Código Contratación"] === nec);
  const datos = await Promise.all(filas.map((f) => consObtenerSnapshot(f["Id inscripción"], nec).catch(() => null)));
  const ev = consEvaluacionesVigentes();
  const items = filas.map((f, i) => {
    const d = datos[i];
    const sn = d && d.snapshot;
    const e = ev.get(String(f["Id inscripción"]));
    const m = (sn && sn.meses) || {};
    const veredicto = sn ? sn.status : (e ? e.veredicto_final : "Sin evaluar");
    return {
      fila: f, data: d, evaluado: Boolean(sn || e), veredicto,
      cumple: String(veredicto).toUpperCase() === "CUMPLE" ? 1 : 0,
      sena: sn ? consNum(m.sena_neto) : 0,
      doc: sn ? consNum(m.docente_computado_neto) : consNum(e && e.meses_docentes_validados),
      tec: sn ? consNum(m.tecnico_neto) : consNum(e && e.meses_tecnicos_validados),
      version: sn ? ((d.record && d.record.version_revision) || sn.version_revision || "") : ""
    };
  });
  items.sort((a, b) => (b.evaluado - a.evaluado) || (b.cumple - a.cumple) || (b.sena - a.sena) || (b.doc - a.doc) || (b.tec - a.tec));
  let n = 0;
  items.forEach((it) => { it.pos = it.evaluado ? ++n : null; });
  return items;
}

function consTablaPosicion(items, filtroVerif) {
  if (!items.length) return `<div class="cons-nota" style="padding:8px;">Este NEC no tiene aspirantes inscritos.</div>`;
  const activo = filtroVerif && filtroVerif !== "Todos";
  const coinciden = activo ? items.filter((it) => consCoincidencia(it.fila["Estado en el banco"], it.veredicto).txt === filtroVerif).length : items.length;
  const cabecera = activo ? `<div class="cons-nota" style="padding:4px 0;">${coinciden} de ${items.length} aspirante(s) coinciden con "${consEsc(filtroVerif)}". Los demás aparecen atenuados.</div>` : "";
  const filas = items.map((it) => {
    const sel = cons.seleccionado === String(it.fila["Id inscripción"]);
    const atenuado = activo && consCoincidencia(it.fila["Estado en el banco"], it.veredicto).txt !== filtroVerif;
    const v = String(it.veredicto).toUpperCase();
    const badge = v === "CUMPLE" ? "b-ok" : v === "NO CUMPLE" ? "b-mal" : "b-neutro";
    const tiempos = it.evaluado ? `${it.sena.toFixed(1)}m SENA · ${it.doc.toFixed(1)}m Doc · ${it.tec.toFixed(1)}m Téc` : "—";
    return `<tr data-id="${consEsc(it.fila["Id inscripción"])}" class="cons-fila" style="cursor:pointer; ${sel ? "background:#eef2ff;" : ""}${atenuado ? " opacity:0.4;" : ""}">
      <td><strong>${it.pos ? "#" + it.pos : "—"}</strong> ${sel ? '<span class="cons-badge" style="background:#ede9fe; color:#5b21b6;">SELECCIONADO</span>' : ""}</td>
      <td>${consEsc(it.fila["Id inscripción"])}</td>
      <td>${consEsc(it.fila["Nombre asp"] || "")}</td>
      <td><span class="cons-badge ${badge}">${consEsc(it.veredicto)}</span></td>
      <td>${tiempos}</td>
      <td>${it.version ? "v" + consEsc(it.version) : "—"}</td>
      <td>${sel ? '<span style="color:#1d4ed8; font-weight:600;">En vista</span>' : '<span class="cons-badge b-neutro">Ver</span>'}</td></tr>`;
  }).join("");
  return cabecera + `<table class="cons-tabla"><thead><tr><th>Posición</th><th>ID inscripción</th><th>Aspirante</th><th>Veredicto</th><th>Tiempos HV</th><th>Versión</th><th>Acción</th></tr></thead><tbody>${filas}</tbody></table>`;
}

async function consPintarPosicionNec(nec, scroll) {
  const wrap = document.getElementById("cons-tabla-wrap");
  const det = document.getElementById("cons-detalle");
  if (!wrap || !det) return;
  const items = await consPosicionesNec(nec);
  if (cons.necFiltro !== nec) return;
  cons.posiciones = items;
  wrap.innerHTML = consTablaPosicion(items, cons.filtroVerif);
  wrap.scrollTop = scroll || 0;
  if (cons.seleccionado) consPintarDetalle(cons.seleccionado);
  else det.innerHTML = `<div class="cons-nota">Haga clic en un aspirante para ver su dictamen, línea de tiempo y certificados. La lista se mantiene arriba.</div>`;
}

async function consPintarDetalle(id) {
  const det = document.getElementById("cons-detalle");
  if (!det) return;
  const fila = cons.banco.find((b) => String(b["Id inscripción"]) === String(id));
  if (!fila) return;
  const pos = (cons.posiciones || []).find((p) => String(p.fila["Id inscripción"]) === String(id)) || null;
  det.innerHTML = `<div class="cons-nota">Cargando resumen…</div>`;
  let data;
  try { data = await consObtenerSnapshot(id, fila["Código Contratación"]); }
  catch (err) { det.innerHTML = `<span style="color:#b91c1c;">No se pudo leer el resumen: ${consEsc(err.message)}</span>`; return; }
  if (String(cons.seleccionado) !== String(id)) return;
  let origenSesion = false;
  if (!data || !data.found || !data.snapshot) {
    const desdeSesion = consSnapshotDesdeSesion(id, pos);
    if (desdeSesion) {
      data = { ok: true, found: true, record: (data && data.record) || {}, snapshot: desdeSesion };
      origenSesion = true;
    }
  }
  if (!data || !data.found || !data.snapshot) {
    const ev = consEvaluacionesVigentes().get(String(id));
    if (data && data.record && !data.snapshot) {
      det.innerHTML = `<h3 style="margin:0 0 6px;">${consEsc(fila["Nombre asp"] || "")}</h3>`
        + `<div class="cons-nota">Existe un snapshot guardado (versión ${consEsc(String(data.record.version_revision || ""))}, ${consEsc(String(data.record.timestamp_evaluacion || ""))}), pero no se puede leer completo: se guardó cortado porque excedió el límite de la celda. Hay que volver a guardar la evaluación desde la suite para regenerarlo.</div>`
        + (ev ? consHtmlEvaluacionBasica(fila, ev) : "") + consHtmlCargarExcel(id);
      return;
    }
    det.innerHTML = ev ? consHtmlEvaluacionBasica(fila, ev)
      : `<h3 style="margin:0 0 6px;">${consEsc(fila["Nombre asp"] || "")}</h3><div class="cons-nota">No hay una evaluación guardada en la app para esta inscripción (${consEsc(id)}). El estado del banco es "${consEsc(fila["Estado en el banco"] || "")}".</div>`;
    det.insertAdjacentHTML("beforeend", consHtmlCargarExcel(id));
    return;
  }
  det.innerHTML = consHtmlFicha(fila, data, pos)
    + `<h4 style="margin:12px 0 4px;">Línea de tiempo</h4><div id="cons-gantt"></div>`
    + `<h4 style="margin:12px 0 4px;">Certificados y soportes</h4>` + consHtmlSoportes(data.snapshot)
    + `<div class="cons-nota">Registro oficial guardado en la app. Esta vista explica el resultado; no lo modifica.</div>`;
  if (origenSesion) det.insertAdjacentHTML("beforeend", `<div class="cons-nota">Datos tomados del Excel cargado en esta sesión: el snapshot no está completo en la hoja.</div>`);
  det.insertAdjacentHTML("beforeend", consHtmlConstatar(id));
  consDibujarGantt(data.snapshot, fila);
}

function consHtmlFicha(fila, data, pos) {
  const s = data.snapshot, rec = data.record || {};
  const m = s.meses || {}, r = s.reglas || {};
  const hab = s.habilitante;
  const tec = consNum(m.tecnico_neto), sena = consNum(m.sena_neto);
  const doc = consNum(r.doc_incluye_sena ? m.docente_computado_neto : m.docente_externo_neto);
  const op1 = tec >= consNum(r.req_tec_1) && doc >= consNum(r.req_doc_1);
  const op2 = tec >= consNum(r.req_tec_2) && doc >= consNum(r.req_doc_2);
  const necRow = cons.necesidades.find((n) => n["CÓDIGO"] === fila["Código Contratación"]) || {};
  const totalEval = (cons.posiciones || []).filter((p) => p.evaluado).length;
  const v = String(s.status || "").toUpperCase();
  const tile = (titulo, valor, sub) => `<div style="flex:1; min-width:180px; background:#f8fafc; border-radius:10px; padding:10px 12px;">
      <div style="font-size:0.75rem; color:#6b7280;">${consEsc(titulo)}</div>${sub ? `<div style="font-size:0.72rem; color:#6b7280;">${consEsc(sub)}</div>` : ""}
      <div style="font-size:1.2rem; font-weight:700;">${valor}</div></div>`;
  return `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
      <h3 style="margin:0;">${consEsc(fila["Nombre asp"] || "")} <span class="cons-badge ${v === "CUMPLE" ? "b-ok" : "b-mal"}">${consEsc(s.status || "")}</span></h3>
      <button type="button" class="btn btn-xs" id="cons-volver">Cerrar detalle</button>
    </div>
    <div class="cons-nota">Posición ${pos && pos.pos ? "#" + pos.pos + " de " + totalEval : "—"} en NEC ${consEsc(fila["Código Contratación"])} · ID ${consEsc(fila["Id inscripción"])} · Versión v${consEsc(String(rec.version_revision || s.version_revision || ""))} · Evaluador: ${consEsc(rec.evaluador || "")} · Fecha: ${consEsc(rec.timestamp_evaluacion || "")}</div>
    <div style="display:flex; gap:10px; flex-wrap:wrap; margin:10px 0;">
      ${tile("Exp. Técnica", tec.toFixed(2) + " m", "Oficio + licenciado")}
      ${tile("Instructor SENA", sena.toFixed(2) + " m")}
      ${tile("Exp. Docente", doc.toFixed(2) + " m", r.doc_incluye_sena ? "docencia + SENA" : "docencia externa al SENA")}
      ${tile("Título habilitante", consEsc(hab ? hab.titulo : "Sin título habilitante"), hab ? `${hab.institucion || "Sin institución"} · Certificado: ${String(hab.fecha_grado || "").slice(0, 10)}` : "")}
    </div>
    <div style="background:#f8fafc; border-radius:10px; padding:10px 12px;"><strong>Resumen ejecutivo / dictamen</strong><div style="margin-top:4px;">${consEsc(s.motivo || "")}</div></div>
    <div class="cons-nota" style="margin-top:8px;"><strong>Reglas y parámetros:</strong> Grado habilitante: ${consEsc(String((hab && hab.fecha_grado) || s.fecha_grado || "").slice(0, 10))} · Opción 1: ${consNum(r.req_tec_1)} m téc / ${consNum(r.req_doc_1)} m doc (${op1 ? "cumple" : "no cumple"}) · Opción 2: ${consNum(r.req_tec_2)} m téc / ${consNum(r.req_doc_2)} m doc (${op2 ? "cumple" : "no cumple"}) · Docencia incluye SENA: ${r.doc_incluye_sena ? "Sí" : "No"} · NBC: ${consEsc(s.nbc_status || "")}</div>
    <div class="cons-nota"><strong>Perfil / contexto:</strong> ${consEsc(necRow.PERFIL || "Perfil no disponible en la hoja de necesidades.")}</div>
    <h4 style="margin:12px 0 4px;">Línea de tiempo</h4>`;
}

function consHtmlGantt(s) {
  const hoy = new Date().toISOString().slice(0, 10);
  const hab = s.habilitante;
  const fechaGrado = (hab && hab.fecha_grado) || s.fecha_grado || "";
  const items = [];
  if (fechaGrado) items.push({ tipo: "grado", etq: hab ? hab.titulo : "Título habilitante", inst: hab ? (hab.institucion || "") : "", ini: fechaGrado, fin: fechaGrado });
  (s.experiencias || []).forEach((x) => {
    if (x.fecha_inicio) items.push({ tipo: x.isPertinent ? (x.categoria || "docencia") : "excluida", etq: x.titulo || x.categoria || "", inst: x.institucion || "", ini: x.fecha_inicio, fin: x.fecha_fin || hoy, meses: x.mesesValidos });
  });
  const tiempos = items.flatMap((i) => [i.ini, i.fin].map((f) => Date.parse(f))).filter(Number.isFinite);
  if (!tiempos.length) return `<div class="cons-nota">Sin fechas para la línea de tiempo.</div>`;
  const y0 = new Date(Math.min(...tiempos)).getUTCFullYear();
  const y1 = new Date(Math.max(...tiempos)).getUTCFullYear() + 1;
  const t0 = Date.UTC(y0, 0, 1), span = Date.UTC(y1, 0, 1) - t0;
  const pct = (f) => (Date.parse(f) - t0) / span * 100;
  const paso = Math.max(1, Math.ceil((y1 - y0) / 10));
  const ejes = [];
  for (let y = y0; y <= y1; y += paso) ejes.push(`<span style="position:absolute; left:${pct(`${y}-01-01`).toFixed(2)}%; transform:translateX(-50%); font-size:0.7rem; color:#6b7280;">${y}</span>`);
  const color = { grado: "#7c3aed", tecnica: "#4f46e5", instructor_sena: "#65a30d", docencia: "#059669", excluida: "#9ca3af" };
  const linea = fechaGrado ? `<div style="position:absolute; left:${pct(fechaGrado).toFixed(2)}%; top:0; bottom:0; border-left:2px dashed #dc2626;"></div>` : "";
  const filas = items.map((i) => {
    let barra;
    if (i.tipo === "grado") {
      const x = pct(i.ini).toFixed(2);
      barra = `<div title="${consEsc(i.etq)}" style="position:absolute; left:${x}%; top:4px; width:11px; height:11px; background:${color.grado}; transform:translateX(-50%) rotate(45deg);"></div>
        <span style="position:absolute; left:calc(${x}% + 12px); top:0; font-size:0.72rem; color:${color.grado}; white-space:nowrap;">${consEsc(String(i.ini).slice(0, 10))}</span>`;
    } else {
      const a = pct(i.ini), b = pct(i.fin), w = Math.max(b - a, 0.5);
      barra = `<div title="${consEsc(i.etq)} · ${consNum(i.meses).toFixed(2)} m" style="position:absolute; left:${a.toFixed(2)}%; width:${w.toFixed(2)}%; top:3px; height:14px; background:${color[i.tipo] || "#6b7280"}; border-radius:3px;"></div>`;
    }
    return `<div style="display:flex; align-items:center; gap:10px; border-top:1px solid #f1f5f9; padding:6px 0;">
      <div style="width:260px; min-width:0; font-size:0.78rem;">
        <div style="font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${consEsc(i.etq)}">${consEsc(i.etq)}</div>
        <div style="font-size:0.7rem; color:#6b7280; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${consEsc(i.inst)}</div></div>
      <div style="position:relative; flex:1; height:20px;">${linea}${barra}</div></div>`;
  }).join("");
  return `<div style="margin-top:6px;">
    <div style="display:flex; gap:10px;"><div style="width:260px;"></div><div style="position:relative; flex:1; height:16px;">${ejes.join("")}</div></div>
    ${filas}
    <div class="cons-nota">Morado: título · Azul: técnica · Verde claro: SENA · Verde: docencia · Gris: excluida · Línea roja: grado habilitante.</div></div>`;
}

function consHtmlEvaluacionBasica(fila, ev) {
  return `
    <h3 style="margin:0 0 4px;">${consEsc(fila["Nombre asp"] || "")} <span class="cons-badge ${String(ev.veredicto_final).toUpperCase() === "CUMPLE" ? "b-ok" : "b-mal"}">${consEsc(ev.veredicto_final || "")}</span></h3>
    <div class="cons-nota">ID ${consEsc(fila["Id inscripción"])} · NEC ${consEsc(fila["Código Contratación"])} · evaluación guardada ${consEsc(ev.timestamp_evaluacion || "")}</div>
    <div class="cons-nota">No se encontró el resumen completo (snapshot) de esta evaluación. Se muestran los datos guardados en Evaluaciones.</div>
    <table class="cons-tabla"><tbody>
      <tr><td>Causal (no cumple)</td><td>${consEsc(ev.causal_no_cumple || "")}</td></tr>
      <tr><td>Título habilitante</td><td>${consEsc(ev.titulos_academicos || "")}</td></tr>
      <tr><td>Fecha de grado usada</td><td>${consEsc(ev.fecha_grado_usada || "")}</td></tr>
      <tr><td>Técnica validada</td><td>${consNum(ev.meses_tecnicos_validados).toFixed(2)} m</td></tr>
      <tr><td>Docencia validada</td><td>${consNum(ev.meses_docentes_validados).toFixed(2)} m</td></tr>
      <tr><td>Fase 2</td><td>${consEsc(ev.veredicto_fase2 || "")}</td></tr>
      <tr><td>Estado en banco / verificación</td><td>${consEsc(fila["Estado en el banco"] || "")} · ${consEsc(consCoincidencia(fila["Estado en el banco"], ev.veredicto_final).txt)}</td></tr>
    </tbody></table>`;
}

function consHtmlSoportes(s) {
  const filas = (s.experiencias || []).map((x) => {
    const aj = x.ajuste_soporte;
    const origen = aj ? (aj.criterio === "no_pertinente" ? "Ajuste: no habilitante" : "Ajuste: habilitante") : "Excel (sin ajuste)";
    return `<tr><td>${consEsc(x.titulo || "")}</td><td>${consEsc(origen)}</td><td>${consEsc(aj ? (aj.referencia_fuente || aj.nombre_archivo || "sin referencia") : "—")}</td><td>${consEsc(aj ? (aj.justificacion || "") : "")}</td></tr>`;
  }).join("");
  return `<div class="cons-tabla-wrap"><table class="cons-tabla"><thead><tr><th>Experiencia</th><th>Origen</th><th>Referencia</th><th>Justificación</th></tr></thead>
    <tbody>${filas || `<tr><td colspan="4">Sin experiencias registradas.</td></tr>`}</tbody></table></div>`;
}

// ---------- CSV de la vista actual ----------

function consDescargarCsv() {
  const filas = cons.ultimaTabla;
  if (!filas.length) return;
  const cab = Object.keys(filas[0]);
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [cab.map(esc).join(","), ...filas.map((f) => cab.map((c) => esc(f[c])).join(","))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
  a.download = `consolidado_${cons.vista}.csv`;
  a.click();
}

// ---------- Eventos ----------

// Snapshot desde la sesión, con el mismo orden que Cierre: primero el candidato evaluado en memoria.
function consSnapshotDesdeSesion(id, pos) {
  if (typeof state === "undefined" || !state || !Array.isArray(state.candidates) || typeof buildCandidateCierreSnapshot !== "function") return null;
  const memCand = state.candidates.find((c) => String(c.id_postulacion || "").trim() === String(id) && c.eval);
  if (!memCand) return null;
  const ev = consEvaluacionesVigentes().get(String(id)) || {};
  const idx = pos && pos.pos ? pos.pos - 1 : 0;
  return buildCandidateCierreSnapshot(memCand, idx, ev.version_revision || 1, ev.timestamp_evaluacion || "", ev.evaluador || "");
}

// Gantt de Cierre (gantt.js) dentro de la ficha; si no está disponible, el gantt simple del consolidado.
function consDibujarGantt(snap, fila) {
  const cont = document.getElementById("cons-gantt");
  if (!cont) return;
  if (typeof renderGanttSVG !== "function" || typeof buildReconstructedCandidateFromSnapshot !== "function") {
    cont.innerHTML = consHtmlGantt(snap);
    return;
  }
  const id = String(fila["Id inscripción"]);
  const rec = { key: id, id_inscripcion: id, nombre_aspirante: fila["Nombre asp"] || "", codigo_nec: fila["Código Contratación"] || "", veredicto_final: snap.status || "", meritPos: 0, raw: {} };
  renderGanttSVG(buildReconstructedCandidateFromSnapshot(snap, rec), {
    containerId: "cons-gantt",
    interactiveOverlaps: false,
    allowCross: Boolean(snap.reglas && snap.reglas.permitir_cruce_tec_doc)
  });
}

// Carga solo la base oficial (Banco de instructores y Necesidades), sin renderizar el consolidado.
async function consAsegurarBanco() {
  if (cons.banco.length) return;
  const b = await fetch(`${CONS_WEBAPP_URL}?action=get_banco_necesidades`).then((r) => r.json());
  if (!b || !b.ok) throw new Error((b && b.error) || "No se pudo leer la base oficial.");
  cons.banco = b.banco_instructores || [];
  cons.necesidades = (b.necesidades || []).filter((n) => String(n["CÓDIGO"] || "").startsWith("NEC-"));
}

// Badge Coincide/Discrepa con el estado oficial de la persona en el banco.
function consBadgeBancoHtml(id, veredicto) {
  const fila = cons.banco.find((b) => String(b["Id inscripción"]) === String(id));
  if (!fila) return ` <span class="cons-badge b-neutro">No está en la base oficial</span>`;
  const estado = fila["Estado en el banco"] || "";
  const c = consCoincidencia(estado, veredicto);
  const fecha = fila["Fecha Estado"] ? ` · ${consEsc(String(fila["Fecha Estado"]).slice(0, 10))}` : "";
  const nec = fila["Código Contratación"] ? ` · NEC ${consEsc(fila["Código Contratación"])}` : "";
  return ` <span class="cons-badge ${c.clase}">${consEsc(c.txt)}</span> <span class="cons-nota">Base oficial: ${consEsc(estado)}${fecha}${nec}</span>`;
}

// Badge compacto para tablas: Coincide / Discrepa con APE.
function consBadgeAPEHtml(id, veredicto) {
  const fila = cons.banco.find((b) => String(b["Id inscripción"]) === String(id));
  if (!fila) return `<span class="cons-badge b-neutro">Sin registro APE</span>`;
  const c = consCoincidencia(fila["Estado en el banco"] || "", veredicto);
  if (c.txt === "Coincide") return `<span class="cons-badge b-ok">Coincide con APE</span>`;
  if (c.txt === "Discrepa") return `<span class="cons-badge b-mal">Discrepa con APE</span>`;
  return `<span class="cons-badge ${c.clase}">${consEsc(c.txt)}</span>`;
}

// Selector para cargar la hoja de vida de una persona sin snapshot; el resultado queda en esta sesión.
function consHtmlCargarExcel(id) {
  return `<div style="margin-top:12px; padding:10px 12px; background:#f8fafc; border-radius:10px;">
    <div class="cons-nota" style="margin:0 0 6px;">Sin snapshot completo en la hoja. Para ver el gantt y los certificados, carga la hoja de vida (Excel) de esta persona. Los datos quedan en esta sesión.</div>
    <input type="file" id="cons-excel-input" accept=".xlsx,.xls" data-cons-id="${consEsc(id)}" />
  </div>`;
}

// Carga el Excel con el mismo cargador de Valorar HV y redibuja la ficha con los datos de la sesión.
async function consCambioExcel(e) {
  const input = e.target;
  if (!input || input.id !== "cons-excel-input") return;
  const id = input.dataset.consId;
  const avisar = (msg, tipo) => { if (typeof audEstado === "function") audEstado(msg, tipo); };
  if (typeof handleFilesBatch !== "function" || typeof state === "undefined") {
    avisar("La carga de Excel solo está disponible dentro de la suite.", "error");
    return;
  }
  if (!input.files || !input.files.length) return;
  avisar("Leyendo hoja de vida…");
  try {
    await handleFilesBatch(input.files);
  } catch (err) {
    avisar(`No se pudo leer el Excel: ${err.message}`, "error");
    return;
  }
  input.value = "";
  const cand = state.candidates.find((c) => String(c.id_postulacion || "").trim() === String(id));
  if (!cand) {
    avisar(`El Excel cargado no corresponde a la inscripción ${id}. Revisa que el archivo sea el de esta persona.`, "error");
    return;
  }
  const fila = cons.banco.find((b) => String(b["Id inscripción"]) === String(id));
  const necEsperado = fila ? String(fila["Código Contratación"] || "").trim() : "";
  if (necEsperado && String(cand.necesidad || "").trim() !== necEsperado) {
    avisar(`Ojo: el Excel corresponde a ${cand.necesidad || "otra necesidad"}, no a ${necEsperado}. El resultado puede no ser el de este NEC.`, "error");
  } else {
    avisar("Hoja de vida cargada en esta sesión.", "ok");
  }
  consPintarDetalle(id);
}

function consHtmlConstatar(id) {
  return `<div style="margin-top:12px;"><button type="button" class="btn btn-xs btn-primary" data-cons-constatar="${consEsc(id)}">Constatar experiencias</button></div><div id="cons-constatar"></div>`;
}

let consLigado = false;
// Se llama al abrir la vista Auditoría en la suite y, en consolidado.html, al cargar la página.
function initConsolidadoModule() {
  if (!consLigado) {
    consLigado = true;
    document.querySelectorAll("#cons-root [data-vista]").forEach((btn) => {
      btn.addEventListener("click", () => {
        cons.vista = btn.dataset.vista;
        document.querySelectorAll("#cons-root [data-vista]").forEach((b) => b.classList.toggle("activa", b === btn));
        consRender();
      });
    });
    document.getElementById("cons-main").addEventListener("click", consFilaClic);
    document.getElementById("cons-main").addEventListener("change", consCambioExcel);
    document.getElementById("cons-filtro").addEventListener("input", () => { if (cons.vista !== "profesion") consRender(); });
    document.getElementById("cons-csv").addEventListener("click", consDescargarCsv);
    document.getElementById("cons-recargar").addEventListener("click", () => {
      consCargar();
      if (typeof audCargarAuditoria === "function") audCargarAuditoria();
    });
  }
  if (!cons.banco.length) consCargar();
  if (typeof audCargarAuditoria === "function") audCargarAuditoria();
}

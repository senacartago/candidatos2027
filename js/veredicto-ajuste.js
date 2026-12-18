// Cambio de veredicto por fuerza mayor o hallazgo (p. ej., informe de supervisión).
// Cada cambio es una fila nueva en la hoja Veredictos_Ajuste (solo añadir). El último cambio de cada postulación es el vigente.
// Todas las pantallas leen el veredicto efectivo desde aquí: Cierre (podium y listados) y Soportes.

let vaMapa = new Map();      // "id_inscripcion|codigo_nec" -> ajuste más reciente
let vaCargado = false;
let vaIntentado = false;
let vaCargando = false;

async function cargarVeredictosAjuste_() {
  vaCargando = true;
  try {
    const r = await fetch(`${AUTH_WEBAPP_URL}?action=get_veredictos_ajuste`).then((x) => x.json());
    if (!r || r.ok !== true || !Array.isArray(r.ajustes)) return false;
    const nuevo = new Map();
    r.ajustes.forEach((a) => nuevo.set(`${String(a.id_inscripcion || "").trim()}|${String(a.codigo_nec || "").trim()}`, a));
    vaMapa = nuevo;
    vaCargado = true;
    return true;
  } catch (_) {
    return false;
  } finally {
    vaIntentado = true;
    vaCargando = false;
  }
}

function vaAjusteDe(idInsc, nec) {
  return vaMapa.get(`${String(idInsc || "").trim()}|${String(nec || "").trim()}`) || null;
}

// Sustituye el veredicto del motor por el efectivo y conserva el original en veredicto_motor.
function vaAplicarARecord(rec) {
  const a = vaAjusteDe(rec.id_inscripcion, rec.codigo_nec);
  if (!a) return rec;
  rec.veredicto_motor = rec.veredicto_final;
  rec.veredicto_final = String(a.veredicto_nuevo || "").trim().toUpperCase();
  rec.ajuste_veredicto = a;
  return rec;
}

// Bloque bajo la tabla de veredicto en Soportes: interruptor CUMPLE / NO CUMPLE + justificación.
function bloqueVeredictoSoportesHtml_(snap, orig) {
  if (isReadOnlyRole()) return "";
  const a = vaAjusteDe(snap.id_inscripcion, snap.codigo_nec);
  const motor = String(orig.status || "").toUpperCase();
  const efectivo = a ? String(a.veredicto_nuevo || "").toUpperCase() : motor;
  const detalle = a
    ? `ajustado por ${escapeHtml(a.nombre_evaluador || a.usuario || "")} el ${escapeHtml(String(a.timestamp_ajuste || ""))}`
    : `según el motor de evaluación`;
  return `
    <div style="margin-top:10px; border-top:1px solid #e2e8f0; padding-top:10px;">
      <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
        <strong style="font-size:0.8rem;">Cambiar estado</strong>
        <label style="display:flex; gap:6px; align-items:center; font-size:0.78rem;">
          <span>NO CUMPLE</span>
          <input type="checkbox" id="vaSwitch" ${efectivo === "CUMPLE" ? "checked" : ""} style="transform:scale(1.3);">
          <span>CUMPLE</span>
        </label>
        <span style="font-size:0.74rem; color:var(--text-muted);">Efectivo: <strong>${escapeHtml(efectivo)}</strong> · ${detalle}</span>
      </div>
      <label style="font-size:0.76rem; display:block; margin-top:6px;">Justificación (obligatoria para cambiar el estado)
        <textarea id="vaJust" rows="2" style="width:100%;" placeholder="Ej.: fuerza mayor: el perfil no exige docencia / hallazgo en el informe de supervisión del contrato nº …"></textarea>
      </label>
      <div style="display:flex; gap:6px; align-items:center; margin-top:6px;">
        <button type="button" class="btn btn-xs btn-primary" id="btnVaAplicar">Aplicar cambio</button>
        <span id="vaEstado" style="font-size:0.76rem; color:var(--text-muted);"></span>
      </div>
    </div>`;
}

async function aplicarVeredictoAjusteSoportes_() {
  const snap = soportesState.snap, orig = soportesState.snapOriginal;
  const est = $("vaEstado");
  const msg = (t, color) => { if (est) { est.textContent = t; est.style.color = color || "var(--text-muted)"; } };
  const just = ($("vaJust") ? $("vaJust").value : "").trim();
  if (!just) return msg("La justificación es obligatoria.", "#b91c1c");
  const nuevo = $("vaSwitch") && $("vaSwitch").checked ? "CUMPLE" : "NO CUMPLE";
  const a = vaAjusteDe(snap.id_inscripcion, snap.codigo_nec);
  const actual = a ? String(a.veredicto_nuevo || "").toUpperCase() : String(orig.status || "").toUpperCase();
  if (nuevo === actual) return msg(`El veredicto ya es ${nuevo}.`);
  const body = {
    accion: "registrar_veredicto_ajuste",
    usuario: state.currentUser.usuario,
    nombre_evaluador: state.currentUser.nombre_completo || state.currentUser.usuario,
    codigo_nec: snap.codigo_nec,
    id_inscripcion: snap.id_inscripcion,
    nombre_aspirante: snap.aspirante,
    veredicto_original: String(orig.status || "").toUpperCase(),
    veredicto_nuevo: nuevo,
    justificacion: just
  };
  msg("Guardando…");
  try {
    const res = await fetch(AUTH_WEBAPP_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) });
    const data = JSON.parse(await res.text());
    if (!data || !data.ok) throw new Error(data?.error || "No se guardó el cambio.");
    await cargarVeredictosAjuste_();
    renderSoportes();
    msg(`Estado cambiado a ${nuevo}. El podium se actualizó.`, "#15803d");
  } catch (err) {
    msg(`No se guardó: ${err.message}`, "#b91c1c");
  }
}

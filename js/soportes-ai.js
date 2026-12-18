// Análisis de soportes con OpenAI. Se activa solo al hacer clic en "Analizar con OpenAI".
// Envía las imágenes de las páginas del PDF abierto (autorizado por la institución) al Worker de Cloudflare, que agrega la clave.
const OPENAI_MAX_PAGINAS = 4;
const OPENAI_ESCALA = 1.6;

const PROMPT_SOPORTE_ = [
  "Eres un verificador de soportes de hojas de vida para el SENA.",
  "Lee las páginas del documento y responde SOLO con un objeto JSON con estas claves:",
  "tipo: uno de \"titulo\", \"formacion\", \"experiencia_tecnica\", \"experiencia_laboral\", \"experiencia_docente\", \"otro\".",
  "titulo_o_cargo: título obtenido, o cargo desempeñado (texto).",
  "institucion: entidad que expide el documento (texto).",
  "fecha_grado: fecha de grado en formato AAAA-MM-DD, o null si no aplica.",
  "fecha_inicio y fecha_fin: periodo en formato AAAA-MM-DD, o null si no aplica.",
  "objeto: texto literal que describe la labor o las funciones, o \"\" si no hay.",
  "funcion_general: cargo o proceso general (texto), o \"\".",
  "funciones_particulares: lista de acciones concretas, o [].",
  "legibilidad: \"Legible\", \"Poco legible\" o \"Ilegible\".",
  "justificacion_borrador: una frase que describa el documento y en qué página está, para que el evaluador la revise.",
  "Si un dato no aparece, usa null o \"\". No inventes datos."
].join("\n");

// Renderiza las primeras páginas del PDF como JPEG en base64 (data URL).
async function paginasComoImagenesSoportes_(doc) {
  const total = Math.min(doc.numPages, OPENAI_MAX_PAGINAS);
  const imgs = [];
  for (let p = 1; p <= total; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: OPENAI_ESCALA });
    const canvas = document.createElement("canvas");
    canvas.width = vp.width; canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
    imgs.push(canvas.toDataURL("image/jpeg", 0.85));
  }
  return imgs;
}

// Llama a OpenAI con las imágenes y devuelve el objeto JSON de la respuesta.
async function llamarOpenAISoportes_(imagenes) {
  const contenido = [{ type: "text", text: "Analice el documento y responda solo con el JSON indicado." }]
    .concat(imagenes.map((url) => ({ type: "image_url", image_url: { url, detail: "high" } })));
  // El Worker agrega la clave de OpenAI y fija el modelo.
  const res = await fetch(`${getDeepSeekWorkerUrl()}/openai`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-banin-client": "suite-banin-v64" },
    body: JSON.stringify({
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: PROMPT_SOPORTE_ }, { role: "user", content: contenido }]
    })
  });
  if (!res.ok) throw new Error(`El Worker/OpenAI respondió ${res.status}. Revise el Worker y su clave.`);
  const data = await res.json();
  const texto = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  return JSON.parse(texto || "{}");
}

// Analiza el PDF abierto y llena los campos del formulario con lo que devuelva el modelo.
async function analizarConOpenAISoportes_() {
  const item = soportesState.files[soportesState.activeIdx];
  const estado = $("sopAiEstado");
  if (!item || !soportesState.pdfDoc) { if (estado) estado.textContent = "Abra un PDF para analizarlo."; return; }
  const boton = $("btnSopOpenai");
  if (boton) boton.disabled = true;
  try {
    if (estado) estado.textContent = "Preparando páginas…";
    const imgs = await paginasComoImagenesSoportes_(soportesState.pdfDoc);
    if (estado) estado.textContent = "Analizando con OpenAI…";
    const r = await llamarOpenAISoportes_(imgs);
    item.ai = r;
    const set = (id, v) => { const el = $(id); if (el && v !== undefined && v !== null) el.value = String(v); };
    set("sopFormTitulo", r.titulo_o_cargo);
    set("sopFormInst", r.institucion);
    set("sopFormGrado", r.fecha_grado);
    set("sopFechaIni", r.fecha_inicio);
    set("sopFechaFin", r.fecha_fin);
    const meses = mesesFechasSoportes_(r.fecha_inicio, r.fecha_fin);
    if (meses !== null && $("sopMeses")) $("sopMeses").value = meses.toFixed(2);
    let alertaFx = "";
    if (r.tipo !== "titulo" && r.tipo !== "formacion") {
      const fx = sopEvaluarFuncionesExplicitas_(r.funcion_general, Array.isArray(r.funciones_particulares) ? r.funciones_particulares.join("\n") : r.funciones_particulares);
      alertaFx = fx.cumple
        ? "Funciones explícitas: cumple (función general y particular)."
        : `ATENCIÓN: el PDF no tiene funciones explícitas: ${fx.alertas.join("; ")}.`;
    }
    set("sopJust", [r.justificacion_borrador, alertaFx].filter(Boolean).join(" "));
    if (estado) estado.textContent = `Listo. Legibilidad: ${r.legibilidad || "sin dato"}. ${alertaFx || "Revise los campos antes de aplicar."}`;
  } catch (err) {
    if (estado) estado.textContent = `No se pudo analizar: ${err.message}`;
  } finally {
    if (boton) boton.disabled = false;
  }
}

const $ = (id) => document.getElementById(id);

const AUTH_WEBAPP_URL = "https://script.google.com/macros/s/AKfycbw-VnLMIgkayQVSbqUM23JzfSe5RSLzkadcQihIveRT_IZPBaxqZmC_eug-O7g1bTrilA/exec";
const AUTH_SESSION_KEY = "banin_v58_session";

const state = {
  currentUser: null,
  candidates: [],
  selectedUid: null,
  aiAuditExecuted: false,
  masterPerfil: "",
  masterNecesidad: "",
  masterNBCInfo: { requiredNBCs: [], hasUnclassifiedOption: false, levelRequired: "any" },
  sniesCatalog: new Map()
};

function isReadOnlyRole() {
  return Boolean(state.currentUser && state.currentUser.rol === "invitado");
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizeText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function parseKeyValueBlock(text) {
  const obj = {};
  if (!text) return obj;
  String(text).split(/\r?\n/).forEach((line) => {
    const idx = line.indexOf(":");
    if (idx > -1) obj[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  });
  return obj;
}

function parseDateSafe(str, fallbackStr) {
  if (!str && !fallbackStr) return null;
  const raw = str || fallbackStr;
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    return new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
  }
  const clean = String(raw).trim().slice(0, 10);
  const d = new Date(clean + "T00:00:00");
  return isNaN(d.getTime()) ? null : d;
}

function formatDateISO(dateObj) {
  if (!dateObj || isNaN(dateObj.getTime())) return "";
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}`;
}

function calcMonths(start, end) {
  if (!start || !end || end < start) return 0;
  const days = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
  return +(days / 30.0).toFixed(2);
}

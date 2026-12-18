// =========================================================================
// MÓDULO DASHBOARD FUENTES DE VERDAD (VISTA INICIO · 382 × 117 × 83)
// =========================================================================

const BASE_CATALOGO_NEC_DIC11 = [
  { codigo_nec: "NEC-2026-2089", codigo_cta: "2089", proceso_centro: "AEM", programa_formacion: "agroindustria alimentaria", contratos_requeridos: 1, inscritos_corte: 8, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2115", codigo_cta: "2115", proceso_centro: "AEM", programa_formacion: "asesoria comercial", contratos_requeridos: 1, inscritos_corte: 5, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2144", codigo_cta: "2144", proceso_centro: "AEM", programa_formacion: "asistencia administrativa", contratos_requeridos: 5, inscritos_corte: 24, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2175", codigo_cta: "2175", proceso_centro: "AEM", programa_formacion: "comercialización de productos masivos", contratos_requeridos: 2, inscritos_corte: 5, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2201", codigo_cta: "2201", proceso_centro: "AEM", programa_formacion: "comunicacion comercial y marketing", contratos_requeridos: 1, inscritos_corte: 6, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2221", codigo_cta: "2221", proceso_centro: "AEM", programa_formacion: "conservacion de recursos naturales", contratos_requeridos: 1, inscritos_corte: 8, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2268", codigo_cta: "2268", proceso_centro: "AEM", programa_formacion: "contabilizacion de operaciones comerciales y financieras", contratos_requeridos: 2, inscritos_corte: 6, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2297", codigo_cta: "2297", proceso_centro: "AEM", programa_formacion: "ejecucion de programas deportivos", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2311", codigo_cta: "2311", proceso_centro: "AEM", programa_formacion: "asistencia administrativa", contratos_requeridos: 2, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2331", codigo_cta: "2331", proceso_centro: "AEM", programa_formacion: "instalacion y mantenimiento de redes inalambricas", contratos_requeridos: 1, inscritos_corte: 2, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2357", codigo_cta: "2357", proceso_centro: "AEM", programa_formacion: "integracion de contenidos digitales", contratos_requeridos: 5, inscritos_corte: 6, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2368", codigo_cta: "2368", proceso_centro: "AEM", programa_formacion: "asistencia administrativa", contratos_requeridos: 1, inscritos_corte: 10, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2370", codigo_cta: "2370", proceso_centro: "AEM", programa_formacion: "operacion en torno y fresadora", contratos_requeridos: 1, inscritos_corte: 1, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2393", codigo_cta: "2393", proceso_centro: "AEM", programa_formacion: "operacion turistica local", contratos_requeridos: 3, inscritos_corte: 6, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2402", codigo_cta: "2402", proceso_centro: "AEM", programa_formacion: "operacion turistica local", contratos_requeridos: 1, inscritos_corte: 4, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2419", codigo_cta: "2419", proceso_centro: "AEM", programa_formacion: "operaciones de comercio exterior", contratos_requeridos: 1, inscritos_corte: 4, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2448", codigo_cta: "2448", proceso_centro: "AEM", programa_formacion: "programacion de software", contratos_requeridos: 6, inscritos_corte: 9, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2468", codigo_cta: "2468", proceso_centro: "AEM", programa_formacion: "servicios de barismo", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2510", codigo_cta: "2510", proceso_centro: "AEM", programa_formacion: "sistemas agropecuarios ecologicos", contratos_requeridos: 1, inscritos_corte: 5, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2531", codigo_cta: "2531", proceso_centro: "AEM", programa_formacion: "sistemas teleinformáticos", contratos_requeridos: 2, inscritos_corte: 8, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2541", codigo_cta: "2541", proceso_centro: "AEM", programa_formacion: "talento humano", contratos_requeridos: 1, inscritos_corte: 9, evaluados_count: 9, cumplen_count: 6, no_cumplen_count: 3 },

  { codigo_nec: "NEC-2026-3648", codigo_cta: "3648", proceso_centro: "CCIO", programa_formacion: "coordinacion en sistemas integrados de gestion", contratos_requeridos: 2, inscritos_corte: 2, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-3655", codigo_cta: "3655", proceso_centro: "CCIO", programa_formacion: "gestion contable y de informacion financiera", contratos_requeridos: 2, inscritos_corte: 5, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-3732", codigo_cta: "3732", proceso_centro: "CCIO", programa_formacion: "asistencia administrativa", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-3745", codigo_cta: "3745", proceso_centro: "CCIO", programa_formacion: "gestión logística", contratos_requeridos: 1, inscritos_corte: 1, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-3765", codigo_cta: "3765", proceso_centro: "CCIO", programa_formacion: "gestion contable y de informacion financiera", contratos_requeridos: 2, inscritos_corte: 2, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-3788", codigo_cta: "3788", proceso_centro: "CCIO", programa_formacion: "gestion contable y de informacion financiera", contratos_requeridos: 1, inscritos_corte: 2, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-3803", codigo_cta: "3803", proceso_centro: "CCIO", programa_formacion: "coordinacion en sistemas integrados de gestion", contratos_requeridos: 1, inscritos_corte: 5, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-3822", codigo_cta: "3822", proceso_centro: "CCIO", programa_formacion: "gestion contable y de informacion financiera", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-3843", codigo_cta: "3843", proceso_centro: "CCIO", programa_formacion: "gestion de tesoreria y recursos financieros", contratos_requeridos: 1, inscritos_corte: 1, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-3874", codigo_cta: "3874", proceso_centro: "CCIO", programa_formacion: "gestion contable y de informacion financiera", contratos_requeridos: 1, inscritos_corte: 1, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },

  { codigo_nec: "NEC-2026-5186", codigo_cta: "5186", proceso_centro: "COMPL PRESENC", programa_formacion: "cocina colombiana", contratos_requeridos: 1, inscritos_corte: 4, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-5214", codigo_cta: "5214", proceso_centro: "COMPL PRESENC", programa_formacion: "confección de ropa exterior", contratos_requeridos: 1, inscritos_corte: 2, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-5294", codigo_cta: "5294", proceso_centro: "COMPL PRESENC", programa_formacion: "diagnostico para el fortalecimiento y competitividad empresarial", contratos_requeridos: 1, inscritos_corte: 1, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-5312", codigo_cta: "5312", proceso_centro: "COMPL PRESENC", programa_formacion: "elaboracion artesanal de productos de panificacion", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-5346", codigo_cta: "5346", proceso_centro: "COMPL PRESENC", programa_formacion: "elaboracion de objetos artesanales con semillas y maderables", contratos_requeridos: 1, inscritos_corte: 2, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-5376", codigo_cta: "5376", proceso_centro: "COMPL PRESENC", programa_formacion: "elaboracion de productos artesanales con recursos naturales", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-5465", codigo_cta: "5465", proceso_centro: "COMPL PRESENC", programa_formacion: "fortalecimiento en mercadeo y ventas", contratos_requeridos: 1, inscritos_corte: 4, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-5522", codigo_cta: "5522", proceso_centro: "COMPL PRESENC", programa_formacion: "implementacion de cultivos en la agricultura urbana", contratos_requeridos: 1, inscritos_corte: 4, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-5544", codigo_cta: "5544", proceso_centro: "COMPL PRESENC", programa_formacion: "analisis de las caracteristicas sensoriales de cafe mediante catacion", contratos_requeridos: 2, inscritos_corte: 6, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-5554", codigo_cta: "5554", proceso_centro: "COMPL PRESENC", programa_formacion: "ofimatica y manejo del internet", contratos_requeridos: 1, inscritos_corte: 7, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },

  { codigo_nec: "NEC-2026-5079", codigo_cta: "5079", proceso_centro: "COMPL PRESENC VICTIMAS", programa_formacion: "buenas practicas agricolas", contratos_requeridos: 1, inscritos_corte: 10, evaluados_count: 10, cumplen_count: 6, no_cumplen_count: 4 },
  { codigo_nec: "NEC-2026-5142", codigo_cta: "5142", proceso_centro: "COMPL PRESENC VICTIMAS", programa_formacion: "elaboracion de conservas de frutas y hortalizas", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },

  { codigo_nec: "NEC-2026-4250", codigo_cta: "4250", proceso_centro: "COMPL VIRTUAL", programa_formacion: "apropiacion de conceptos en ciberseguridad", contratos_requeridos: 1, inscritos_corte: 5, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4355", codigo_cta: "4355", proceso_centro: "COMPL VIRTUAL", programa_formacion: "aceites esenciales: extraccion, usos y aplicaciones", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4427", codigo_cta: "4427", proceso_centro: "COMPL VIRTUAL", programa_formacion: "manejo de herramientas microsoft office 2016: excel", contratos_requeridos: 1, inscritos_corte: 1, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4483", codigo_cta: "4483", proceso_centro: "COMPL VIRTUAL", programa_formacion: "administracion de recursos humanos", contratos_requeridos: 1, inscritos_corte: 13, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4598", codigo_cta: "4598", proceso_centro: "COMPL VIRTUAL", programa_formacion: "plan de mercadeo", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-5241", codigo_cta: "5241", proceso_centro: "COMPL VIRTUAL", programa_formacion: "auditoria interna de calidad - ntc iso 9001", contratos_requeridos: 1, inscritos_corte: 8, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-5395", codigo_cta: "5395", proceso_centro: "COMPL VIRTUAL", programa_formacion: "emprendimiento de unidades productivas", contratos_requeridos: 1, inscritos_corte: 7, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-5481", codigo_cta: "5481", proceso_centro: "COMPL VIRTUAL", programa_formacion: "gestion de entornos virtuales: metodologias y herramientas para la formacion en el sena", contratos_requeridos: 1, inscritos_corte: 22, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },

  { codigo_nec: "NEC-2026-2626", codigo_cta: "2626", proceso_centro: "ET PROD", programa_formacion: "analisis y desarrollo de software", contratos_requeridos: 1, inscritos_corte: 1, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2627", codigo_cta: "2627", proceso_centro: "ET PROD", programa_formacion: "gestión empresarial", contratos_requeridos: 2, inscritos_corte: 8, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2644", codigo_cta: "2644", proceso_centro: "ET PROD", programa_formacion: "gestion contable y financiera", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2655", codigo_cta: "2655", proceso_centro: "ET PROD", programa_formacion: "gestion agroempresarial", contratos_requeridos: 1, inscritos_corte: 1, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },

  { codigo_nec: "NEC-2026-2708", codigo_cta: "2708", proceso_centro: "FAVA", programa_formacion: "analisis y desarrollo de software", contratos_requeridos: 2, inscritos_corte: 2, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2711", codigo_cta: "2711", proceso_centro: "FAVA", programa_formacion: "coordinacion de procesos logisticos", contratos_requeridos: 1, inscritos_corte: 7, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2731", codigo_cta: "2731", proceso_centro: "FAVA", programa_formacion: "gestion agroempresarial", contratos_requeridos: 2, inscritos_corte: 2, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2745", codigo_cta: "2745", proceso_centro: "FAVA", programa_formacion: "operaciones comerciales en retail", contratos_requeridos: 1, inscritos_corte: 2, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2762", codigo_cta: "2762", proceso_centro: "FAVA", programa_formacion: "gestion agroempresarial", contratos_requeridos: 2, inscritos_corte: 5, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2790", codigo_cta: "2790", proceso_centro: "FAVA", programa_formacion: "proyectos agropecuarios", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2807", codigo_cta: "2807", proceso_centro: "FAVA", programa_formacion: "gestion agroempresarial", contratos_requeridos: 1, inscritos_corte: 4, evaluados_count: 4, cumplen_count: 2, no_cumplen_count: 2 },
  { codigo_nec: "NEC-2026-2814", codigo_cta: "2814", proceso_centro: "FAVA", programa_formacion: "proyectos agropecuarios", contratos_requeridos: 2, inscritos_corte: 4, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2834", codigo_cta: "2834", proceso_centro: "FAVA", programa_formacion: "gestion agroempresarial", contratos_requeridos: 1, inscritos_corte: 1, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2842", codigo_cta: "2842", proceso_centro: "FAVA", programa_formacion: "proyectos agropecuarios", contratos_requeridos: 1, inscritos_corte: 8, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2860", codigo_cta: "2860", proceso_centro: "FAVA", programa_formacion: "gestion agroempresarial", contratos_requeridos: 1, inscritos_corte: 4, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2873", codigo_cta: "2873", proceso_centro: "FAVA", programa_formacion: "gestion agroempresarial", contratos_requeridos: 1, inscritos_corte: 4, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-2876", codigo_cta: "2876", proceso_centro: "FAVA", programa_formacion: "analisis y desarrollo de software", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4628", codigo_cta: "4628", proceso_centro: "FAVA", programa_formacion: "gestion agroempresarial", contratos_requeridos: 1, inscritos_corte: 1, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },

  { codigo_nec: "NEC-2026-4086", codigo_cta: "4086", proceso_centro: "TICS", programa_formacion: "produccion de multimedia", contratos_requeridos: 3, inscritos_corte: 4, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4142", codigo_cta: "4142", proceso_centro: "TICS", programa_formacion: "implementacion de infraestructura de tecnologias de la informacion y las comunicaciones", contratos_requeridos: 1, inscritos_corte: 2, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4160", codigo_cta: "4160", proceso_centro: "TICS", programa_formacion: "mantenimiento e instalacion de sistemas solares fotovoltaicos", contratos_requeridos: 2, inscritos_corte: 6, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4169", codigo_cta: "4169", proceso_centro: "TICS", programa_formacion: "analisis y desarrollo de software", contratos_requeridos: 2, inscritos_corte: 2, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4186", codigo_cta: "4186", proceso_centro: "TICS", programa_formacion: "entrenamiento deportivo", contratos_requeridos: 1, inscritos_corte: 8, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4324", codigo_cta: "4324", proceso_centro: "TICS", programa_formacion: "ejecucion de programas deportivos", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4350", codigo_cta: "4350", proceso_centro: "TICS", programa_formacion: "desarrollo de colecciones para la industria de la moda", contratos_requeridos: 1, inscritos_corte: 2, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4376", codigo_cta: "4376", proceso_centro: "TICS", programa_formacion: "mantenimiento y reparacion de edificaciones", contratos_requeridos: 1, inscritos_corte: 7, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4461", codigo_cta: "4461", proceso_centro: "TICS", programa_formacion: "tejido artesanal con agujas", contratos_requeridos: 1, inscritos_corte: 1, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4491", codigo_cta: "4491", proceso_centro: "TICS", programa_formacion: "analisis y desarrollo de software", contratos_requeridos: 1, inscritos_corte: 1, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4582", codigo_cta: "4582", proceso_centro: "TICS", programa_formacion: "analisis y desarrollo de software", contratos_requeridos: 2, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4605", codigo_cta: "4605", proceso_centro: "TICS", programa_formacion: "analisis y desarrollo de software", contratos_requeridos: 1, inscritos_corte: 4, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4654", codigo_cta: "4654", proceso_centro: "TICS", programa_formacion: "analisis y desarrollo de software", contratos_requeridos: 1, inscritos_corte: 3, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 },
  { codigo_nec: "NEC-2026-4665", codigo_cta: "4665", proceso_centro: "TICS", programa_formacion: "analisis y desarrollo de software", contratos_requeridos: 2, inscritos_corte: 2, evaluados_count: 0, cumplen_count: 0, no_cumplen_count: 0 }
];

const fvState = {
  catalogoNec: [...BASE_CATALOGO_NEC_DIC11],
  evaluaciones: [],
  historialAuditoria: [],
  usuarios: [],
  liveSynced: false
};

function computeEstadoCobertura(row) {
  const ins = Number(row.inscritos_corte) || 0;
  const cont = Number(row.contratos_requeridos) || 0;
  const cump = Number(row.cumplen_count) || 0;
  const evals = Number(row.evaluados_count) || 0;
  const pend = Math.max(0, ins - evals);

  if (row.estado_cobertura) return row.estado_cobertura;
  if (ins === 0) return "SIN INSCRITOS";
  if (cont > 0 && cump >= cont) return "CUBIERTO";
  if (cump > 0) return "PARCIAL";
  if (pend === 0 && evals > 0) return "SIN COBERTURA";
  return "EN EVALUACIÓN";
}

function renderFuentesVerdadDashboard() {
  const rows = fvState.catalogoNec;
  let totNec = 0, totCont = 0, totInsc = 0, totEval = 0, totCump = 0, totNoCump = 0;

  const procMap = new Map();
  rows.forEach((r) => {
    const proc = String(r.proceso_centro || "SIN PROCESO").trim().toUpperCase();
    const cont = Number(r.contratos_requeridos) || 0;
    const ins = Number(r.inscritos_corte) || 0;
    const cump = Number(r.cumplen_count) || 0;
    const noCump = Number(r.no_cumplen_count) || 0;
    const evals = Number(r.evaluados_count) || (cump + noCump);
    const pend = Math.max(0, ins - evals);

    totNec += 1;
    totCont += cont;
    totInsc += ins;
    totEval += evals;
    totCump += cump;
    totNoCump += noCump;

    if (!procMap.has(proc)) {
      procMap.set(proc, { proceso: proc, nec: 0, cont: 0, ins: 0, evals: 0, cump: 0, noCump: 0, pend: 0 });
    }
    const st = procMap.get(proc);
    st.nec += 1;
    st.cont += cont;
    st.ins += ins;
    st.evals += evals;
    st.cump += cump;
    st.noCump += noCump;
    st.pend += pend;
  });

  const totPend = Math.max(0, totInsc - totEval);
  const pctAvance = totInsc > 0 ? ((totEval / totInsc) * 100).toFixed(1) : "0.0";

  if ($("fvKpiInscritos")) $("fvKpiInscritos").textContent = totInsc;
  if ($("fvKpiContratos")) $("fvKpiContratos").textContent = totCont;
  if ($("fvKpiNecesidades")) $("fvKpiNecesidades").textContent = totNec;
  if ($("fvKpiEvaluadas")) $("fvKpiEvaluadas").textContent = totEval;
  if ($("fvKpiPendientes")) $("fvKpiPendientes").textContent = totPend;
  if ($("fvKpiCumplen")) $("fvKpiCumplen").textContent = totCump;
  if ($("fvKpiNoCumplen")) $("fvKpiNoCumplen").textContent = totNoCump;
  if ($("fvKpiAvance")) $("fvKpiAvance").textContent = `${pctAvance}%`;
  if ($("fvBadgeNec")) $("fvBadgeNec").textContent = `${totNec} NEC · ${totCont} contratos`;
  if ($("fvBadgeEval")) $("fvBadgeEval").textContent = `${totEval} evaluadas / ${totPend} pendientes`;

  const selProc = $("fvFilterProceso");
  if (selProc) {
    const prevVal = selProc.value;
    const procs = Array.from(procMap.keys());
    selProc.innerHTML = `<option value="">Todos los procesos (${procs.length})</option>` +
      procs.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("");
    selProc.value = prevVal;
  }

  const tbodyProc = $("fvTbodyProcesos");
  if (tbodyProc) {
    const procRowsHtml = Array.from(procMap.values()).map((st) => {
      const av = st.ins > 0 ? ((st.evals / st.ins) * 100).toFixed(1) : "0.0";
      return `
        <tr>
          <td><strong>${escapeHtml(st.proceso)}</strong></td>
          <td>${st.nec}</td>
          <td>${st.cont}</td>
          <td><strong>${st.ins}</strong></td>
          <td>${st.evals}</td>
          <td style="color:var(--success); font-weight:700;">${st.cump}</td>
          <td style="color:var(--danger); font-weight:700;">${st.noCump}</td>
          <td>${st.pend}</td>
          <td><span class="badge badge-neutral">${av}%</span></td>
        </tr>`;
    }).join("");

    tbodyProc.innerHTML = procRowsHtml + `
      <tr style="background:var(--surface-2); font-weight:800;">
        <td>TOTAL GENERAL</td>
        <td>${totNec}</td>
        <td>${totCont}</td>
        <td>${totInsc}</td>
        <td>${totEval}</td>
        <td style="color:var(--success);">${totCump}</td>
        <td style="color:var(--danger);">${totNoCump}</td>
        <td>${totPend}</td>
        <td><span class="badge badge-educacion">${pctAvance}%</span></td>
      </tr>`;
  }

  renderFvNecDetalle();
  renderFvEvaluaciones();
  renderFvNbcTable();
  renderFvUsuariosTable();
}

function renderFvNecDetalle() {
  const tbody = $("fvTbodyNecDetalle");
  if (!tbody) return;

  const procFilter = ($("fvFilterProceso")?.value || "").toUpperCase();
  const cobFilter = ($("fvFilterEstadoCobertura")?.value || "").toUpperCase();
  const q = normalizeText($("fvSearchNec")?.value || "");

  const filtered = fvState.catalogoNec.filter((r) => {
    const cob = computeEstadoCobertura(r);
    if (procFilter && String(r.proceso_centro || "").toUpperCase() !== procFilter) return false;
    if (cobFilter && cob !== cobFilter) return false;
    if (q) {
      const hay = normalizeText(`${r.codigo_nec} ${r.codigo_cta} ${r.programa_formacion} ${r.proceso_centro}`);
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:var(--text-muted); padding:18px;">Sin necesidades que coincidan con el filtro aplicado.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((r) => {
    const cob = computeEstadoCobertura(r);
    const cont = Number(r.contratos_requeridos) || 0;
    const cump = Number(r.cumplen_count) || 0;
    const noCump = Number(r.no_cumplen_count) || 0;
    const evals = Number(r.evaluados_count) || (cump + noCump);
    const cuposPend = Math.max(0, cont - cump);
    const badgeCls = cob === "CUBIERTO" ? "badge-success" : cob === "PARCIAL" ? "badge-warning" : cob === "SIN COBERTURA" ? "badge-danger" : "badge-educacion";

    return `
      <tr>
        <td><strong>${escapeHtml(r.codigo_nec)}</strong></td>
        <td>${escapeHtml(r.codigo_cta)}</td>
        <td><span class="badge badge-neutral">${escapeHtml(r.proceso_centro)}</span></td>
        <td>${escapeHtml(r.programa_formacion)}</td>
        <td>${cont}</td>
        <td>${r.inscritos_corte}</td>
        <td>${evals} (${cump} / ${noCump})</td>
        <td>${cuposPend}</td>
        <td><span class="badge ${badgeCls}">${escapeHtml(cob)}</span></td>
      </tr>`;
  }).join("");
}

function openReevaluationFromFront(idInscripcion, codigoNec, nombreAspirante, currentVersion) {
  const nextVer = (Number(currentVersion) || 1) + 1;
  if (typeof switchAppView === "function") {
    switchAppView("valorar-hv");
  }
  const banner = $("versionControlBanner");
  const textEl = $("versionControlText");
  const badgeEl = $("versionControlBadge");
  if (banner && textEl && badgeEl) {
    textEl.innerHTML = `<strong>Re-evaluación programada para <code>${escapeHtml(idInscripcion)}</code> (${escapeHtml(nombreAspirante || "Aspirante")}):</strong> Esta postulación ya cuenta con <code>Versión ${Number(currentVersion) || 1}</code> en <code>${escapeHtml(codigoNec || "NEC")}</code>. Carga su archivo Excel para generar y guardar la <strong>Versión ${nextVer}</strong> sin borrar el historial anterior.`;
    badgeEl.textContent = `Siguiente: Versión ${nextVer}`;
    badgeEl.className = "badge badge-warning";
  }
}

function renderFvEvaluaciones() {
  const tbody = $("fvTbodyEvaluaciones");
  if (!tbody) return;
  const q = normalizeText($("fvSearchEval")?.value || "");
  const verFilter = String($("fvFilterVeredictoEval")?.value || "").trim().toUpperCase();

  const currentUser = state.currentUser || null;
  const rolActual = String(currentUser?.rol || "").trim().toLowerCase();
  const esAdmin = rolActual === "admin";
  const esInvitado = rolActual === "invitado";
  const userToken = normalizeText(currentUser?.usuario || "");
  const nameToken = normalizeText(currentUser?.nombre_completo || "");

  if ($("accEvaluacionesTitle")) {
    $("accEvaluacionesTitle").textContent = esAdmin
      ? "1. Evaluaciones & Historial_Auditoria · Vista Global de Dictámenes (Admin)"
      : "1. Evaluaciones & Historial_Auditoria · Mis Evaluaciones Realizadas";
  }

  const memRows = (state.candidates || []).filter((c) => c.eval).map((c) => {
    const prev = (typeof getPreviousEvaluationInfo === "function") ? getPreviousEvaluationInfo(c.id_postulacion) : null;
    return {
      timestamp_evaluacion: "Sesión local (sin subir)",
      id_inscripcion: c.id_postulacion,
      codigo_nec: c.necesidad || state.masterNecesidad || "—",
      nombre_aspirante: c.aspirante,
      veredicto_final: c.eval.status,
      ruta_evaluacion: state.aiAuditExecuted ? "F1 -> F3 (IA)" : "Pre-evaluación local",
      evaluador: currentUser
        ? (currentUser.nombre_completo ? `${currentUser.nombre_completo} (${currentUser.usuario})` : currentUser.usuario)
        : "local",
      version_revision: prev ? prev.nextVersion : 1,
      _isLocalPending: true
    };
  });

  const combined = [...fvState.evaluaciones, ...memRows].filter((r) => {
    if (!esAdmin && (userToken || nameToken)) {
      const evalNorm = normalizeText(r.evaluador || "");
      const coincideUsuario = userToken && evalNorm.includes(userToken);
      const coincideNombre = nameToken && evalNorm.includes(nameToken);
      if (!coincideUsuario && !coincideNombre) return false;
    }

    if (verFilter && String(r.veredicto_final || "").trim().toUpperCase() !== verFilter) {
      return false;
    }

    if (!q) return true;
    return normalizeText(`${r.id_inscripcion} ${r.codigo_nec} ${r.nombre_aspirante} ${r.veredicto_final} ${r.evaluador}`).includes(q);
  });

  if ($("frontScopeTitle")) {
    $("frontScopeTitle").textContent = esAdmin
      ? `Bandeja Global de Administración · ${combined.length} dictamen(es) visible(s)`
      : `Mi Bandeja de Evaluador · ${combined.length} evaluación(es) propia(s)`;
  }

  if (!combined.length) {
    const emptyMsg = (!esAdmin && !q && !verFilter && fvState.evaluaciones.length > 0)
      ? "Aún no tienes evaluaciones propias registradas en este corte. Pulsa '+ Nueva evaluación (Valorar hv)' para comenzar."
      : 'No hay evaluaciones visibles con el filtro actual. Pulsa "↻ Sincronizar Sheets" para actualizar desde Google Sheets.';
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:var(--text-muted); padding:18px;">${emptyMsg}</td></tr>`;
    return;
  }

  tbody.innerHTML = combined.slice(0, 150).map((r) => {
    const v = String(r.veredicto_final || "").toUpperCase();
    const cls = v === "CUMPLE" ? "badge-success" : v === "NO CUMPLE" ? "badge-danger" : "badge-warning";
    const ver = Number(r.version_revision) || 1;
    const verBadgeCls = ver > 1 ? "badge-warning" : "badge-educacion";
    const idSafe = escapeHtml(r.id_inscripcion || "");
    const necSafe = escapeHtml(r.codigo_nec || "");
    const nomSafe = escapeHtml(r.nombre_aspirante || "");

    const actionHtml = esInvitado
      ? `<span class="badge badge-neutral">Solo lectura</span>`
      : `<button type="button" class="btn btn-xs btn-primary js-reeval-btn" data-id="${idSafe}" data-nec="${necSafe}" data-nom="${nomSafe}" data-ver="${ver}" title="Re-evaluar como versión ${ver + 1} (sin borrar historial)">Re-evaluar (v${ver + 1})</button>`;

    return `
      <tr>
        <td>${escapeHtml(String(r.timestamp_evaluacion || "").slice(0, 16))}</td>
        <td><strong>${idSafe}</strong></td>
        <td>${necSafe}</td>
        <td>${nomSafe}</td>
        <td><span class="badge ${cls}">${escapeHtml(v)}</span></td>
        <td>${escapeHtml(r.ruta_evaluacion || "—")}</td>
        <td>${escapeHtml(r.evaluador || "—")}</td>
        <td><span class="badge ${verBadgeCls}">v${ver}</span></td>
        <td>${actionHtml}</td>
      </tr>`;
  }).join("");

  tbody.querySelectorAll(".js-reeval-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      openReevaluationFromFront(
        btn.dataset.id || "",
        btn.dataset.nec || "",
        btn.dataset.nom || "",
        Number(btn.dataset.ver) || 1
      );
    });
  });
}

function renderFvNbcTable() {
  const tbody = $("fvTbodyNbc");
  if (!tbody || typeof NBC_KNOWLEDGE_BASE === "undefined") return;

  if ($("fvBadgeNbc")) {
    $("fvBadgeNbc").textContent = `${NBC_KNOWLEDGE_BASE.length} programas · ${state.sniesCatalog.size} denominaciones`;
  }

  const q = normalizeText($("fvSearchNbc")?.value || "");
  const list = NBC_KNOWLEDGE_BASE.filter((item) => {
    if (!q) return true;
    return normalizeText(`${item.cod_nbc} ${item.nbc} ${item.nivel} ${item.programa_priorizado} ${(item.equivalentes || []).join(" ")}`).includes(q);
  });

  tbody.innerHTML = list.map((item) => `
    <tr>
      <td><strong>${escapeHtml(item.cod_nbc)}</strong></td>
      <td>${escapeHtml(item.nbc)}</td>
      <td><span class="badge badge-neutral">${escapeHtml(item.nivel)}</span></td>
      <td><strong>${escapeHtml(item.programa_priorizado)}</strong></td>
      <td style="font-size:0.76rem; color:var(--text-muted);">${escapeHtml((item.equivalentes || []).join(" · "))}</td>
    </tr>
  `).join("");
}

function renderFvUsuariosTable() {
  const tbody = $("fvTbodyUsuarios");
  if (!tbody) return;

  const isAdmin = Boolean(state.currentUser && String(state.currentUser.rol).toLowerCase() === "admin");
  const adminBox = $("fvAdminCreateUserBox");
  if (adminBox) adminBox.classList.toggle("hidden", !isAdmin);

  const list = fvState.usuarios.length
    ? fvState.usuarios
    : state.currentUser
    ? [{
        id_usuario: state.currentUser.id_usuario || "ACTIVO",
        nombre_completo: state.currentUser.nombre_completo || state.currentUser.usuario,
        usuario: state.currentUser.usuario,
        rol: state.currentUser.rol,
        activo: "SI",
        ultimo_acceso: state.currentUser.ultimo_acceso || "Sesión actual"
      }]
    : [];

  if ($("fvBadgeUsuarios")) {
    $("fvBadgeUsuarios").textContent = `${list.length} usuario(s) visible(s)`;
  }

  tbody.innerHTML = list.map((u) => {
    const rol = String(u.rol || "evaluador").toLowerCase();
    const cls = rol === "admin" ? "badge-success" : rol === "invitado" ? "badge-warning" : "badge-educacion";
    return `
      <tr>
        <td>${escapeHtml(u.id_usuario || "—")}</td>
        <td><strong>${escapeHtml(u.nombre_completo || u.usuario)}</strong></td>
        <td><code>@${escapeHtml(u.usuario)}</code></td>
        <td><span class="badge ${cls}">${escapeHtml(rol.toUpperCase())}</span></td>
        <td>${escapeHtml(u.activo || "SI")}</td>
        <td>${escapeHtml(u.ultimo_acceso || "—")}</td>
      </tr>`;
  }).join("");
}

async function syncFuentesVerdadFromSheets() {
  const dot = $("fvSyncDot");
  const txt = $("fvSyncText");
  const btn = $("btnRefreshFuentesVerdad");
  if (btn) btn.disabled = true;
  if (txt) txt.textContent = "Sincronizando con Sheets...";

  try {
    const res = await fetch(AUTH_WEBAPP_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        accion: "get_fuentes_verdad",
        usuario: state.currentUser?.usuario || "",
        rol: state.currentUser?.rol || ""
      })
    });
    const text = await res.text();
    const data = JSON.parse(text);

    if (data && data.ok) {
      if (Array.isArray(data.catalogo_nec) && data.catalogo_nec.length > 0) {
        fvState.catalogoNec = data.catalogo_nec;
      }
      if (Array.isArray(data.evaluaciones)) {
        fvState.evaluaciones = data.evaluaciones;
      }
      if (Array.isArray(data.historial_auditoria)) {
        fvState.historialAuditoria = data.historial_auditoria;
      }
      if (Array.isArray(data.usuarios)) {
        fvState.usuarios = data.usuarios;
      }
      fvState.liveSynced = true;
      if (typeof cargarVeredictosAjuste_ === "function") {
        cargarVeredictosAjuste_().then(() => { try { renderCierreWorkspace(); } catch (_) { /* Cierre aún no visible */ } });
      }
      if (dot) { dot.classList.remove("warn", "offline"); dot.classList.add("online"); }
      if (txt) txt.textContent = `Sincronizado en vivo · ${new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}`;
      if ($("fvEvalSourceNote") && fvState.evaluaciones.length) {
        $("fvEvalSourceNote").textContent = `Mostrando ${fvState.evaluaciones.length} registro(s) sincronizados desde Google Sheets.`;
      }
    } else {
      if (dot) dot.classList.add("warn");
      if (txt) txt.textContent = "Corte local DIC11 activo (backend sin endpoint get_fuentes_verdad)";
    }
  } catch (_) {
    if (dot) dot.classList.add("warn");
    if (txt) txt.textContent = "Corte local DIC11 activo (modo offline)";
  } finally {
    if (btn) btn.disabled = false;
    renderFuentesVerdadDashboard();
  }
}

function initFuentesVerdadDashboard() {
  renderFuentesVerdadDashboard();

  $("btnRefreshFuentesVerdad")?.addEventListener("click", syncFuentesVerdadFromSheets);
  $("fvFilterProceso")?.addEventListener("change", renderFvNecDetalle);
  $("fvFilterEstadoCobertura")?.addEventListener("change", renderFvNecDetalle);
  $("fvSearchNec")?.addEventListener("input", renderFvNecDetalle);
  $("fvSearchEval")?.addEventListener("input", renderFvEvaluaciones);
  $("fvFilterVeredictoEval")?.addEventListener("change", renderFvEvaluaciones);
  $("btnOpenMyEvaluations")?.addEventListener("click", () => {
    const acc = $("accEvaluaciones");
    if (acc) {
      acc.setAttribute("open", "");
      acc.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  $("fvSearchNbc")?.addEventListener("input", renderFvNbcTable);

  $("fvNewUserForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("btnCreateNewUser");
    if (btn) btn.disabled = true;
    try {
      await registrarNuevoEvaluadorEnSheets({
        id_usuario: $("newUsrId").value.trim(),
        nombre_completo: $("newUsrNombre").value.trim(),
        usuario: $("newUsrLogin").value.trim(),
        clave: $("newUsrClave").value.trim(),
        rol: $("newUsrRol").value,
        activo: "SI"
      });
      $("fvNewUserForm").reset();
      alert("Usuario registrado correctamente en Google Sheets.");
      await syncFuentesVerdadFromSheets();
    } catch (err) {
      alert(err.message || "Error al registrar usuario.");
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

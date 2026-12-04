window.APP_VERSION = '3.16';
/* Datos oficiales: Convenio colectivo estatal de empresas de seguridad 2026-2030 (BOE-A-2026-8569),
   fiestas laborales 2026 (BOE-A-2025-21667) y 2027 (BOE-A-2026-21254), cotización 2026 (BOE-A-2026-7296). */
window.DATA = {
  // Vigilante de Seguridad (servicio de vigilancia). Anexo 1: sueldo base, peligrosidad mínimo garantizado, transporte (mensual), vestuario (mensual)
  vig: {
    2026: { base: 1161.28, pel: 24.08, transp: 137.81, vest: 112.28 },
    2027: { base: 1201.92, pel: 24.93, transp: 142.63, vest: 116.21 },
    2028: { base: 1250.00, pel: 25.93, transp: 148.34, vest: 120.85 },
    2029: { base: 1300.00, pel: 26.97, transp: 154.27, vest: 125.68 },
    2030: { base: 1358.50, pel: 28.18, transp: 161.21, vest: 131.34 }
  },
  // Anexo 2
  quinquenio: { 2026: 45.86, 2027: 47.47, 2028: 49.37, 2029: 51.34, 2030: 53.65 },
  nocturno:   { 2026: 1.26, 2027: 1.30, 2028: 1.35, 2029: 1.40, 2030: 1.46 },   // € por hora nocturna (Vigilante de Seguridad)
  finde:      { 2026: 1.02, 2027: 1.06, 2028: 1.10, 2029: 1.14, 2030: 1.19 },   // € por hora en sábado, domingo o festivo
  arma:       { 2026: 1.11, 2027: 1.15, 2028: 1.20, 2029: 1.24, 2030: 1.30 },   // peligrosidad con arma, € por hora
  jefeEquipoMes: { 2026: 116.13, 2027: 120.19, 2028: 125.00, 2029: 130.00, 2030: 135.85 },   // por la jornada mensual (anexo 2, apartado 5)
  jefeEquipo: { 2026: 0.72, 2027: 0.74, 2028: 0.77, 2029: 0.80, 2030: 0.84 },   // € por hora de responsable de equipo
  nochebuena: { 2026: 83.48, 2027: 86.40, 2028: 89.86, 2029: 93.45, 2030: 97.66 },
  jornadaAnual: 1782, jornadaMensual: 162, descansoAnual: 96, vacDias: 31,
  // Cotización trabajador 2026 (Orden PJC/297/2026): contingencias comunes 4,70 %, MEI 0,15 %; desempleo 1,55 % indef. / 1,60 % temporal; FP 0,10 %. Tope máximo 5.101,20 €/mes.
  ss: { cc: 4.70, mei: 0.15, desIndef: 1.55, desTemp: 1.60, fp: 0.10, topeMax: 5101.20 },

  // Festivos (incluye los nacionales que caen en domingo, que el BOE no repite en su tabla): cada entrada "MM-DD|nombre|comunidades". ALL = todas las comunidades.
  // AN Andalucía, AR Aragón, AS Asturias, IB Illes Balears, CN Canarias, CB Cantabria, CM Castilla-La Mancha, CL Castilla y León,
  // CT Cataluña, EX Extremadura, GA Galicia, MD Madrid, MC Murcia, NC Navarra, PV País Vasco, RI La Rioja, VC C. Valenciana, CE Ceuta, ML Melilla
  festivos: {
    2026: [
      "01-01|Año Nuevo|ALL","01-06|Epifanía del Señor|ALL","02-28|Día de Andalucía|AN","03-02|Lunes siguiente al Día de les Illes Balears|IB",
      "03-19|San José|GA MC NC PV VC","03-20|Fiesta del Eid Fitr|ML","04-02|Jueves Santo|AN AR AS IB CN CB CM CL EX GA MD MC NC PV RI CE ML",
      "04-03|Viernes Santo|ALL","04-06|Lunes de Pascua|IB CM CT NC PV RI VC","04-23|San Jorge / Día de Aragón|AR","04-23|Fiesta de Castilla y León|CL",
      "05-01|Fiesta del Trabajo|ALL","05-02|Fiesta de la Comunidad de Madrid|MD","05-27|Fiesta del Sacrificio (Aid al Adha)|CE ML","05-30|Día de Canarias|CN",
      "06-04|Corpus Christi|CM","06-09|Día de la Región de Murcia|MC","06-09|Día de La Rioja|RI","06-24|San Juan|CT GA VC","07-25|Santiago Apóstol|GA PV",
      "07-28|Día de las Instituciones de Cantabria|CB","08-05|Nuestra Señora de África|CE","08-15|Asunción de la Virgen|ALL","09-02|Día de Ceuta|CE",
      "09-08|Día de Asturias|AS","09-08|Día de Extremadura|EX","09-11|Fiesta Nacional de Cataluña|CT","09-15|La Bien Aparecida|CB","10-09|Día de la Comunitat Valenciana|VC",
      "10-12|Fiesta Nacional de España|ALL","11-01|Todos los Santos|ALL","11-02|Día siguiente a Todos los Santos|AN AR AS CN CM CL EX MD NC","12-06|Día de la Constitución Española|ALL","12-07|Lunes siguiente al Día de la Constitución|AN AR AS CB CL EX MD MC RI ML",
      "12-08|Inmaculada Concepción|ALL","12-25|Natividad del Señor|ALL","12-26|San Esteban|IB CT"
    ],
    2027: [
      "01-01|Año Nuevo|ALL","01-06|Epifanía del Señor|ALL","02-28|Día de Andalucía|AN","03-01|Día de Andalucía (traslado)|AN","03-01|Día de les Illes Balears|IB","03-10|Fiesta del Eid Fitr|ML",
      "03-19|San José|GA MD MC NC VC","03-25|Jueves Santo|AN AR AS IB CN CB CM CL EX GA MD MC NC PV RI CE ML","03-26|Viernes Santo|ALL",
      "03-29|Lunes de Pascua|IB CT NC PV RI VC","04-23|San Jorge / Día de Aragón|AR","04-23|Fiesta de Castilla y León|CL","05-01|Fiesta del Trabajo|ALL",
      "05-17|Día de las Letras Gallegas|GA","05-17|Eidul Adha (Fiesta del Sacrificio)|CE ML","05-27|Corpus Christi|CM","05-31|Día de Castilla-La Mancha|CM",
      "06-09|Día de la Región de Murcia|MC","06-09|Día de La Rioja|RI","06-24|San Juan|CT","08-05|Nuestra Señora de África|CE","08-15|Asunción de la Virgen|ALL",
      "08-16|Lunes siguiente a la Asunción de la Virgen|AN AR AS CN CL MD","09-08|Día de Asturias|AS","09-08|Día de Extremadura|EX","09-11|Fiesta Nacional de Cataluña|CT",
      "09-15|La Bien Aparecida|CB","10-07|Aniversario del 1.er Gobierno Vasco|PV","10-09|Día de la Comunitat Valenciana|VC","10-11|Sustitución del 15 de agosto|EX",
      "10-12|Fiesta Nacional de España|ALL","11-01|Todos los Santos|ALL","12-06|Día de la Constitución Española|ALL","12-08|Inmaculada Concepción|ALL","12-25|Natividad del Señor|ALL"
    ]
  },
  ccaa: { AN:"Andalucía", AR:"Aragón", AS:"Asturias", IB:"Illes Balears", CN:"Canarias", CB:"Cantabria", CM:"Castilla-La Mancha", CL:"Castilla y León",
          CT:"Cataluña", EX:"Extremadura", GA:"Galicia", MD:"Madrid", MC:"Murcia", NC:"Navarra", PV:"País Vasco", RI:"La Rioja", VC:"C. Valenciana", CE:"Ceuta", ML:"Melilla" },

  // Licencias retribuidas del artículo 56 (resumen sencillo; el texto oficial está en la pestaña Convenio)
  permisos: [
    ["Matrimonio o pareja de hecho (propio)", "17 días naturales", "Art. 56 a)"],
    ["Enfermedad/accidente grave, hospitalización o cirugía con reposo de cónyuge o parientes hasta 2.º grado (o convivientes)", "5 días laborales", "Art. 56 b)"],
    ["Fallecimiento de cónyuge o parientes hasta 2.º grado", "2 días laborales (+2 si hay desplazamiento)", "Art. 56 c)"],
    ["Traslado de domicilio", "2 días naturales", "Art. 56 d)"],
    ["Deber inexcusable de carácter público y personal", "El tiempo indispensable", "Art. 56 e)"],
    ["Exámenes y formación (derechos educativos)", "Según el Estatuto de los Trabajadores", "Art. 56 f)"],
    ["Boda de ascendientes, hermanos/as o descendientes (de uno u otro cónyuge)", "1 día natural (hasta 3 con desplazamiento)", "Art. 56 g)"],
    ["Bautizo de un descendiente", "1 día natural", "Art. 56 h)"],
    ["Primera Comunión de un descendiente", "1 día natural", "Art. 56 i)"],
    ["Cita con médico especialista de la sanidad pública", "Hasta 3 horas", "Art. 56 j)"],
    ["Exámenes prenatales, preparación al parto o trámites de adopción", "El tiempo indispensable", "Art. 56 k)"],
    ["Día de asuntos propios", "1 día (sin cómputo de jornada)", "Art. 55"],
    ["Vacaciones anuales", "31 días naturales", "Art. 57"],
    ["Descanso anual compensatorio (jornada diaria de 8 h o más)", "Mínimo 96 días naturales", "Art. 55"]
  ]
};
/* Fiestas locales de Málaga capital (aprobadas por el Pleno del Ayuntamiento de Málaga; BOJA). */
window.DATA.localMalaga = {
  '2026-08-19': 'Incorporación de Málaga a la Corona de Castilla', '2026-09-08': 'Virgen de la Victoria',
  '2027-08-19': 'Incorporación de Málaga a la Corona de Castilla', '2027-09-08': 'Virgen de la Victoria'
};
/* Provincias de cada comunidad y fiestas locales de su capital (2026 y 2027), según BOJA, BOPA, BOC, BOCYL, DOG, DOGV, BOPV y
   ayuntamientos. «(prevista)»: aún sin publicación oficial definitiva; se marca la fecha de siempre. */
window.DATA.prov = {
  AN: [['AL', 'Almería'], ['CA', 'Cádiz'], ['CO', 'Córdoba'], ['GR', 'Granada'], ['H', 'Huelva'], ['J', 'Jaén'], ['MA', 'Málaga'], ['SE', 'Sevilla']],
  AR: [['HU', 'Huesca'], ['TE', 'Teruel'], ['Z', 'Zaragoza']],
  AS: [['O', 'Asturias (Oviedo)']],
  IB: [['PM', 'Illes Balears (Palma)']],
  CN: [['GC', 'Las Palmas'], ['TF', 'Santa Cruz de Tenerife']],
  CB: [['S', 'Cantabria (Santander)']],
  CM: [['AB', 'Albacete'], ['CR', 'Ciudad Real'], ['CU', 'Cuenca'], ['GU', 'Guadalajara'], ['TO', 'Toledo']],
  CL: [['AV', 'Ávila'], ['BU', 'Burgos'], ['LE', 'León'], ['P', 'Palencia'], ['SA', 'Salamanca'], ['SG', 'Segovia'], ['SO', 'Soria'], ['VA', 'Valladolid'], ['ZA', 'Zamora']],
  CT: [['B', 'Barcelona'], ['GI', 'Girona'], ['L', 'Lleida'], ['T', 'Tarragona']],
  EX: [['BA', 'Badajoz'], ['CC', 'Cáceres']],
  GA: [['C', 'A Coruña'], ['LU', 'Lugo'], ['OR', 'Ourense'], ['PO', 'Pontevedra']],
  MD: [['M', 'Madrid']],
  MC: [['MU', 'Murcia']],
  NC: [['NA', 'Navarra (Pamplona)']],
  PV: [['VI', 'Álava (Vitoria-Gasteiz)'], ['SS', 'Gipuzkoa (Donostia)'], ['BI', 'Bizkaia (Bilbao)']],
  RI: [['LO', 'La Rioja (Logroño)']],
  VC: [['A', 'Alicante'], ['CS', 'Castellón'], ['V', 'Valencia']],
  CE: [['CE', 'Ceuta']],
  ML: [['ML', 'Melilla']]
};
(function () {
  const L = {
    AL: ['2026-06-24|San Juan Bautista', '2026-08-29|Virgen del Mar', '2027-06-24|San Juan Bautista', '2027-08-28|Virgen del Mar'],
    CA: ['2026-02-16|Lunes de Carnaval', '2026-10-07|Virgen del Rosario', '2027-02-08|Lunes de Carnaval', '2027-10-07|Virgen del Rosario'],
    CO: ['2026-09-07|Virgen de la Fuensanta', '2026-10-24|San Rafael', '2027-09-08|Virgen de la Fuensanta', '2027-10-25|San Rafael (traslado)'],
    GR: ['2026-01-02|Día de la Toma', '2026-06-04|Corpus Christi', '2027-05-03|Día de la Cruz', '2027-05-27|Corpus Christi'],
    H: ['2026-08-03|Fiestas Colombinas', '2026-09-08|Virgen de la Cinta', '2027-08-03|Fiestas Colombinas', '2027-09-08|Virgen de la Cinta'],
    J: ['2026-06-11|Virgen de la Capilla', '2026-10-18|Feria de San Lucas', '2027-06-11|Virgen de la Capilla', '2027-10-18|Feria de San Lucas'],
    MA: ['2026-08-19|Incorporación de Málaga a la Corona de Castilla', '2026-09-08|Virgen de la Victoria', '2027-08-19|Incorporación de Málaga a la Corona de Castilla', '2027-09-08|Virgen de la Victoria'],
    SE: ['2026-04-22|Miércoles de Feria', '2026-06-04|Corpus Christi', '2027-04-14|Miércoles de Feria', '2027-05-27|Corpus Christi'],
    HU: ['2026-01-22|San Vicente', '2026-08-10|San Lorenzo', '2027-01-22|San Vicente', '2027-08-10|San Lorenzo'],
    TE: ['2026-04-07|Sermón de las Tortillas', '2026-07-14|La Vaquilla', '2027-03-30|Sermón de las Tortillas', '2027-07-12|Lunes de la Vaquilla'],
    Z: ['2026-01-29|San Valero', '2026-03-05|Cincomarzada', '2027-01-29|San Valero', '2027-03-05|Cincomarzada'],
    O: ['2026-05-26|Martes de Campo', '2026-09-21|San Mateo', '2027-05-18|Martes de Campo', '2027-09-21|San Mateo'],
    PM: ['2026-01-20|Sant Sebastià', '2026-06-24|Sant Joan', '2027-01-20|Sant Sebastià', '2027-06-24|Sant Joan'],
    GC: ['2026-02-17|Martes de Carnaval', '2026-06-24|Fundación de la ciudad', '2027-02-09|Martes de Carnaval', '2027-06-24|Fundación de la ciudad'],
    TF: ['2026-02-02|Virgen de la Candelaria', '2026-02-17|Martes de Carnaval', '2027-02-23|Martes de Carnaval', '2027-05-03|Día de la Cruz'],
    S: ['2026-05-25|Virgen del Mar', '2026-07-25|Santiago Apóstol', '2027-05-17|Virgen del Mar', '2027-08-30|Santos Mártires'],
    AB: ['2026-06-24|San Juan', '2026-09-08|Virgen de los Llanos', '2027-06-24|San Juan', '2027-09-08|Virgen de los Llanos'],
    CR: ['2026-05-25|Alarcos', '2026-08-22|Octava de la Virgen del Prado', '2027-05-17|Alarcos', '2027-07-31|La Pandorga'],
    CU: ['2026-06-01|Virgen de la Luz', '2026-09-21|San Mateo', '2027-06-01|Virgen de la Luz (prevista)', '2027-09-21|San Mateo (prevista)'],
    GU: ['2026-09-08|Virgen de la Antigua', '2026-09-18|Ferias', '2027-09-08|Virgen de la Antigua', '2027-09-17|Ferias'],
    TO: ['2026-01-23|San Ildefonso', '2026-11-26|Sustitución del Lunes de Pascua', '2027-03-19|San José', '2027-03-29|Lunes de Pascua'],
    AV: ['2026-05-02|San Segundo', '2026-10-15|Santa Teresa', '2027-05-03|San Segundo', '2027-10-15|Santa Teresa'],
    BU: ['2026-06-12|Curpillos', '2026-06-29|San Pedro y San Pablo', '2027-06-04|Curpillos (prevista)', '2027-06-29|San Pedro y San Pablo (prevista)'],
    LE: ['2026-06-24|San Juan', '2026-10-05|San Froilán', '2027-06-24|San Juan', '2027-10-05|San Froilán'],
    P: ['2026-02-02|Virgen de la Calle', '2026-09-02|San Antolín', '2027-02-02|Virgen de la Calle', '2027-09-02|San Antolín'],
    SA: ['2026-06-12|San Juan de Sahagún', '2026-09-08|Virgen de la Vega', '2027-06-12|San Juan de Sahagún', '2027-09-08|Virgen de la Vega'],
    SG: ['2026-06-29|San Pedro', '2026-10-26|San Frutos', '2027-06-29|San Pedro', '2027-10-25|San Frutos'],
    SO: ['2026-06-25|Jueves La Saca', '2026-10-02|San Saturio', '2027-06-24|San Juan', '2027-10-02|San Saturio'],
    VA: ['2026-05-13|San Pedro Regalado', '2026-09-08|Virgen de San Lorenzo', '2027-05-13|San Pedro Regalado', '2027-09-08|Virgen de San Lorenzo'],
    ZA: ['2026-05-25|La Hiniesta', '2026-06-29|San Pedro', '2027-05-17|La Hiniesta', '2027-06-29|San Pedro'],
    B: ['2026-05-25|Segunda Pascua', '2026-09-24|La Mercè', '2027-05-17|Segunda Pascua', '2027-09-24|La Mercè'],
    GI: ['2026-07-25|Sant Jaume', '2026-10-29|Sant Narcís', '2027-07-26|Sant Jaume', '2027-10-29|Sant Narcís'],
    L: ['2026-05-11|Sant Anastasi', '2026-09-29|Sant Miquel', '2027-05-11|Sant Anastasi', '2027-09-29|Sant Miquel'],
    T: ['2026-08-19|Sant Magí', '2026-09-23|Santa Tecla', '2027-08-19|Sant Magí (prevista)', '2027-09-23|Santa Tecla (prevista)'],
    BA: ['2026-02-17|Martes de Carnaval', '2026-06-24|San Juan', '2027-02-09|Martes de Carnaval', '2027-06-24|San Juan'],
    CC: ['2026-04-23|San Jorge', '2026-05-29|Feria de San Fernando', '2027-04-23|San Jorge', '2027-05-28|Feria de San Fernando'],
    C: ['2026-02-17|Martes de Carnaval', '2026-10-07|Virgen del Rosario', '2027-02-09|Martes de Carnaval', '2027-06-24|San Juan'],
    LU: ['2026-02-17|Martes de Carnaval', '2026-10-05|San Froilán', '2027-02-09|Martes de Carnaval', '2027-10-05|San Froilán'],
    OR: ['2026-02-17|Martes de Carnaval', '2026-11-11|San Martiño', '2027-02-09|Martes de Carnaval', '2027-11-11|San Martiño'],
    PO: ['2026-02-18|Miércoles de Ceniza', '2026-07-11|San Benito', '2027-02-10|Miércoles de Ceniza', '2027-03-29|San Cibrán'],
    M: ['2026-05-15|San Isidro', '2026-11-09|Virgen de la Almudena', '2027-05-15|San Isidro', '2027-11-09|Virgen de la Almudena'],
    MU: ['2026-04-07|Bando de la Huerta', '2026-09-15|Romería de la Fuensanta', '2027-03-30|Bando de la Huerta', '2027-09-14|Romería de la Fuensanta'],
    NA: ['2026-07-07|San Fermín', '2026-11-30|San Saturnino (traslado)', '2027-11-29|San Saturnino', '2027-12-03|San Francisco Javier'],
    VI: ['2026-04-28|San Prudencio', '2026-08-05|Virgen Blanca', '2027-04-28|San Prudencio', '2027-08-05|Virgen Blanca'],
    SS: ['2026-01-20|San Sebastián', '2026-07-31|San Ignacio de Loyola', '2027-01-20|San Sebastián', '2027-07-31|San Ignacio de Loyola'],
    BI: ['2026-07-31|San Ignacio de Loyola', '2026-08-21|Viernes de Semana Grande', '2027-07-31|San Ignacio de Loyola', '2027-08-27|Viernes de Semana Grande'],
    LO: ['2026-06-11|San Bernabé', '2026-09-21|San Mateo', '2027-06-11|San Bernabé', '2027-09-21|San Mateo'],
    A: ['2026-04-16|Santa Faz', '2026-06-23|Hogueras de San Juan', '2027-04-08|Santa Faz', '2027-06-24|Hogueras de San Juan'],
    CS: ['2026-03-09|Lunes de la Magdalena', '2026-06-29|San Pedro', '2027-03-01|Lunes de la Magdalena', '2027-06-29|San Pedro'],
    V: ['2026-01-22|San Vicente Mártir', '2026-04-13|San Vicente Ferrer', '2027-01-22|San Vicente Mártir', '2027-04-05|San Vicente Ferrer'],
    CE: ['2026-03-20|Eid Fitr', '2026-05-27|Eid Adha', '2027-03-10|Eid Fitr', '2027-09-02|Día de Ceuta'],
    ML: ['2026-05-27|Eid Adha', '2026-09-08|Virgen de la Victoria', '2027-09-08|Virgen de la Victoria', '2027-09-17|Día de Melilla']
  };
  window.DATA.locales = {};
  Object.entries(L).forEach(([p, rows]) => { const o = window.DATA.locales[p] = {}; rows.forEach(r => { const [k, n] = r.split('|'); o[k] = n; }); });
})();

/* Android: festivos.json de la web (se actualiza subiendo solo ese archivo a GitHub) */
window.FEST_REMOTE = 'https://egroj84.github.io/mi-turno/festivos.json';

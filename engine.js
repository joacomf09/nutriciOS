// NutriciOS — motor de cálculo puro y determinista (sin DOM ni IO).
// state = reduce(events). Todas las funciones reciben el estado y una fecha "hoy" explícita.
export const CALC_VERSION = '1.0.0';

// ---------- fechas (YYYY-MM-DD, calendario civil local) ----------
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const fmt = d => d.toISOString().slice(0, 10);
export const addDays = (s, n) => { const d = toDate(s); d.setUTCDate(d.getUTCDate() + n); return fmt(d); };
export const diffDays = (a, b) => Math.round((toDate(a) - toDate(b)) / 864e5);
export const weekStart = s => { const d = toDate(s); const wd = (d.getUTCDay() + 6) % 7; return addDays(s, -wd); };
export const range = (a, n) => Array.from({ length: n }, (_, i) => addDays(a, i));

// ---------- catálogo y plantilla por defecto ----------
// Valores por 100 g (tablas USDA/BEDCA redondeadas; editables en la app).
export const DEFAULT_FOODS = {
  pan:      { name: 'Pan integral Hacendado (rebanada chica)', per100: { kcal: 249, p: 11.3, c: 36, f: 4.8 }, unitG: 30, unitName: 'pan', src: 'etiqueta' },
  huevo:    { name: 'Huevo entero', per100: { kcal: 143, p: 12.6, c: 0.7, f: 9.5 }, unitG: 55, unitName: 'huevo', src: 'USDA' },
  pollo:    { name: 'Pechuga de pollo, cruda', prot: true, per100: { kcal: 120, p: 22.5, c: 0, f: 2.6 }, src: 'USDA' },
  arroz:    { name: 'Arroz blanco, crudo', per100: { kcal: 360, p: 7, c: 79, f: 0.6 }, src: 'USDA' },
  lentejas: { name: 'Lentejas Hacendado (frasco, escurridas)', per100: { kcal: 89, p: 8.2, c: 10.7, f: 0.4 }, src: 'etiqueta' },
  aceite:   { name: 'Aceite de oliva', per100: { kcal: 884, p: 0, c: 0, f: 100 }, src: 'USDA' },
  mermfresa: { name: 'Mermelada fresa 0% azúcares añadidos Hacendado', per100: { kcal: 28, p: 0.6, c: 14.8, f: 0 }, src: 'etiqueta' },
  mermciruela: { name: 'Mermelada extra ciruela y kiwi con edulcorantes Eroski', per100: { kcal: 54, p: 0.6, c: 14, f: 0 }, src: 'etiqueta' },
  avena:    { name: 'Avena', per100: { kcal: 379, p: 13, c: 66, f: 6.5 }, src: 'USDA' },
  banana:   { name: 'Banana', per100: { kcal: 89, p: 1.1, c: 23, f: 0.3 }, unitG: 120, unitName: 'banana', src: 'USDA' },
  whey:     { name: 'Whey protein', per100: { kcal: 400, p: 80, c: 8, f: 6 }, unitG: 30, unitName: 'scoop', src: 'genérico — cargar etiqueta' },
  caseina:  { name: 'Caseína Gold Standard 100% Casein (Optimum Nutrition)', per100: { kcal: 367, p: 72.7, c: 9.1, f: 3 }, unitG: 33, unitName: 'scoop', src: 'ON: 1 scoop (33 g) = 121 kcal, P 24, C 3, G 1 (redondeado; varía un poco por sabor)' },
  wheyon:   { name: 'Whey Gold Standard 100% Whey (Optimum Nutrition)', per100: { kcal: 395, p: 78.9, c: 9.9, f: 3.3 }, unitG: 30.4, unitName: 'scoop', src: 'ON: 1 scoop (30,4 g) = 120 kcal, P 24, C 3, G 1 (redondeado; varía un poco por sabor)' },
  pasta:    { name: 'Pasta, cruda', per100: { kcal: 371, p: 13, c: 75, f: 1.5 }, src: 'USDA' },
  carne:    { name: 'Carne vacuna magra, cruda', prot: true, per100: { kcal: 170, p: 20, c: 0, f: 10 }, src: 'USDA' },
  salmon:   { name: 'Salmón de cría de Noruega Leroy (lomo sin piel, crudo)', prot: true, per100: { kcal: 223, p: 20, c: 0, f: 16 }, src: 'etiqueta (Leroy, 2 lomos de 125 g = 250 g; Salmo salar de cría de Noruega; sat. 2,3, sal 0,1 por 100 g; antes USDA 208 kcal / G 13)' },
  merluza:  { name: 'Pescado blanco (merluza), crudo', prot: true, per100: { kcal: 90, p: 18, c: 0, f: 1.8 }, src: 'USDA' },
  pb2:      { name: 'Cacahuete en polvo desgrasado Hacendado', per100: { kcal: 416, p: 46.7, c: 21, f: 13.2 }, unitG: 12, unitName: 'cda', src: 'etiqueta' },
  psyllium: { name: 'Psyllium husk (fibra) Pure Diet', per100: { kcal: 366, p: 5.3, c: 0.7, f: 1 }, unitG: 2, unitName: 'cda', src: 'etiqueta (fibra 83 g/100 g)' },
  kiwi:     { name: 'Kiwi', per100: { kcal: 61, p: 1.1, c: 14.7, f: 0.5 }, unitG: 75, unitName: 'kiwi', src: 'USDA (genérico, 1 kiwi ≈ 75 g sin piel)' },
  naranja:  { name: 'Naranja', per100: { kcal: 47, p: 0.9, c: 11.8, f: 0.1 }, unitG: 130, unitName: 'naranja', src: 'USDA (genérico, 1 naranja mediana ≈ 130 g sin piel; fruta entera, no jugo)' },
  guacamole: { name: 'Guacamole Hacendado', per100: { kcal: 149, p: 1.9, c: 2, f: 13.7 }, src: 'etiqueta' },
  natilla:  { name: 'Natilla +Proteínas vainilla Hacendado', per100: { kcal: 76.7, p: 10, c: 5.8, f: 1.5 }, unitG: 120, unitName: 'pote', src: 'etiqueta' },
  tomate:   { name: 'Salsa de tomate (promedio Hacendado frito + Solís sofrito)', per100: { kcal: 92, p: 1.15, c: 10.8, f: 4.65 }, src: 'etiqueta (promedio)' },
  grana:    { name: 'Queso rallado Grana Padano Hacendado', per100: { kcal: 398, p: 33, c: 0, f: 29 }, src: 'etiqueta' },
  pina:     { name: 'Piña natural a rodajas Mercadona: 1 rodaja (96,5 g)', per100: { kcal: 58, p: 0.5, c: 14, f: 0 }, unitG: 96.5, unitName: 'rodaja', src: 'etiqueta (58 kcal/100 g); rodaja = 579 g netos ÷ 6, a confirmar pesando' },
  limonada: { name: 'Jugo de limón light Don Simón', per100: { kcal: 23, p: 0.1, c: 5.6, f: 0 }, src: 'etiqueta (por 100 ml, 1 ml ≈ 1 g)' },
  dextrosa: { name: 'Dextrosa HSN (polvo)', per100: { kcal: 399, p: 0, c: 100, f: 0 }, src: 'etiqueta (1 dosificador 70 ml ≈ 50 g)' },
  naranjab: { name: 'Jugo de naranja sin azúcares añadidos Mercadona', per100: { kcal: 22, p: 0.3, c: 5, f: 0 }, src: 'etiqueta (por 100 ml, 1 ml ≈ 1 g)' },
  jugoantiox: { name: 'Jugo antioxidante de frutas rojas sin azúcares añadidos Mercadona', per100: { kcal: 32, p: 0.2, c: 5.5, f: 0.1 }, src: 'etiqueta (2-12-26; por 100 ml, 1 ml ≈ 1 g; 55 % fruta, con edulcorantes sucralosa y acesulfamo K; la etiqueta imprime 32 kcal, los macros suman ~24: se guardó la cifra impresa)' },
  jugopina: { name: 'Jugo de piña sin azúcares añadidos Mercadona', per100: { kcal: 27, p: 0.3, c: 6.3, f: 0 }, src: 'etiqueta (2-12-26; por 100 ml, 1 ml ≈ 1 g; 50 % zumo de piña a partir de concentrado, con edulcorantes sucralosa y acesulfamo K; 250 ml = 68 kcal)' },
  jugomerc: { name: 'Jugo Mercadona (promedio de naranja, antioxidante, piña y limón light)', per100: { kcal: 26, p: 0.2, c: 5.6, f: 0 }, src: 'promedio simple de las etiquetas por 100 ml: naranjab 22 kcal/C 5,0, limonada 23/5,6, jugoantiox 32/5,5, jugopina 27/6,3 (P 0,1–0,3, G 0–0,1 redondeados a 0,2 y 0); 1 ml ≈ 1 g; se anota en ml; pedido del usuario 2-12-26' },
  icetea:   { name: 'Ice Tea Zero limón Hacendado', per100: { kcal: 2.9, p: 0, c: 0.1, f: 0 }, src: 'etiqueta (por 100 ml, 1 ml ≈ 1 g)' },
  hummus:   { name: 'Hummus tropical Hacendado (mango y curry)', per100: { kcal: 298, p: 5.8, c: 16, f: 22.4 }, src: 'etiqueta' },
  cottage:  { name: 'Cottage cheese Philadelphia High protein', per100: { kcal: 96, p: 10, c: 3.1, f: 4.6 }, src: 'etiqueta' },
  mozza:    { name: 'Queso mozzarella rallado Hacendado (Pizza-Roma)', per100: { kcal: 283, p: 21, c: 2.5, f: 21 }, src: 'etiqueta' },
  tomateart:{ name: 'Tomate frito receta artesana Hacendado', per100: { kcal: 201, p: 1.6, c: 14.3, f: 15 }, src: 'etiqueta (frasco 300 g)' },
  burger:   { name: 'Burger meat vacuno gruesa Mercadona: 1 unidad (180 g, cruda)', prot: true, per100: { kcal: 219, p: 17, c: 4.1, f: 15 }, unitG: 180, unitName: 'hamburguesa', src: 'etiqueta (2 uds de 180 g; 1 unidad = 395 kcal)' },
  carnemolida: { name: 'Carne molida de vacuno Hacendado (burger meat, cruda)', prot: true, per100: { kcal: 180, p: 17, c: 3, f: 12 }, src: 'etiqueta (bandeja 500 g; preparado de carne, vacuno 90 %; sat. 5, azúcares 0,5, sal 0,7 por 100 g; Embutidos F. Martínez, Cheste)' },
  fusilli:  { name: 'Fusilli Armando (pasta cruda)', per100: { kcal: 354, p: 14, c: 70.2, f: 1.3 }, src: 'etiqueta (paquete 500 g)' },
  pestorosso:{ name: 'Pesto rosso con tomates secados al sol Gallo', per100: { kcal: 364, p: 4.2, c: 9.3, f: 34 }, src: 'etiqueta (tarro, 1 porción = 38 g)' },
  pestofresco: { name: 'Salsa pesto con albahaca fresca Hacendado (Mercadona)', per100: { kcal: 560, p: 4.9, c: 6.2, f: 57 }, src: 'etiqueta (4-12-26; tarrina 150 g peso neto, albahaca 24 %, queso rallado, mantequilla; fabricado por Formec Biffi S.p.A., Porto (LO), Italia; sin gluten; sal 2,5 g y sat. 8,6 g por 100 g)' },
  filetemarinado: { name: 'Filete de vacuno marinado Mercadona (extra tierno, crudo)', prot: true, per100: { kcal: 96, p: 19, c: 0.5, f: 2 }, src: 'etiqueta (4-12-26; preparado de carne, vacuno 90 %; bandeja 572 g peso neto; Elaborados Cárnicos Medina, S.A.U.; sal 1,4 g y sat. 0,8 g por 100 g; peso crudo, cocinar antes de consumir)' },
  polvoron: { name: 'Polvorón de almendra (promedio de 2 etiquetas)', per100: { kcal: 444, p: 8.6, c: 60.2, f: 18.7 }, unitG: 30, unitName: 'polvorón', src: 'promedio de 2 etiquetas (14-12-26): Gamito Estepa 368 kcal, P 9,82, C 56,42, G 11,47 por 100 g y otro polvorón con manteca de cerdo ibérico y almendra 10 % 520 kcal, P 7,4, C 64, G 26; unidad ≈ 30 g (Gamito: 200 g = 6-7 unidades), estimación, no pesada' },
  yogfagsl: { name: 'Yogur natural sin lactosa La Fageda (pote 125 g)', per100: { kcal: 78, p: 5.4, c: 6.4, f: 3.4 }, unitG: 125, unitName: 'pote', src: 'FatSecret (La Fageda yogur sin lactosa, por 100 g; no es etiqueta del envase)' },
  miel:     { name: 'Miel de naranjo Hacendado', per100: { kcal: 333, p: 0, c: 83, f: 0 }, src: 'etiqueta (bote 500 g; proteínas <0,5 g)' },
  polloasado:{ name: 'Pollo asado con piel (cocido)', prot: true, per100: { kcal: 239, p: 27.3, c: 0, f: 13.6 }, src: 'USDA (pollo, carne con piel, asado; peso cocido, no es etiqueta)' },
  papaasada:{ name: 'Papa / patata asada (cocida)', per100: { kcal: 93, p: 2.5, c: 21.2, f: 0.1 }, src: 'USDA (papa horneada con piel; peso cocido; sin aceite añadido, no es etiqueta)' },
  salmonrosado: { name: 'Salmón rosado salvaje Hacendado (crudo, ultracongelado)', prot: true, per100: { kcal: 127, p: 20.5, c: 0, f: 4.4 }, src: 'estimación USDA (salmón rosado crudo, FDC 175138); la foto del envase no trae tabla nutricional' },
  gambon: { name: 'Cola de gambón crudo Hacendado (congelado)', prot: true, per100: { kcal: 59, p: 14, c: 0.64, f: 0 }, src: 'etiqueta (bandeja 250 g peso neto; gambón Pleoticus muelleri, crudo congelado; grasas 0, sat. 0, azúcares 0, sal 0,23 por 100 g; Grupo Profand, Vigo)' },
  lomoanojo: { name: 'Lomo de añojo a la plancha Mercadona (vacuno, crudo)', prot: true, per100: { kcal: 145, p: 23, c: 0.5, f: 5.7 }, src: 'etiqueta (bandeja 602 g peso neto; "Plancha · Lomo · Añojo", maduración garantizada; grasas 5,7, sat. 2,1, azúcares 0,5, sal 0,16 por 100 g; Elaborados Cárnicos Medina, Buñol)' },
  turrontrufa: { name: 'Turrón trufa a la naranja Vicens (calidad suprema)', per100: { kcal: 481, p: 6.3, c: 37, f: 33 }, src: 'etiqueta (tableta 300 g peso neto; cobertura de chocolate negro 67 %, nata, aroma brandy y naranja, contiene alcohol; grasas 33, sat. 20, azúcares 34, sal 0,03 por 100 g; Torrons Vicens, Agramunt)' },
  turronpico: { name: 'Turrón Picó (tableta, por gramo)', per100: { kcal: 564, p: 18, c: 32, f: 39 }, src: 'etiqueta (15-12-26; Turrones Picó, Jijona; 2.343 kJ/564 kcal, G 39 (sat. 3), C 32 (azúcares 31), P 18, sal 0,10 por 100 g; no se ve el nombre de la variedad ni el peso de la tableta en la foto)' },
  vollkorn: { name: 'Pan integral de centeno Ketterer (Vollkornbrot): 1 rebanada (25 g)', per100: { kcal: 275, p: 9.5, c: 44, f: 5.8 }, unitG: 25, unitName: 'rebanada', src: 'etiqueta (por 100 g; bolsa 500 g; pan de trigo y centeno integral 32 %, semillas de girasol y linaza, copos de avena; grasas 5,8, sat. 0,76, azúcares 1,6, fibra 4,2, sal 1,41; Pan Alemán S.L., Gavà); 25 g por rebanada = dato del usuario (25-11)' },
  salsaverde: { name: 'Salsa verde La Costeña (tomatillo y jalapeño)', per100: { kcal: 32, p: 0.9, c: 3.9, f: 0.9 }, src: 'etiqueta (frasco 475 g; ración de la etiqueta: 1 cda = 15 g ≈ 5 kcal; fibra 2,1, sal 1,8 por 100 g; importada de México, Central Mexicana de Abastos)' },
  tortillamaiz: { name: 'Tortilla de maíz Nagual (taquera mediana): 1 tortilla (16,5 g)', per100: { kcal: 209, p: 4.5, c: 39, f: 2.5 }, unitG: 16.5, unitName: 'tortilla', src: 'etiqueta (bolsa 350 g; maíz amarillo nixtamalizado 52 %, agua, sal, goma xantana, propionato; sin gluten; 16,5 g por tortilla = dato del usuario, la etiqueta no lo indica)' },
  atunlata: { name: 'Atún listado al natural Hacendado: 1 lata (270 g escurrido)', prot: true, per100: { kcal: 100, p: 23, c: 0.7, f: 0.6 }, unitG: 270, unitName: 'lata', src: 'etiqueta (valores por 100 g escurrido; lata = 270 g escurridos de 385 g netos)' },
  pan5s:    { name: 'Pan 5 semillas Hacendado: 1 rebanada (40 g)', per100: { kcal: 280, p: 12, c: 39, f: 6.7 }, unitG: 40, unitName: 'rebanada', src: 'etiqueta (por 100 g); 40 g por rebanada = dato del usuario (21-10; antes 50 g = 500 g ÷ 10); la etiqueta indica 13 unidades de ~30 g' },
  mayolight: { name: 'Mayonesa light Hacendado', per100: { kcal: 292, p: 0.8, c: 4.7, f: 30 }, src: 'etiqueta' },
  atun:     { name: 'Rodaja de atún de aleta amarilla Mercadona (cruda)', prot: true, per100: { kcal: 91, p: 20, c: 0.5, f: 1 }, src: 'etiqueta (descongelada, marinado aromatizado; grasas <1,0 y carbos <0,5 guardados en el tope para cuadrar las 91 kcal)' },
  atunaleta: { name: 'Atún de aleta amarilla Mercadona (Hacendado, rodaja cruda, por gramo)', prot: true, per100: { kcal: 91, p: 20, c: 0.5, f: 1 }, src: 'etiqueta (1-12-26; descongelada, marinado aromatizado; 91 kcal, G <1,0, C <0,5, P 20 por 100 g; mismos valores que el id atun; sin porción: se carga con los gramos del paquete, p. ej. 246 g)' },
  aguacate: { name: 'Aguacate', per100: { kcal: 160, p: 2, c: 9, f: 15 }, src: 'USDA' },
};

// role: fixed | carb (palanca 1) | nego (palanca 2: huevos/whey) ; unit 'g' o 'u'
export const DEFAULT_MEALS = [
  { id: 'desayuno', name: 'Desayuno', items: [
    { foodId: 'pan5s', qty: 2, unit: 'u', role: 'fixed' },
    { foodId: 'huevo', qty: 5, unit: 'u', role: 'nego', min: 3, max: 6, step: 1 },
    { foodId: 'guacamole', qty: 29, unit: 'g', role: 'fixed' },
    { foodId: 'mozza', qty: 28.6, unit: 'g', role: 'fixed' },
    { foodId: 'psyllium', qty: 1, unit: 'u', role: 'fixed' },
    { foodId: 'jugomerc', qty: 100, unit: 'g', role: 'fixed' } ] },
  { id: 'almuerzo', name: 'Almuerzo', items: [
    { foodId: 'pollo', qty: 300, unit: 'g', role: 'fixed' },
    { foodId: 'arroz', qty: 80, unit: 'g', role: 'carb', min: 40, max: 160, step: 5 },
    { foodId: 'lentejas', qty: 100, unit: 'g', role: 'fixed' },
    { foodId: 'aceite', qty: 3, unit: 'g', role: 'fixed' },
    { foodId: 'natilla', qty: 0, unit: 'u', role: 'fixed' },
    { foodId: 'jugomerc', qty: 100, unit: 'g', role: 'fixed' } ] },
  { id: 'merienda', name: 'Merienda (panqueques)', items: [
    { foodId: 'avena', qty: 80, unit: 'g', role: 'carb', min: 40, max: 120, step: 5 },
    { foodId: 'huevo', qty: 4, unit: 'u', role: 'nego', min: 2, max: 5, step: 1 },
    { foodId: 'banana', qty: 1, unit: 'u', role: 'fixed' } ] },
  { id: 'post', name: 'Post-gym', items: [
    { foodId: 'whey', qty: 1, unit: 'u', role: 'nego', min: 0.5, max: 2, step: 0.5 },
    { foodId: 'banana', qty: 1, unit: 'u', role: 'fixed' } ] },
  { id: 'cena', name: 'Cena', items: [
    { foodId: 'carne', qty: 250, unit: 'g', role: 'fixed', choices: ['carne', 'salmon', 'merluza', 'pollo'] },
    { foodId: 'pasta', qty: 80, unit: 'g', role: 'carb', min: 40, max: 160, step: 5 },
    { foodId: 'natilla', qty: 0, unit: 'u', role: 'fixed' },
    { foodId: 'psyllium', qty: 1, unit: 'u', role: 'fixed' },
    { foodId: 'kiwi', qty: 2, unit: 'u', role: 'fixed' },
    { foodId: 'jugomerc', qty: 100, unit: 'g', role: 'fixed' } ] },
];

export const DEFAULT_SETTINGS = {
  startDate: '2026-10-12',
  heightCm: null, birthDate: null, sex: 'M', // datos personales: solo en el teléfono (evento INIT/SETTINGS), nunca en el repo
  phases: [ { from: '2026-10-12', phase: 'volumen' }, { from: '2026-12-07', phase: 'mantenimiento' } ],
  tdee0: 2600, tdeeCi0: 300,
  fatBaseline: null,           // si null: mediana de lecturas previas al inicio
  exitFatPoints: 2,
  params: {
    phaseDev: { deficit: -400, mantenimiento: 0, volumen: 200, volumen_agresivo: 350 },
    kcalPerKg: { deficit: 7000, mantenimiento: 7000, volumen: 5000, volumen_agresivo: 4500 },
    gBase: 0.5, tdeeUpdateCap: 250, calibrationWeeksMin: 1, firstStepCap: 100,
    coverageMin: 0.6, daysClosedMin: 5, weighinsMin: 4,
    deadband: 100, stepCap: 200, stepCapHyst: 350,
    carryCap: 300, redistTol: 50, kcalFloor: 1970,
    proteinFloorGkg: 1.6, proteinWarnGkg: 3.0, fatFloorGkg: 0.7,
    washoutDays: 7, washoutCarbG: 75, outlierPct: 3,
  },
};

export const PHASE_LABEL = { deficit: 'Déficit', mantenimiento: 'Mantenimiento', volumen: 'Volumen limpio', volumen_agresivo: 'Volumen agresivo' };

// ---------- reductor del log de eventos ----------
export function emptyState() {
  return { settings: null, foods: {}, versions: [], weights: [], mealSets: {}, overrides: {}, extras: {}, closes: {}, reviews: {}, decisions: {}, events: 0 };
}
const clone = o => JSON.parse(JSON.stringify(o));
export function reduce(state, ev) {
  const s = state; s.events++;
  const p = ev.payload || {};
  switch (ev.type) {
    case 'INIT':
      s.settings = clone(p.settings); s.foods = { ...clone(DEFAULT_FOODS), ...clone(p.foods) };
      s.versions = [{ id: 'v1', effectiveFrom: p.settings.startDate, meals: clone(p.meals), reason: 'Plan inicial', ts: ev.ts }];
      break;
    case 'SETTINGS': s.settings = { ...s.settings, ...clone(p) }; break;
    case 'FOOD': s.foods[p.id] = clone(p.food); break;
    case 'WEIGHT': {
      s.weights = s.weights.filter(w => w.id !== p.id);
      if (!p.deleted) s.weights.push({ id: p.id, date: p.date, kg: p.kg, fatPct: p.fatPct ?? null, source: p.source || 'withings_body_smart' });
      s.weights.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
      break; }
    case 'MEAL_SET': { const prev = s.mealSets[p.date]?.[p.mealId]; s._ord = (s._ord || 0) + 1; (s.mealSets[p.date] ||= {})[p.mealId] = { status: p.status, items: p.items ? clone(p.items) : null, ord: prev?.ord ?? s._ord, auto: p.auto || null }; break; }
    case 'MEAL_RESET': if (s.mealSets[p.date]) delete s.mealSets[p.date][p.mealId]; break;
    case 'OVERRIDE': (s.overrides[p.date] ||= []).push(clone(p)); break;
    case 'EXTRA': (s.extras[p.date] ||= []).push({ id: p.id, name: p.name, kcal: p.kcal, p: p.p || 0, c: p.c || 0, f: p.f || 0, estimated: !!p.estimated, lo: p.lo || 0, hi: p.hi || 0, alc: p.alc || 0 }); break;
    case 'EXTRA_DEL': if (s.extras[p.date]) s.extras[p.date] = s.extras[p.date].filter(x => x.id !== p.id); break;
    case 'DAY_CLOSE': if (p.answer) s.closes[p.date] = { answer: p.answer, ts: ev.ts }; else delete s.closes[p.date]; break;
    case 'REVIEW': s.reviews[p.weekStart] = clone(p); break;
    case 'DECISION': s.decisions[p.proposalId] = { decision: p.decision, ts: ev.ts }; break;
    case 'VERSION': s.versions.push(clone(p)); break;
    default: break;
  }
  return s;
}
export const replay = events => events.reduce(reduce, emptyState());

// ---------- nutrición ----------
export function itemMacros(foods, it) {
  const f = foods[it.foodId]; if (!f) return { kcal: 0, p: 0, c: 0, f: 0 };
  const g = it.unit === 'u' ? it.qty * (f.unitG || 100) : it.qty;
  const k = g / 100;
  return { kcal: f.per100.kcal * k, p: f.per100.p * k, c: f.per100.c * k, f: f.per100.f * k };
}
const add = (a, b) => ({ kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f });
const ZERO = { kcal: 0, p: 0, c: 0, f: 0 };
export const sumItems = (foods, items) => items.reduce((acc, it) => add(acc, itemMacros(foods, it)), ZERO);
export const mealsTotal = (foods, meals) => meals.reduce((acc, m) => add(acc, sumItems(foods, m.items)), ZERO);
// 1.6.45: "armar el resto del día". Dado lo que falta (kcal) para una comida, una proteína en gramos fijos, un carbo en un rango y un
// relleno (salsa, etc.) opcional con tamaño de envase, calcula los gramos del relleno por cada gramaje del carbo.
// Si el sobrante del envase es <= tol g, propone gastar todo el envase. Pura: no emite eventos.
export function solveRest(foods, { remaining, fixedKcal = 0, protein, carb, filler, tol = 30, step = 5 }) {
  const mac = (foodId, g) => foodId && g > 0 ? itemMacros(foods, { foodId, qty: g, unit: 'g' }) : ZERO;
  const pm = mac(protein?.foodId, protein?.qty), lo = Math.min(carb?.min ?? 0, carb?.max ?? 0), hi = Math.max(carb?.min ?? 0, carb?.max ?? 0);
  const gs = carb?.foodId ? [] : [0]; if (carb?.foodId) for (let g = lo; g <= hi + 1e-9; g += (carb.step || 5)) gs.push(g);
  const kpg = filler?.foodId && foods[filler.foodId] ? foods[filler.foodId].per100.kcal / 100 : 0, options = [];
  for (const cg of gs) {
    const cm = mac(carb?.foodId, cg); let fg = 0, note = '';
    if (kpg > 0) {
      fg = Math.max(0, (remaining - fixedKcal - pm.kcal - cm.kcal) / kpg);
      const pack = filler.pack > 0 ? filler.pack : 0;
      if (pack && fg >= pack) { fg = pack; note = 'todo el envase'; }
      else if (pack && pack - fg <= tol) { fg = pack; note = 'gasta todo el envase'; }
      else { fg = Math.round(fg / step) * step; if (pack && pack - fg < 0.5 * tol) note = 'queda poco en el envase'; }
    }
    const fm = mac(filler?.foodId, fg), tot = add(add(pm, cm), fm), kcal = tot.kcal + fixedKcal;
    options.push({ carbG: cg, fillerG: round(fg, 0), kcal: round(kcal), p: round(tot.p, 1), c: round(tot.c, 1), f: round(tot.f, 1), diff: round(kcal - remaining), note });
  }
  let best = -1, bs = Infinity;
  options.forEach((o, i) => { const s = Math.abs(o.diff) + (o.note === 'gasta todo el envase' || o.note === 'todo el envase' ? -25 : 0); if (s < bs) { bs = s; best = i; } });
  return { options, best };
}
export const round = (x, d = 0) => { const k = 10 ** d; return Math.round(x * k) / k; };

export function versionAt(state, date) {
  let v = state.versions[0];
  for (const x of state.versions) if (x.effectiveFrom <= date) v = x;
  return v;
}
export function phaseAt(settings, date) {
  let ph = settings.phases[0].phase;
  for (const x of settings.phases) if (x.from <= date) ph = x.phase;
  return ph;
}

// Vista de un día: estado por comida, cantidades planificadas (con overrides) y reales.
export function dayView(state, date, today) {
  const v = versionAt(state, date);
  const sets = state.mealSets[date] || {};
  const ovs = state.overrides[date] || [];
  const close = state.closes[date] || null;
  const meals = v.meals.map(m => {
    const planned = m.items.map(it => ({ ...it }));
    for (const o of ovs) if (o.mealId === m.id) { const it = planned.find(x => x.foodId === o.foodId); if (it) it.qty = o.qty; else if (o.qty > 0) planned.push({ foodId: o.foodId, qty: o.qty, unit: 'g', role: 'boost' }); }
    const set = sets[m.id];
    let status;
    if (set) status = set.status;
    else if (close) status = close.answer === 'not_logged' ? 'unknown' : 'confirmed';
    else status = date < today ? 'assumed' : 'pending';
    const actualItems = (set && set.items) ? set.items : planned;
    const eaten = !['skipped', 'unknown'].includes(status);
    return { id: m.id, name: m.name, status, planned, actualItems, plannedTot: sumItems(state.foods, planned), actualTot: eaten ? sumItems(state.foods, actualItems) : ZERO, touched: !!set, markedOrd: set ? set.ord : null };
  });
  const extras = state.extras[date] || [];
  const extraTot = extras.reduce((a, x) => add(a, x), ZERO);
  const target = mealsTotal(state.foods, v.meals);
  const planned = meals.reduce((a, m) => add(a, m.plannedTot), ZERO);
  const actual = add(meals.reduce((a, m) => add(a, m.actualTot), ZERO), extraTot);
  const eatenConfirmed = meals.filter(m => ['confirmed', 'edited', 'replaced'].includes(m.status)).reduce((a, m) => add(a, m.actualTot), extraTot);
  const hasData = !!close && close.answer !== 'not_logged';
  const unknown = !!close && close.answer === 'not_logged';
  const confirmedKcal = hasData ? actual.kcal : 0;
  return { date, version: v, meals, extras, target, planned, actual, eatenConfirmed, close, hasData, unknown, confirmedKcal };
}

// ---------- saldo semanal y redistribución (solo carbohidratos, +300/día, caduca el domingo) ----------
export function weekBank(state, date, today) {
  const ws = weekStart(date); let bank = 0;
  // Balance con signo (1.5.35): lo que faltó suma, lo que te pasaste resta. Lo aplicado del saldo en días
  // anteriores ya está dentro de lo comido (actual), así que no se descuenta aparte (sería contarlo dos veces).
  for (const d of range(ws, 7)) {
    if (d >= date) break;
    const dv = dayView(state, d, today);
    if (dv.hasData) bank += dv.target.kcal - dv.actual.kcal;
  }
  for (const o of state.overrides[date] || []) if (o.fromBank) bank -= o.kcal || 0;
  return Math.max(0, round(bank));
}

// Reparte deltaKcal (>0 subir, <0 bajar) sobre ingredientes de rol dado, round-robin por pasos.
function distribute(foods, meals, deltaKcal, roles, mealFilter = () => true) {
  const slots = [];
  for (const m of meals) if (mealFilter(m)) for (const it of m.items) if (roles.includes(it.role)) slots.push({ m, it });
  const changes = new Map(); let remaining = deltaKcal; let guard = 0;
  const stepK = s => itemMacros(foods, { ...s.it, qty: s.it.step || 5 }).kcal;
  while (slots.length && guard++ < 500) {
    let moved = false;
    for (const s of slots) {
      const sk = stepK(s); if (Math.abs(remaining) < sk / 2) continue;
      const dir = Math.sign(remaining); const cur = changes.has(s) ? changes.get(s) : s.it.qty;
      const next = round(cur + dir * (s.it.step || 5), 2);
      if (next < (s.it.min ?? 0) || next > (s.it.max ?? Infinity)) continue;
      changes.set(s, next); remaining -= dir * sk; moved = true;
    }
    if (!moved) break;
  }
  return { changes: [...changes].map(([s, qty]) => ({ mealId: s.m.id, foodId: s.it.foodId, unit: s.it.unit, from: s.it.qty, qty })), remaining };
}

// Palanca extra (calorías fáciles): mantequilla de maní en polvo, en pasos de 12 g, hasta 36 g por comida.
function boost(foods, meals, kcal) {
  const per = itemMacros(foods, { foodId: 'pb2', qty: 12, unit: 'g' }).kcal; if (!per || kcal < per / 2 || !meals.length) return { changes: [], remaining: kcal };
  const m = meals[meals.length - 1]; const cur = (m.items.find(i => i.foodId === 'pb2') || { qty: 0 }).qty;
  const n = Math.min(Math.round(kcal / per), Math.floor((36 - cur) / 12)); if (n <= 0) return { changes: [], remaining: kcal };
  return { changes: [{ mealId: m.id, foodId: 'pb2', from: cur, qty: cur + 12 * n, add: true }], remaining: kcal - n * per };
}
export function redistributionSuggestion(state, date, today) {
  const P = state.settings.params; const dv = dayView(state, date, today);
  const delta = dv.target.kcal - dv.actual.kcal; // >0: falta energía
  const out = { delta: round(delta), sameDay: [], bankAllowance: 0, excess: 0 };
  if (delta < -P.redistTol) { out.excess = round(-delta); return out; }
  if (delta > P.redistTol) {
    const future = dv.meals.filter(m => m.status === 'pending' && !m.touched).map(m => ({ id: m.id, items: m.planned }));
    const r = distribute(state.foods, future, delta, ['carb']);
    const b = r.remaining > 60 ? boost(state.foods, future, r.remaining) : { changes: [], remaining: r.remaining };
    out.sameDay = [...r.changes, ...b.changes].map(c => ({ ...c, kcal: round(itemMacros(state.foods, { foodId: c.foodId, qty: c.qty - c.from, unit: 'g' }).kcal) }));
    out.unplaced = round(Math.max(0, b.remaining));
  }
  const bank = weekBank(state, date, today);
  if (bank > P.redistTol && date === today && (P.carryCap - (state.overrides[date] || []).filter(o => o.fromBank).reduce((a, o) => a + (o.kcal || 0), 0)) > P.redistTol) {
    const usedToday = (state.overrides[date] || []).filter(o => o.fromBank).reduce((a, o) => a + (o.kcal || 0), 0);
    const allow = Math.max(0, Math.min(P.carryCap - usedToday, bank));
    const future = dv.meals.filter(m => m.status === 'pending' && !m.touched).map(m => ({ id: m.id, items: m.planned }));
    const r = distribute(state.foods, future, allow, ['carb']);
    const b = r.remaining > 60 ? boost(state.foods, future, r.remaining) : { changes: [] };
    out.bankAllowance = round(allow);
    out.bankChanges = [...r.changes, ...b.changes].map(c => ({ ...c, kcal: round(itemMacros(state.foods, { foodId: c.foodId, qty: c.qty - c.from, unit: 'g' }).kcal) }));
    const eggMeals = future.map(m => ({ id: m.id, items: m.items.filter(it => it.foodId === 'huevo').map(it => ({ ...it, max: Math.max(it.max ?? it.qty, it.qty + 2) })) }));
    const eg = distribute(state.foods, eggMeals, allow, ['nego']);
    out.bankEgg = eg.changes.map(c => ({ ...c, kcal: round(itemMacros(state.foods, { foodId: c.foodId, qty: c.qty - c.from, unit: 'u' }).kcal) }));
    const pb = boost(state.foods, future, allow);
    out.bankPb = pb.changes.map(c => ({ ...c, kcal: round(itemMacros(state.foods, { foodId: c.foodId, qty: c.qty - c.from, unit: 'g' }).kcal) }));
  }
  return out;
}

// Pista de carbos en la última comida PENDIENTE con carbos (solo se muestra; no emite eventos).
// Cuenta: lo ya marcado del día (+ extras) + lo planificado de TODAS las comidas pendientes, contra la meta.
export function lastMealCarbHint(state, date, today, opts = {}) {
  const P = state.settings.params; const dv0 = dayView(state, date, today);
  // opts.asPending: tratar una comida ya marcada como pendiente con lo que tiene hoy (sigue la pista mientras se arma).
  let dv = dv0;
  if (opts.asPending) {
    const m0 = dv0.meals.find(m => m.id === opts.asPending);
    if (m0 && (m0.status !== 'pending' || opts.items)) {
      const wasEaten = ['confirmed', 'edited', 'replaced'].includes(m0.status);
      const items = (opts.items || m0.actualItems).filter(it => it.qty > 0);
      const meals = dv0.meals.map(m => m.id !== m0.id ? m : { ...m, status: 'pending', planned: items, plannedTot: sumItems(state.foods, items) });
      const ec = wasEaten ? { kcal: dv0.eatenConfirmed.kcal - m0.actualTot.kcal, p: (dv0.eatenConfirmed.p || 0) - (m0.actualTot.p || 0) } : { kcal: dv0.eatenConfirmed.kcal, p: dv0.eatenConfirmed.p || 0 };
      dv = { ...dv0, meals, eatenConfirmed: ec };
    }
  }
  // Última comida PENDIENTE (en orden del plan) que tenga carbos; las demás pendientes cuentan con lo planificado.
  const pending = dv.meals.filter(m => m.status === 'pending');
  const withCarbs = pending.filter(m => m.planned.some(it => it.role === 'carb' && it.qty > 0));
  const projected = dv.eatenConfirmed.kcal + pending.reduce((a, m) => a + m.plannedTot.kcal, 0);
  const delta = round(dv.target.kcal - projected); // >0 falta, <0 sobra
  if (!pending.length || Math.abs(delta) <= P.redistTol) return null;
  let last = withCarbs[withCarbs.length - 1];
  if (!last) {
    // Ninguna comida pendiente tiene carbos (p. ej. solo queda el post-gym): si falta energía, sugerir AÑADIR
    // cacahuete en polvo (hasta 36 g, pasos de 12) y luego avena (pasos de 5 g, hasta 120 g) a la última pendiente.
    if (delta <= 0) return null;
    last = pending[pending.length - 1];
    const add = [], kc = (foodId, qty) => itemMacros(state.foods, { foodId, qty, unit: 'g' }).kcal;
    let rem = delta;
    const has = id => last.planned.filter(it => it.foodId === id).reduce((a, it) => a + (it.unit === 'u' ? it.qty * (state.foods[id]?.unitG || 0) : it.qty), 0);
    // 1.6.23 (pedido del usuario): en la RECENA la sugerencia es una mezcla proporcional de todos sus elementos
    // (mismo aporte de kcal por elemento, respetando pasos y topes), en vez del orden cacahuete → caseína → avena.
    if (last.id === 'recena') {
      const dvx = dv, natEaten = dvx.meals.some(m => m.id !== last.id && m.status !== 'skipped' && (['confirmed', 'edited', 'replaced'].includes(m.status) ? m.actualItems : m.planned).some(it => it.foodId === 'natilla' && it.qty > 0));
      const ug = id => state.foods[id]?.unitG || 0;
      const cand = [
        { id: 'pb2', unit: 'g', stepG: 12, capG: 36 },
        { id: 'caseina', unit: 'u', stepG: (ug('caseina') || 33) / 2, capG: ug('caseina') || 33 },
        { id: 'avena', unit: 'g', stepG: 10, capG: 120 },
        { id: 'natilla', unit: 'u', stepG: ug('natilla') || 120, capG: natEaten ? 0 : (ug('natilla') || 120) },   // 1 por día: si ya la comés/planeás en otra comida, no se sugiere
        { id: 'kiwi', unit: 'u', stepG: ug('kiwi') || 75, capG: 2 * (ug('kiwi') || 75) }
      ].filter(c => state.foods[c.id]).map(c => ({ ...c, kcal: kc(c.id, c.stepG), n: Math.max(0, Math.floor((c.capG - has(c.id)) / c.stepG + 1e-9)) })).filter(c => c.n > 0);
      const got = {}; let r2 = delta;
      for (;;) {
        const opts = cand.filter(c => (got[c.id] || 0) < c.n && r2 >= 0.5 * c.kcal).sort((a, b) => (got[a.id] || 0) * a.kcal - (got[b.id] || 0) * b.kcal);
        if (!opts.length) break; got[opts[0].id] = (got[opts[0].id] || 0) + 1; r2 -= opts[0].kcal;
      }
      const items = cand.filter(c => got[c.id]).map(c => { const g = got[c.id] * c.stepG, q = c.unit === 'u' ? round(g / (ug(c.id) || 1), 2) : g; return { foodId: c.id, unit: c.unit, from: 0, qty: q, dq: q, kcal: round(kc(c.id, g)), add: true, atLimit: null }; });
      if (!items.length) return null;
      const covered = items.reduce((a, x) => a + x.kcal, 0);
      return { mealId: last.id, delta, dir: 1, projected: round(projected), target: round(dv.target.kcal), items, adds: true, covered: round(covered), remaining: round(delta - covered), mix: true };
    }
    if (state.foods.pb2) { const per = kc('pb2', 12); const n = Math.min(Math.floor(Math.max(0, 36 - has('pb2')) / 12), Math.round(rem / per)); if (n > 0) { add.push({ foodId: 'pb2', unit: 'g', from: 0, qty: 12 * n, dq: 12 * n, kcal: round(kc('pb2', 12 * n)), add: true, atLimit: null }); rem -= kc('pb2', 12 * n); } }
    // 1.5.51: caseína (medias medidas, hasta 1 scoop en total en esa comida) entre el cacahuete y la avena
    if (state.foods.caseina && rem > P.redistTol) { const g = state.foods.caseina.unitG || 33, per = kc('caseina', g / 2); const n = Math.min(Math.floor(Math.max(0, 1 - has('caseina') / g) * 2 + 1e-9), Math.round(rem / per)); if (n > 0) { add.push({ foodId: 'caseina', unit: 'u', from: 0, qty: n / 2, dq: n / 2, kcal: round(kc('caseina', g * n / 2)), add: true, atLimit: null }); rem -= kc('caseina', g * n / 2); } }
    if (state.foods.avena && rem > P.redistTol) { const per = kc('avena', 10); const n = Math.min(Math.floor(Math.max(0, 120 - has('avena')) / 10), Math.round(rem / per)); if (n > 0) { add.push({ foodId: 'avena', unit: 'g', from: 0, qty: 10 * n, dq: 10 * n, kcal: round(kc('avena', 10 * n)), add: true, atLimit: null }); rem -= kc('avena', 10 * n); } }
    if (!add.length) return null;
    const covered = add.reduce((a, x) => a + x.kcal, 0);
    return { mealId: last.id, delta, dir: 1, projected: round(projected), target: round(dv.target.kcal), items: add, adds: true, covered: round(covered), remaining: round(delta - covered) };
  }
  const dir = Math.sign(delta);
  // 1.6.54 (pedido del 15-dic): al SOBRAR, el carbo de la última comida puede bajar hasta 0 (pasos de 10 g),
  // la salsa de tomate baja con la pasta (regla 1:1) y la proteína nunca se toca.
  const sx = sauceOf(last.planned);
  const carbs = last.planned.filter(it => it.role === 'carb' && it.qty > 0).map(it => dir < 0 ? { ...it, min: 0, step: it.unit === 'g' ? 10 : (it.step || 1) } : it);
  const s10 = sx ? itemMacros(state.foods, { ...sx.s, qty: 10 }).kcal : 0;
  // con salsa, cada paso de 10 g de pasta cuesta también 10 g de salsa: se reparte sobre un delta "sin salsa"
  const kP10 = sx ? itemMacros(state.foods, { ...sx.c, qty: 10 }).kcal : 0;
  const delta2 = sx && dir < 0 ? delta * (kP10 / (kP10 + s10)) : delta;
  const r = distribute(state.foods, [{ id: last.id, items: carbs }], delta2, ['carb']);
  const items = carbs.map(it => {
    const ch = r.changes.find(c => c.foodId === it.foodId);
    const qty = ch ? ch.qty : it.qty, dq = round(qty - it.qty, 2);
    const kcal = round(itemMacros(state.foods, { ...it, qty: dq }).kcal);
    const atLimit = dq === 0 ? (dir > 0 && it.qty >= (it.max ?? Infinity) ? 'max' : dir < 0 && it.qty <= (it.min ?? 0) ? 'min' : null) : null;
    return { foodId: it.foodId, unit: it.unit, from: it.qty, qty, dq, kcal, atLimit };
  });
  if (sx) { const pc = items.find(x => x.foodId === sx.c.foodId); if (pc && pc.dq) { const q = Math.max(0, sx.s.qty + pc.dq); items.push({ foodId: sx.s.foodId, unit: sx.s.unit, from: sx.s.qty, qty: q, dq: round(q - sx.s.qty, 2), kcal: round(itemMacros(state.foods, { ...sx.s, qty: q - sx.s.qty }).kcal), atLimit: null, sauce: true }); } }
  const covered = items.reduce((a, x) => a + x.kcal, 0);
  const out = { mealId: last.id, delta, dir, projected: round(projected), target: round(dv.target.kcal), items, covered: round(covered), remaining: round(delta - covered) };
  // Si aun sin carbos te pasás: ¿te falta proteína? → comer igual la parte proteica; si no, se puede saltear.
  if (dir < 0 && out.remaining < -P.redistTol) {
    const isProt = it => it.role !== 'carb' && (state.foods[it.foodId]?.prot || (it.choices && it.unit === 'g')) && it.qty > 0;
    const prot = last.planned.filter(isProt), rest = last.planned.filter(it => it.qty > 0 && !isProt(it) && it.role !== 'carb' && !(sx && it === sx.s));
    const pT = sumItems(state.foods, prot), rT = sumItems(state.foods, rest);
    const projP = (dv.eatenConfirmed.p || 0) + pending.filter(m => m.id !== last.id).reduce((a, m) => a + (m.plannedTot.p || 0), 0);
    const tP = dv.target.p || 0, short = round(tP - projP);
    out.over = { protG: round(pT.p), protKcal: round(pT.kcal), protItems: prot.map(it => ({ foodId: it.foodId, qty: it.qty, unit: it.unit })), restKcal: round(rT.kcal), restItems: rest.map(it => it.foodId),
      proteinShort: short > 0 ? short : 0, eatProtein: short >= 15, overIfProtein: round(dv.eatenConfirmed.kcal + pending.filter(m => m.id !== last.id).reduce((a, m) => a + m.plannedTot.kcal, 0) + pT.kcal - dv.target.kcal) };
  }
  return out;
}

// ---------- peso: tendencia robusta ----------
export function theilSen(points) { // points: [{x: día, y: kg}]
  const s = [];
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++)
    if (points[j].x !== points[i].x) s.push((points[j].y - points[i].y) / (points[j].x - points[i].x));
  if (!s.length) return null; s.sort((a, b) => a - b);
  const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}
export const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
export function dailyWeights(state, from, to) { // media por día dentro de [from,to]
  const by = {};
  for (const w of state.weights) if (w.date >= from && w.date <= to) (by[w.date] ||= []).push(w.kg);
  return Object.entries(by).map(([d, ks]) => ({ date: d, kg: median(ks) })).sort((a, b) => a.date < b.date ? -1 : 1);
}
export function weightTrend(state, endDate, excludeFrom = null) {
  let pts = dailyWeights(state, addDays(endDate, -20), endDate);
  if (pts.length < 10) pts = dailyWeights(state, addDays(endDate, -13), endDate);
  if (excludeFrom) pts = pts.filter(p => !(p.date >= excludeFrom.from && p.date <= excludeFrom.to));
  const xs = pts.map(p => ({ x: diffDays(p.date, endDate), y: p.kg }));
  const slopeDay = theilSen(xs);
  let ewma = null; for (const p of pts) ewma = ewma == null ? p.kg : 0.3 * p.kg + 0.7 * ewma;
  return { n: pts.length, slopeWeek: slopeDay == null ? null : slopeDay * 7, trendKg: ewma, points: pts };
}

// ---------- BMR ----------
export function bmrMifflin(settings, kg, date) {
  if (settings.heightCm == null || !settings.birthDate) return null;
  const age = (toDate(date) - toDate(settings.birthDate)) / (365.25 * 864e5);
  return 10 * kg + 6.25 * settings.heightCm - 5 * age + (settings.sex === 'M' ? 5 : -161);
}

// ---------- revisión semanal: calibración + propuesta ----------
function washoutWindow(state, ws) {
  const P = state.settings.params;
  for (let i = state.versions.length - 1; i > 0; i--) {
    const v = state.versions[i], prev = state.versions[i - 1];
    const dc = Math.abs(mealsTotal(state.foods, v.meals).c - mealsTotal(state.foods, prev.meals).c);
    const end = addDays(v.effectiveFrom, P.washoutDays - 1);
    if (dc > P.washoutCarbG && end >= ws && v.effectiveFrom <= addDays(ws, 6)) return { from: v.effectiveFrom, to: end };
  }
  return null;
}

export function calibrationHistory(state, today) {
  const S = state.settings, P = S.params;
  let tdee = S.tdee0, ci = S.tdeeCi0, weeks = 0, prevDelta = 0; const out = [];
  const wss = Object.keys(state.reviews).sort();
  for (const ws of wss) {
    const days = range(ws, 7).map(d => dayView(state, d, today));
    const closed = days.filter(d => d.hasData);
    const planKcal = days.reduce((a, d) => a + d.target.kcal, 0);
    const confKcal = closed.reduce((a, d) => a + d.target.kcal, 0);
    const coverage = planKcal ? confKcal / planKcal : 0;
    const intake = closed.length ? closed.reduce((a, d) => a + d.actual.kcal, 0) / closed.length : null;
    const weekEnd = addDays(ws, 6);
    const wo = washoutWindow(state, ws);
    const tr = weightTrend(state, weekEnd, wo);
    const weighins = dailyWeights(state, ws, weekEnd).length;
    const phase = phaseAt(S, ws);
    const reasons = [];
    if (closed.length < P.daysClosedMin) reasons.push(`${closed.length}/7 días cerrados (mín. ${P.daysClosedMin})`);
    if (coverage < P.coverageMin) reasons.push(`cobertura ${round(coverage * 100)} % (mín. ${P.coverageMin * 100} %)`);
    if (weighins < P.weighinsMin) reasons.push(`${weighins} pesajes (mín. ${P.weighinsMin})`);
    if (tr.slopeWeek == null) reasons.push('sin tendencia de peso');
    const calibrable = reasons.length === 0;
    const r = { weekStart: ws, phase, closedDays: closed.length, coverage, intake, weighins, slopeWeek: tr.slopeWeek, trendKg: tr.trendKg, washout: wo, calibrable, reasons, tdeePrev: tdee };
    if (calibrable) {
      const kpk = P.kcalPerKg[phase] || 7000;
      const implied = intake + (-tr.slopeWeek) * kpk / 7;
      const fCob = Math.min(1, Math.max(0.25, (coverage - P.coverageMin) / (1 - P.coverageMin)));
      const fPes = Math.min(1, Math.max(0.5, weighins / 7));
      const g = P.gBase * fCob * fPes;
      const d = Math.max(-P.tdeeUpdateCap, Math.min(P.tdeeUpdateCap, g * (implied - tdee)));
      tdee += d; weeks++;
      ci = Math.max(100, 400 / Math.sqrt(1 + weeks));
      Object.assign(r, { implied, gain: g });
    }
    const rv = state.reviews[ws];
    const ratio = rv && rv.whoop7 && rv.whoop30 ? rv.whoop7 / rv.whoop30 : null;
    const ciOut = ratio && Math.abs(ratio - 1) > 0.1 ? ci + 100 : ci;
    Object.assign(r, { tdee: round(tdee), ci: round(ciOut), weeksCalibrated: weeks, whoopRatio: ratio, prevDelta });
    out.push(r);
    const dec = Object.entries(state.decisions).find(([id]) => id === 'w' + ws);
    if (dec && dec[1].decision === 'approved') { const pv = state.versions.find(v => v.proposalId === 'w' + ws); prevDelta = pv ? pv.deltaKcal || 0 : 0; } else prevDelta = 0;
  }
  return out;
}

export function adjustMeals(foods, meals, deltaKcal) {
  const m2 = clone(meals);
  // 1.6.14: primero el par almuerzo/cena (arroz = pasta), de a 10 g cada uno; el resto de carbos solo si sobra > 60 kcal
  let pre = deltaKcal;
  { const eq0 = equalizeCarbs(foods, m2);
    if (eq0) { pre -= eq0.diff; const a = eq0.get('almuerzo'), c = eq0.get('cena');
      // 1.6.49: la salsa de tomate de la cena va en la misma cantidad que la pasta; entra en cada paso de 10 g
      const cenaItems = m2.find(m => m.id === 'cena')?.items || [], sx = sauceOf(cenaItems);
      if (sx) { const d0 = sx.c.qty - sx.s.qty; pre -= d0 * itemMacros(foods, { ...sx.s, qty: 1 }).kcal; sx.s.qty = sx.c.qty; }
      const s10 = sx ? itemMacros(foods, { ...sx.s, qty: 10 }).kcal : 0;
      const k10 = (itemMacros(foods, { ...a, qty: 100 }).kcal + itemMacros(foods, { ...c, qty: 100 }).kcal) / 10 + s10;
      const lo = Math.max(a.min ?? 0, c.min ?? 0), hi = Math.min(a.max ?? 999, c.max ?? 999);
      if (pre > 0) {
        // 1.6.23: al SUBIR se reparte de a 10 g en ronda: avena del pre → dextrosa del intra → arroz+pasta
        const oat = m2.find(m => m.id === 'pre')?.items.find(i => i.foodId === 'avena' && i.qty > 0);
        const dex = m2.find(m => m.id === 'intra')?.items.find(i => i.foodId === 'dextrosa' && i.qty > 0);
        const steps = [oat && { k: itemMacros(foods, { ...oat, qty: 10 }).kcal, go: () => { oat.qty += 10; } },
                       dex && { k: itemMacros(foods, { ...dex, qty: 10 }).kcal, go: () => { dex.qty += 10; } },
                       { k: k10, ok: () => a.qty + 10 <= hi, go: () => { a.qty += 10; c.qty += 10; if (sx) sx.s.qty = c.qty; } }].filter(Boolean);
        for (let r = 0, guard = 0; guard < 60; guard++, r++) { const st = steps[r % steps.length]; if (pre < st.k / 2) { if (steps.every(x => pre < x.k / 2)) break; continue; }
          if (st.ok && !st.ok()) continue; st.go(); pre -= st.k; }
      } else {
        const n = Math.round(pre / k10), x = Math.max(lo, Math.min(hi, a.qty + 10 * n));
        pre -= (x - a.qty) / 10 * k10; a.qty = x; c.qty = x; if (sx) sx.s.qty = x; } } }
  const pairIds = new Set(['almuerzo', 'cena']);
  let r = Math.abs(pre) > 60 ? distribute(foods, m2, pre, ['carb', 'boost'], m => !pairIds.has(m.id)) : { changes: [], remaining: pre };
  const all = [...r.changes]; let remaining = r.remaining; let usedNego = false;
  const apply = chs => { for (const c of chs) { const it = m2.find(m => m.id === c.mealId).items.find(i => i.foodId === c.foodId && i.qty === c.from); if (it) it.qty = c.qty; } };
  apply(r.changes);
  if (remaining > 60) {
    const b = boost(foods, m2.filter(m => m.id === 'post' || m.id === 'merienda'), remaining);
    for (const c of b.changes) { const mm = m2.find(m => m.id === c.mealId); const it = mm.items.find(i => i.foodId === 'pb2'); if (it) it.qty = c.qty; else mm.items.push({ foodId: 'pb2', qty: c.qty, unit: 'g', role: 'boost', min: 0, max: 36, step: 12 }); }
    all.push(...b.changes); remaining = b.remaining;
  }
  if (Math.abs(remaining) > 60) {
    const r2 = distribute(foods, m2, remaining, ['nego']);
    apply(r2.changes); all.push(...r2.changes); remaining = r2.remaining; usedNego = r2.changes.length > 0;
  }
  // 1.6.14: almuerzo y cena con la misma cantidad de carbo (arroz = pasta), conservando sus kcal, en pasos de 10 g
  for (const [mid, fid] of [['pre', 'avena'], ['intra', 'dextrosa']]) { const it = m2.find(m => m.id === mid)?.items.find(i => i.foodId === fid), o = meals.find(m => m.id === mid)?.items.find(i => i.foodId === fid);
    if (it && o && it.qty !== o.qty && !all.some(c => c.mealId === mid && c.foodId === fid)) all.unshift({ mealId: mid, foodId: fid, unit: it.unit, from: o.qty, qty: it.qty }); }
  { const it = sauceOf(m2.find(m => m.id === 'cena')?.items || [])?.s, o = meals.find(m => m.id === 'cena')?.items.find(i => it && i.foodId === it.foodId);
    if (it && o && o.qty !== it.qty) all.unshift({ mealId: 'cena', foodId: it.foodId, unit: it.unit, from: o.qty, qty: it.qty }); }
  for (const id of pairIds) { const it = m2.find(m => m.id === id)?.items.find(i => i.role === 'carb' && i.unit === 'g'); const o = meals.find(m => m.id === id)?.items.find(i => i.role === 'carb' && i.unit === 'g');
    if (it && o && o.qty !== it.qty) all.unshift({ mealId: id, foodId: it.foodId, unit: it.unit, from: o.qty, qty: it.qty }); }
  return { meals: m2, changes: all, remaining: round(remaining), leverExhausted: Math.abs(remaining) > 60, usedNego };
}
// 1.6.49 (pedido del 13-dic): salsa de tomate en proporción 1:1 con la pasta (mismos gramos)
const PASTA_IDS = new Set(['pasta', 'fusilli']), SAUCE_IDS = new Set(['tomate', 'tomateart']);
export function sauceOf(items) {
  const c = items.find(i => i.role === 'carb' && PASTA_IDS.has(i.foodId) && i.qty > 0), sc = items.find(i => SAUCE_IDS.has(i.foodId) && i.qty > 0);
  return c && sc ? { c, s: sc } : null;
}
export function syncSauce(items) { const x = sauceOf(items); if (!x || x.s.qty === x.c.qty) return false; x.s.qty = x.c.qty; return true; }
export function equalizeCarbs(foods, meals) {
  const a = meals.find(m => m.id === 'almuerzo')?.items.find(i => i.role === 'carb' && i.unit === 'g');
  const c = meals.find(m => m.id === 'cena')?.items.find(i => i.role === 'carb' && i.unit === 'g');
  if (!a || !c || !(a.qty > 0) || !(c.qty > 0)) return null;
  const k = it => itemMacros(foods, { ...it, qty: 100 }).kcal / 100;
  const tot = a.qty * k(a) + c.qty * k(c);
  const lo = Math.max(a.min ?? 0, c.min ?? 0), hi = Math.min(a.max ?? 999, c.max ?? 999);
  const x = Math.max(lo, Math.min(hi, Math.round(tot / (k(a) + k(c)) / 10) * 10));
  const diff = x * (k(a) + k(c)) - tot; // kcal que movió el redondeo (positivo = sumó)
  a.qty = x; c.qty = x;
  const r = new Map([['almuerzo', a], ['cena', c]]); r.diff = diff; return r;
}

export function fatStatus(state) {
  const S = state.settings;
  const withFat = state.weights.filter(w => w.fatPct != null);
  const base = S.fatBaseline ?? median(withFat.filter(w => w.date < S.startDate).slice(-8).map(w => w.fatPct));
  const after = withFat.filter(w => w.date >= S.startDate);
  const current = after.length >= 8 ? median(after.slice(-8).map(w => w.fatPct)) : null;
  const delta = base != null && current != null ? current - base : null;
  return { baseline: base, current, delta, n: after.length, exitTriggered: delta != null && delta >= S.exitFatPoints };
}

export function weeklyProposal(state, ws, today) {
  const S = state.settings, P = S.params;
  const hist = calibrationHistory(state, today);
  const h = hist.find(x => x.weekStart === ws); if (!h) return null;
  const nextWs = addDays(ws, 7);
  const v = versionAt(state, today > nextWs ? today : nextWs);
  const cur = mealsTotal(state.foods, v.meals);
  let phase = phaseAt(S, nextWs);
  const fat = fatStatus(state);
  const phaseChange = fat.exitTriggered && phase.startsWith('volumen') ? 'mantenimiento' : null;
  if (phaseChange) phase = phaseChange;
  const goal = h.tdee + (P.phaseDev[phase] ?? 0);
  let delta = goal - cur.kcal; const why = [];
  why.push(`Gasto estimado ${h.tdee} ± ${h.ci} kcal${h.calibrable ? ` (semana ${h.weeksCalibrated} de calibración)` : ''}.`);
  if (h.slopeWeek != null) why.push(`Peso ${h.slopeWeek >= 0 ? '+' : ''}${round(h.slopeWeek, 2)} kg/semana (${h.weighins} pesajes, ${h.closedDays}/7 días cerrados).`);
  if (!h.calibrable) why.push('Semana no calibrable: ' + h.reasons.join('; ') + '.');
  if (phaseChange) why.push(`Grasa Withings +${round(fat.delta, 1)} puntos sobre la base (${round(fat.baseline, 1)} %): se propone pasar a mantenimiento.`);
  let reason = '';
  if (h.weeksCalibrated < P.calibrationWeeksMin && !phaseChange) { delta = 0; reason = `Calibrando (${h.weeksCalibrated}/${P.calibrationWeeksMin} semanas): sin cambio de meta.`; }
  else if (!h.calibrable && !phaseChange) { delta = 0; reason = 'Sin cambio: datos insuficientes esta semana.'; }
  else if (Math.abs(delta) < P.deadband) { reason = `Cambio calculado ${round(delta)} kcal < banda muerta ${P.deadband}: sin cambio.`; delta = 0; }
  else {
    let cap = Math.sign(delta) === Math.sign(h.prevDelta) && h.prevDelta !== 0 ? P.stepCapHyst : P.stepCap;
    // Primer ajuste real (1.5.36): paso más chico, porque una sola semana de peso tiene mucho ruido de agua.
    const anyApplied = state.versions.some(v => v.proposalId && v.deltaKcal);
    if (!anyApplied && P.firstStepCap) cap = Math.min(cap, P.firstStepCap);
    const raw = delta; delta = Math.max(-cap, Math.min(cap, delta));
    reason = `Meta de fase ${round(goal)} kcal (${PHASE_LABEL[phase]} ${P.phaseDev[phase] >= 0 ? '+' : ''}${P.phaseDev[phase]}); vigente ${round(cur.kcal)}; cambio ${round(raw)} → ${round(delta)} (tope ${cap}).`;
  }
  if (cur.kcal + delta < P.kcalFloor) delta = P.kcalFloor - cur.kcal;
  why.push(reason);
  const adj = delta ? adjustMeals(state.foods, v.meals, delta) : { meals: clone(v.meals), changes: [], remaining: 0, leverExhausted: false };
  const after = mealsTotal(state.foods, adj.meals);
  const kg = state.weights.length ? state.weights[state.weights.length - 1].kg : 78;
  const warnings = [];
  if (after.p / kg > P.proteinWarnGkg) warnings.push(`Proteína ${round(after.p / kg, 1)} g/kg (> ${P.proteinWarnGkg}): informativo.`);
  if (after.f / kg < P.fatFloorGkg) warnings.push(`Grasa ${round(after.f / kg, 2)} g/kg bajo el piso ${P.fatFloorGkg}.`);
  if (adj.leverExhausted) warnings.push('Palanca agotada: los carbohidratos y huevos/whey llegaron a su límite; faltan ' + adj.remaining + ' kcal. Decidí vos (cambiar fase o editar el plan).');
  if (adj.usedNego) warnings.push('Se usaron huevos/whey como segunda palanca.');
  return { id: 'w' + ws, weekStart: ws, hist: h, phase, phaseChange, before: cur, after, deltaKcal: round(after.kcal - cur.kcal), changes: adj.changes, meals: adj.meals, why, warnings, calcVersion: CALC_VERSION };
}

// Recalcular ahora (1.6.10, pedido del usuario): ventana móvil de N días (7 o 14) que termina ayer (u hoy si ya está cerrado).
// Incluye todos los días (también los de salida): la ventana de 14 días diluye un día atípico sin ignorarlo.
// Pendiente de masa grasa (Withings) en kg/sem dentro de [start, end]; null con < 6 días con grasa
export function fatSlopeWeek(state, start, end) {
  const pts = Object.entries(state.weights.filter(w => w.fatPct != null && w.date >= start && w.date <= end)
    .reduce((o, w) => ((o[w.date] ||= []).push(w.kg * w.fatPct / 100), o), {})).map(([d, a]) => ({ x: diffDays(d, end), y: median(a) }));
  const fs = pts.length >= 6 ? theilSen(pts) : null;
  return fs == null ? null : fs * 7;
}
// Masa grasa media (kg) de los días con % de grasa dentro de [start, end]; null con < 3 días
export function fatMeanBlock(state, start, end) {
  const by = state.weights.filter(w => w.fatPct != null && w.date >= start && w.date <= end).reduce((o, w) => ((o[w.date] ||= []).push(w.kg * w.fatPct / 100), o), {});
  const v = Object.values(by).map(a => median(a));
  return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
export function rollingProposal(state, today, days = 21, opts = {}) {
  const S = state.settings, P = S.params;
  const end = dayView(state, today, today).close ? today : addDays(today, -1);
  const start = addDays(end, -(days - 1));
  const dvs = range(start, days).map(d => dayView(state, d, today));
  const closed = dvs.filter(d => d.close && d.close.answer !== 'not_logged');
  // 1.6.36: los días cargados sobre todo con extras estimados (comida fuera: extras >= 40 % de las kcal del día) pesan la mitad
  const estW = d => { const ex = d.extras.reduce((s, x) => s + (+x.kcal || 0), 0); return d.actual.kcal > 0 && ex >= 0.4 * d.actual.kcal ? 0.5 : 1; };
  const wSum = closed.reduce((s, d) => s + estW(d), 0), estDays = closed.filter(d => estW(d) < 1).length;
  const intake = closed.length ? closed.reduce((s, d) => s + estW(d) * d.actual.kcal, 0) / wSum : null;
  const pts = dailyWeights(state, start, end);
  // 1.6.12: salto de carbohidratos -> glucógeno/agua. Se detecta el primer día donde la media de 3 días
  // supera en >= washoutCarbG a la media de los 7 días previos, y la pendiente se mide DENTRO de cada tramo
  // (antes / después), así el escalón de agua no se lee como grasa.
  const carbOf = d => { const v = dayView(state, d, today); return v.close && v.close.answer !== 'not_logged' ? v.actual.c : null; };
  const mean = a => { const b = a.filter(x => x != null); return b.length ? b.reduce((s, x) => s + x, 0) / b.length : null; };
  // Se toma el día con mayor salto (media 3 días vs 7 previos). Los pesos desde ese día se corrigen restando
  // el agua/glucógeno estimado: glycoKgPerG kg por g/día de aumento (tope glycoMaxKg), en rampa de 4 días.
  // 1.6.51: se evalúan saltos desde 6 días antes de la ventana, de mayor a menor, y se agrupan por evento (días vecinos).
  // Un evento que terminó de cargar antes de la ventana (4 días o más antes del inicio) no mueve la pendiente y se ignora;
  // cada uno de los demás descuenta su agua con su rampa. Antes solo se miraba el salto mayor: si caía al inicio se
  // descartaba sin mirar otro posterior, y un salto real en los primeros días de la ventana se leía como peso.
  const cands = [];
  for (const d of range(addDays(start, -6), days + 6)) {
    const preA = range(addDays(d, -7), 7).map(carbOf), postA = range(d, 3).map(carbOf);
    if (preA.filter(x => x != null).length < 4 || postA.some(x => x == null)) continue; // 1.6.28: un solo día alto (o días sin registrar) no es un salto sostenido
    const pre = mean(preA), post = mean(postA);
    if (pre != null && post != null && post - pre >= (P.carbJumpG ?? 50)) cands.push({ date: d, pre: round(pre), post: round(post), diff: post - pre });
  }
  cands.sort((a, b) => b.diff - a.diff);
  const jumps = [], seen = [];
  for (const c of cands) {
    if (seen.some(x => Math.abs(diffDays(c.date, x)) <= 6)) continue;
    seen.push(c.date);
    if (c.date < addDays(start, -3)) continue;
    jumps.push({ date: c.date, pre: c.pre, post: c.post, kg: round(Math.min(P.glycoMaxKg ?? 1, c.diff * (P.glycoKgPerG ?? 0.006)), 2) });
  }
  jumps.sort((a, b) => (a.date < b.date ? -1 : 1));
  const jump = jumps.length ? jumps.reduce((a, b) => (b.kg > a.kg ? b : a)) : null; // el mayor, para mostrar
  const adjKg = p => p.kg - jumps.reduce((s, j) => s + (p.date < j.date ? 0 : j.kg * Math.min(1, (diffDays(p.date, j.date) + 1) / 4)), 0);
  const sd = theilSen(pts.map(p => ({ x: diffDays(p.date, end), y: adjKg(p) })));
  const slopeWeek = sd == null ? null : sd * 7;
  // Grasa (Withings): pendiente de masa grasa en kg/sem dentro de la ventana
  const fatWeek = fatSlopeWeek(state, start, end);
  const hist = calibrationHistory(state, today);
  // 1.6.12: se parte del último gasto calibrado (antes ignoraba la calibración que solapaba con la ventana)
  // 1.6.25: el gasto de partida se encadena con la ventana móvil de 7 días antes (hasta 4 semanas atrás);
  // antes quedaba fijo en la última revisión semanal y no aprendía.
  const depth = opts.depth || 0;
  let tdee0 = hist.length ? hist.at(-1).tdee : P.tdee0;
  if (depth < 4) { const pr = rollingProposal(state, addDays(end, -7), days, { ...opts, depth: depth + 1, noPersist: true, noCross: true }); if (pr.hist.calibrable) tdee0 = pr.hist.tdee; }
  const phase = phaseAt(S, today), kpk = P.kcalPerKg[phase] || 7000;
  const minClosed = Math.ceil(days * P.daysClosedMin / 7), minW = Math.ceil(days * P.weighinsMin / 7);
  const reasons = [];
  if (closed.length < minClosed) reasons.push(`${closed.length}/${days} días cerrados (mín. ${minClosed})`);
  if (pts.length < minW) reasons.push(`${pts.length} días con pesaje (mín. ${minW})`);
  if (slopeWeek == null || intake == null) reasons.push('sin tendencia de peso o ingesta');
  const ok = reasons.length === 0;
  let tdee = tdee0, implied = null, persist = false;
  if (ok) {
    implied = intake + (-slopeWeek) * kpk / 7;
    // 1.6.25: aprende más rápido. Con 21 días se confía 85 % en el dato; si la ventana anterior (7 días antes)
    // también daba el gasto del mismo lado (> 100 kcal), se confía 100 %. Tope de corrección 350 kcal.
    let g = Math.min(1, closed.length / days) * Math.min(1, pts.length / (days * 4 / 7)) * (days >= 21 ? 0.85 : days >= 14 ? 0.7 : 0.5); // 4 pesajes/semana ya es cobertura completa
    if (!opts.noPersist && Math.abs(implied - tdee0) > 100) {
      const prev = rollingProposal(state, addDays(end, -7), days, { noPersist: true, noCross: true }).hist;
      if (prev.calibrable && prev.implied != null && Math.sign(prev.implied - tdee0) === Math.sign(implied - tdee0) && Math.abs(prev.implied - tdee0) > 100) { g = 1; persist = true; }
    }
    const capT = Math.max(P.tdeeUpdateCap, 350);
    tdee = round(tdee0 + Math.max(-capT, Math.min(capT, Math.min(1, g) * (implied - tdee0))));
  }
  const v = versionAt(state, today), cur = mealsTotal(state.foods, v.meals);
  // 1.6.36: en los primeros 7 días de una fase nueva la meta parte del gasto de 14 días (más reciente) y el paso se limita a 100
  const phaseFrom = (S.phases || []).filter(x => x.from <= today).map(x => x.from).sort().at(-1);
  const newPhase = !opts.noCross && days >= 21 && phaseFrom && phaseFrom > start && diffDays(today, phaseFrom) < 7;
  let r14 = null; const get14 = () => (r14 ||= rollingProposal(state, today, 14, { noCross: true }));
  let tdeeGoal = tdee;
  if (ok && newPhase && get14().hist.calibrable) tdeeGoal = get14().hist.tdee;
  const goal = tdeeGoal + (P.phaseDev[phase] ?? 0);
  let delta = goal - cur.kcal, reason = '';
  const rawDelta = ok ? round(delta) : null;
  const why = [`Últimos ${days} días (${start} → ${end}): ${closed.length} cerrados, ${pts.length} con pesaje.`];
  if (intake != null) why.push(`Comiste ${round(intake)} kcal/día${estDays ? ` (${estDays} ${estDays === 1 ? "día" : "días"} con comida estimada ${estDays === 1 ? "pesa" : "pesan"} la mitad)` : ''}; peso ${slopeWeek == null ? '—' : (slopeWeek >= 0 ? '+' : '') + round(slopeWeek, 2) + ' kg/sem'}.`);
  for (const j of jumps) why.push(`Subiste carbos el ${j.date} (${j.pre} → ${j.post} g/día): se descuentan ~${j.kg} kg de agua/glucógeno.`);
  if (ok) why.push(`Gasto según estos datos ${round(implied)}; la app pasa de ${round(tdee0)} a ${tdee} kcal${persist ? ' (dato repetido 2 ventanas seguidas: se toma completo)' : ''}.`);
  if (fatWeek != null) why.push(`Masa grasa (Withings): ${fatWeek >= 0 ? '+' : ''}${round(fatWeek, 2)} kg/sem.`);
  if (!ok) { delta = 0; reason = 'Sin cambio: ' + reasons.join('; ') + '.'; }
  else if (days < 14) { reason = `Estimado con ${days} días (meta ${round(goal)}, cambio ${round(delta)}): con menos de 14 días no se propone cambio.`; delta = 0; }
  else if (Math.abs(delta) < Math.min(P.deadband, 60)) { reason = `Cambio calculado ${round(delta)} kcal < banda muerta ${Math.min(P.deadband, 60)}: sin cambio.`; delta = 0; } // 1.6.25: con pasos de 10 g la banda baja a 60
  else {
    let cap = delta > 0 ? Math.max(P.stepCap, 250) : P.stepCap; const anyApplied = state.versions.some(x => x.proposalId && x.deltaKcal);
    if (!anyApplied && P.firstStepCap) cap = Math.min(cap, P.firstStepCap);
    const raw = delta; delta = Math.max(-cap, Math.min(cap, delta));
    if (newPhase) { cap = Math.min(cap, 100); delta = Math.max(-cap, Math.min(cap, raw)); }
    reason = `Meta de fase ${round(goal)} kcal (${PHASE_LABEL[phase]} ${P.phaseDev[phase] >= 0 ? '+' : ''}${P.phaseDev[phase]}); vigente ${round(cur.kcal)}; cambio ${round(raw)} → ${round(delta)} (tope ${cap}).`;
    if (newPhase) reason += ` Fase nueva desde el ${phaseFrom}: meta con el gasto de 14 días (${round(tdeeGoal)}) y paso máximo 100.`;
    // 1.6.36: 14 y 21 días deben coincidir en el sentido; si se contradicen es ruido → mantener
    if (!opts.noCross && days >= 21 && get14().hist.calibrable && get14().hist.rawDelta != null && Math.sign(get14().hist.rawDelta) !== Math.sign(raw)) {
      reason += ` Con 14 días el cambio sería ${get14().hist.rawDelta >= 0 ? '+' : ''}${get14().hist.rawDelta}: las ventanas no coinciden → mantener.`; delta = 0;
    }
  }
  // Freno por grasa: si la masa grasa sube > fatBrakeKgWk, como mínimo -100
  const brake = P.fatBrakeKgWk ?? 0.15;
  // 1.6.36: el freno exige dos subidas semanales seguidas de la masa grasa media (bloques de 7 días sin solapar);
  // una pendiente de 21 días se dispara con un solo escalón de bioimpedancia (agua/glucógeno)
  const fatBlocks = [14, 7, 0].map(k => fatMeanBlock(state, addDays(end, -k - 6), addDays(end, -k)));
  const fatSteps = fatBlocks.every(x => x != null) ? [round(fatBlocks[1] - fatBlocks[0], 2), round(fatBlocks[2] - fatBlocks[1], 2)] : null;
  const fatPrev = fatSteps;
  if (ok && days >= 14 && fatSteps) {
    if (fatSteps[0] > brake && fatSteps[1] > brake) { if (delta > -100) { delta = -100; reason += ` Freno por grasa: la masa grasa media subió ${fatSteps[0]} y ${fatSteps[1]} kg en las dos últimas semanas (> ${brake}) → -100.`; } }
    else if (fatWeek != null && fatWeek > brake) reason += ` Grasa: pendiente ${round(fatWeek, 2)} kg/sem, pero por semana ${fatSteps[0] >= 0 ? '+' : ''}${fatSteps[0]} y ${fatSteps[1] >= 0 ? '+' : ''}${fatSteps[1]} kg: no son dos subidas seguidas, sin freno.`;
  }
  const lastRec = state.versions.filter(x => x.proposalId && String(x.proposalId).startsWith('r') && x.effectiveFrom <= today).map(x => x.effectiveFrom).sort().at(-1);
  if (delta && lastRec && diffDays(today, lastRec) < 3) { reason += ` Último cambio aplicado el ${lastRec}: se espera 3 días entre cambios (desde ${addDays(lastRec, 3)}).`; delta = 0; }
  if (cur.kcal + delta < P.kcalFloor) delta = P.kcalFloor - cur.kcal;
  why.push(reason);
  const adj = delta ? adjustMeals(state.foods, v.meals, delta) : { meals: clone(v.meals), changes: [], remaining: 0, leverExhausted: false };
  const after = mealsTotal(state.foods, adj.meals);
  const kg = state.weights.length ? state.weights[state.weights.length - 1].kg : 78;
  const warnings = [];
  if (after.p / kg > P.proteinWarnGkg) warnings.push(`Proteína ${round(after.p / kg, 1)} g/kg (> ${P.proteinWarnGkg}): informativo.`);
  if (adj.leverExhausted) warnings.push('Palanca agotada: faltan ' + adj.remaining + ' kcal.');
  return { id: 'r' + today + '-' + days + '~' + round(after.kcal - cur.kcal), rolling: days, weekStart: start, hist: { tdee, tdeePrev: tdee0, persist, implied, intake, slopeWeek, fatWeek, fatPrev, carbJump: jump, closedDays: closed.length, estDays, weighins: pts.length, calibrable: ok, rawDelta }, phase, phaseChange: null, before: cur, after, deltaKcal: round(after.kcal - cur.kcal), changes: adj.changes, meals: adj.meals, why, warnings, calcVersion: CALC_VERSION };
}

// Estimado en vivo (1.5.36): la propuesta que daría la revisión de la semana en curso con los datos de hoy.
// No emite eventos: simula un REVIEW sobre una copia del estado.
export function liveProposal(state, today) {
  const ws = weekStart(today);
  const st = { ...state, reviews: { ...state.reviews, [ws]: state.reviews[ws] || { weekStart: ws, live: true } } };
  return weeklyProposal(st, ws, today);
}

// ---------- export para IA ----------
export function exportForAI(state, today) {
  const S = state.settings; const lines = [];
  const days = []; for (let d = S.startDate; d <= today; d = addDays(d, 1)) days.push(dayView(state, d, today));
  const csvDays = ['fecha,estado_dia,meta_kcal,real_kcal,prot_g,carb_g,grasa_g,comidas_omitidas,extras_kcal']
    .concat(days.map(d => [d.date, d.close ? d.close.answer : 'abierto', round(d.target.kcal), round(d.actual.kcal), round(d.actual.p), round(d.actual.c), round(d.actual.f), d.meals.filter(m => m.status === 'skipped').map(m => m.id).join('|'), round(d.extras.reduce((a, x) => a + x.kcal, 0))].join(',')));
  const csvW = ['fecha,peso_kg,grasa_pct,fuente'].concat(state.weights.map(w => [w.date, w.kg, w.fatPct ?? '', w.source].join(',')));
  const hist = calibrationHistory(state, today);
  const csvH = ['semana,fase,dias_cerrados,cobertura,ingesta_media,pendiente_kg_sem,pesajes,tdee_est,ic,whoop_7d_30d'].concat(hist.map(h => [h.weekStart, h.phase, h.closedDays, round(h.coverage, 2), h.intake == null ? '' : round(h.intake), h.slopeWeek == null ? '' : round(h.slopeWeek, 2), h.weighins, h.tdee, h.ci, h.whoopRatio == null ? '' : round(h.whoopRatio, 2)].join(',')));
  const v = versionAt(state, today); const tot = mealsTotal(state.foods, v.meals);
  const fat = fatStatus(state);
  const plan = v.meals.map(m => `- ${m.name}: ` + m.items.filter(it => it.qty > 0).map(it => `${it.qty}${it.unit === 'u' ? ' ' + (state.foods[it.foodId].unitName || 'u') : ' g'} ${state.foods[it.foodId].name}`).join(', ')).join('\n');
  const prompt = `Sos mi analista de nutrición deportiva. Abajo van los datos de mi app NutriciOS (motor ${CALC_VERSION}).
Contexto: hombre${S.heightCm ? `, ${S.heightCm} cm` : ''}, fase actual ${PHASE_LABEL[phaseAt(S, today)]}. Calendario de fases: ${S.phases.map(p => p.from + ' ' + PHASE_LABEL[p.phase]).join(' → ')}.
Reglas de mi app: el gasto se estima con ingesta confirmada + tendencia de peso (WHOOP solo como contexto); la grasa de Withings solo decide la fase (límite de salida +${S.exitFatPoints} puntos); la proteína de carnes/pescado/pollo es fija; la palanca son carbohidratos y luego huevos/whey; cambios semanales de ±${S.params.stepCap} kcal con banda muerta de ${S.params.deadband}.
Plan vigente (${round(tot.kcal)} kcal, P ${round(tot.p)} / C ${round(tot.c)} / G ${round(tot.f)}):
${plan}
Grasa Withings: base ${fat.baseline == null ? 's/d' : round(fat.baseline, 1) + ' %'}, actual ${fat.current == null ? 's/d' : round(fat.current, 1) + ' %'}.

Decime, con números: (1) si mi tendencia de peso es coherente con la fase; (2) si la estimación de gasto es razonable o está sesgada por días no confirmados; (3) dónde ajustar concretamente (qué ingrediente, cuántos gramos) y por qué; (4) qué dato me falta registrar mejor. Distinguí hechos de supuestos.`;
  return { prompt, csvDays: csvDays.join('\n'), csvWeights: csvW.join('\n'), csvWeeks: csvH.join('\n'),
    text: `${prompt}\n\n### Días\n${csvDays.join('\n')}\n\n### Pesos\n${csvW.join('\n')}\n\n### Semanas\n${csvH.join('\n')}\n` };
}

// ---------- preview de la semana en curso (datos parciales, no calibra) ----------
export function weekPreview(state, today) {
  const S = state.settings, P = S.params;
  const ws = weekStart(today); const days = range(ws, 7);
  const rows = days.map(d => {
    const dv = dayView(state, d, today); const w = dailyWeights(state, d, d)[0];
    return { date: d, future: d > today, closed: dv.hasData, unknown: dv.unknown, eaten: d === today ? dv.eatenConfirmed.kcal : (dv.hasData ? dv.actual.kcal : null), target: dv.target.kcal, kg: w ? w.kg : null };
  });
  const closed = rows.filter(r => r.closed);
  const intake = closed.length ? closed.reduce((a, r) => a + r.eaten, 0) / closed.length : null;
  const tr = weightTrend(state, today);
  const hist = calibrationHistory(state, today);
  const tdeeNow = hist.length ? hist.at(-1).tdee : S.tdee0;
  const phase = phaseAt(S, today);
  const kpk = P.kcalPerKg[phase] || 7000;
  const implied = intake != null && tr.slopeWeek != null ? intake - tr.slopeWeek * kpk / 7 : null;
  const plan = mealsTotal(state.foods, versionAt(state, today).meals).kcal;
  const goalNext = tdeeNow + (P.phaseDev[phaseAt(S, addDays(ws, 7))] ?? 0);
  return { weekStart: ws, rows, closedDays: closed.length, weighins: rows.filter(r => r.kg != null).length, intake, slopeWeek: tr.slopeWeek, trendKg: tr.trendKg, tdeeNow, implied, plan, goalNext, phase,
    ready: { days: closed.length >= P.daysClosedMin, weighins: rows.filter(r => r.kg != null).length >= P.weighinsMin } };
}

// ---------- 1.6.16: pre-entreno en versión panqueques ----------
// Reemplaza el scoop de caseína por huevos enteros de igual proteína; avena = 20 g por huevo con tope en la del plan;
// mermelada 60 g. Devuelve los ítems nuevos.
export const PANCAKE = { oatPerEgg: 20, jamG: 60, jamId: 'mermfresa' };
export function pancakeItems(foods, planItems, curItems, eggs = null) {
  const cas = planItems.find(i => i.foodId === 'caseina'); const plOat = planItems.find(i => i.foodId === 'avena');
  const pEgg = itemMacros(foods, { foodId: 'huevo', qty: 1, unit: 'u' }).p;
  const pCas = cas ? itemMacros(foods, { ...cas, qty: cas.qty || 1 }).p : 24;
  const n = eggs ?? Math.max(1, Math.round(pCas / pEgg));
  const oatMax = plOat ? plOat.qty : 80;
  const items = curItems.filter(i => i.foodId !== 'caseina' && i.foodId !== 'pb2' && i.qty > 0) // el PB2 va solo con el batido.map(i => ({ ...i }));
  const set = (fid, qty, unit) => { const it = items.find(i => i.foodId === fid); if (it) it.qty = qty; else items.push({ foodId: fid, qty, unit, role: 'extra' }); };
  set('huevo', n, 'u'); set('avena', Math.min(oatMax, PANCAKE.oatPerEgg * n), 'g');
  if (!items.some(i => /^merm/.test(i.foodId))) set(PANCAKE.jamId, PANCAKE.jamG, 'g');
  return items;
}
// Compensa en la cena el exceso de kcal bajando solo el carbo (pasta), pasos de 10 g, mínimo 40 g. La proteína no se toca.
export function compensateDinner(foods, dinnerItems, extraKcal) {
  const items = dinnerItems.map(i => ({ ...i })); let rem = extraKcal; if (rem <= 0) return { items, removed: 0 };
  const prot = items.find(i => i.unit === 'g' && i.choices && i.role !== 'carb' && i.qty > 0);
  const carb = items.find(i => i.role === 'carb' && i.qty > 0);
  const k10 = it => itemMacros(foods, { ...it, qty: 10 }).kcal;
  const sx = sauceOf(items), kk = it => k10(it) + (sx && it === sx.c ? k10(sx.s) : 0); // 1.6.49: la salsa baja con la pasta
  for (const [it, min] of [[carb, 40]]) { if (!it) continue; // la proteína es fija: solo se mueve el carbo
    while (rem > kk(it) / 2 && it.qty - 10 >= min) { rem -= kk(it); it.qty -= 10; if (sx && it === sx.c) sx.s.qty = it.qty; } }
  return { items, removed: round(extraKcal - rem) };
}

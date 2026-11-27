/* =========================================================
   SDBeauty Club — Única fuente de verdad del sitio
   Edita aquí datos del negocio, categorías y servicios.
   Precios tomados del catálogo PDF (revisar los marcados ⚠ en el README).
   ========================================================= */

const BUSINESS = {
  name: "SDBeauty Club",
  tagline: "Tu piel, en manos expertas",
  url: "https://sdbeautyclub.vercel.app",           // ⚠ cambia por tu dominio final
  whatsapp: "593995390270",
  phoneDisplay: "099 539 0270",
  email: "sdbeautyclub01@gmail.com",
  address: "Vancouver y Vilcabamba (parada 8, subiendo la gasolinera Petrocomercial), Calderón, Quito",
  mapsEmbed: "https://www.google.com/maps?q=Vancouver+y+Vilcabamba,+Calder%C3%B3n,+Quito,+Ecuador&output=embed",
  mapsLink: "https://maps.app.goo.gl/bm7FjYjTgoBGReJ67",
  calendarLink: "https://calendar.app.google/LJvTEPG62MyncKcFA",
  hours: "Lun–Vie 9:00–18:00 · Sáb 9:00–15:00",
  hoursSchema: ["Mo-Fr 09:00-18:00", "Sa 09:00-15:00"],
  social: {
    instagram: "https://www.instagram.com/sdbeautyclub",
    facebook: "https://www.facebook.com/sdbeautyclub",
    tiktok: "https://www.tiktok.com/@sdbeautyclub"
  },
  specialist: {
    name: "Samira Franco y Doménica Franco",
    title: "Cosmetólogas · Especialistas en piel y estética corporal",
    bio: "Cada protocolo empieza escuchándote. Combino aparatología de última generación con activos de alta calidad para diseñar tratamientos a la medida de tu piel y tus objetivos, siempre con resultados naturales y progresivos.",
    photo: "img/especialista.webp"
  },
  promo: "Las valoraciones para cualquier tratamiento son gratuitas. Todos los tratamientos son personalizados según tus objetivos."
};

/* Backend (Supabase). Settings → API en tu proyecto.
   La anon key es pública por diseño: la seguridad la dan las políticas RLS de supabase.sql. */
const SUPABASE = {
  url: "https://vpacpsrkdqsjhxgjyovr.supabase.co",
  anonKey: "sb_publishable_xaRFwYKOB9suhAAn3mA8xA_betB2ayR"
};
const SUPABASE_READY = !SUPABASE.url.includes("[[");

/* Convierte "099 539 0270" o "0995390270" a "593995390270" para wa.me */
function waNumber(phone) {
  let digits = String(phone).replace(/\D/g, "");
  if (digits.startsWith("593")) return digits;
  if (digits.startsWith("0")) digits = digits.slice(1);
  return "593" + digits;
}

const CATEGORIES = [
  { id: "limpiezas",        name: "Limpiezas faciales",         short: "Limpiezas",        image: "img/limpieza-facial.webp", intro: "Protocolos personalizados para una piel limpia, luminosa y lista para absorber mejor tus productos en casa." },
  { id: "acne",             name: "Acné y cicatrices",          short: "Acné",             image: "img/acne.webp",            intro: "Controlamos el sebo, calmamos la inflamación y trabajamos la textura de las marcas que deja el acné." },
  { id: "manchas",          name: "Manchas y melasma",          short: "Manchas",          image: "img/peeling-melasma.webp", intro: "Recuperamos la barrera de la piel y despigmentamos de forma progresiva y segura." },
  { id: "rejuvenecimiento", name: "Rejuvenecimiento facial",    short: "Rejuvenecimiento", image: "img/glass-skin.webp",      intro: "Activos regenerativos que estimulan colágeno y elastina para una piel firme, hidratada y radiante." },
  { id: "corporales",       name: "Tratamientos corporales",    short: "Corporales",       image: "img/drenaje.webp",         intro: "Reducción de medidas, celulitis, estrías y bienestar, con planes adaptados a tus objetivos." },
  { id: "laser",            name: "Depilación láser",           short: "Láser",            image: "img/laser-mujeres.webp", intro: "Láser de 4 diodos para mujeres y hombres. Desde la primera sesión el vello disminuye entre un 20 % y 30 %." }
];

/* Íconos de línea (SVG inline) — se referencian por nombre en cada servicio */
const ICONS = {
  face:    '<path d="M12 3c-4 0-7 3-7 7.5 0 3.3 1.6 6 4 7.6V21h6v-2.9c2.4-1.6 4-4.3 4-7.6C19 6 16 3 12 3z"/><path d="M9 11h.01M15 11h.01M9.5 15c1.4 1 3.6 1 5 0"/>',
  drop:    '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>',
  needle:  '<path d="M4 20l5-5M8 16l8.5-8.5 3 3L11 19z"/><path d="M14 6l4 4M17 3l4 4"/>',
  sun:     '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  leaf:    '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19c3-4 6-7 10-9"/>',
  body:    '<circle cx="12" cy="4.5" r="2"/><path d="M8 9h8l-1 6h-2l-1 6-1-6H9z"/>',
  hands:   '<path d="M7 11V6a1.5 1.5 0 0 1 3 0v5M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-2.7L3.5 14a1.5 1.5 0 0 1 2.5-1.7L7 14"/>',
  wave:    '<path d="M3 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
  laser:   '<path d="M4 20L14 10"/><path d="M14 10l2-6 4 4-6 2z"/><path d="M6 8l1-2M3 12l2-.5M10 4l.5-2"/>',
  star:    '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  shield:  '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  chip:    '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  user:    '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  heart:   '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  home:    '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>'
};

const DIFFERENTIATORS = [
  { icon: "shield", title: "Procedimientos especializados", text: "Protocolos diseñados para cada tipo de piel y cada objetivo. Nada de tratamientos genéricos: primero valoramos, luego tratamos." },
  { icon: "chip",   title: "Equipos de última tecnología",  text: "Contamos con aparatología moderna para cada tipo de tratamiento y necesidad, en el rostro y en el cuerpo. Equipos actuales, seguros y en óptimas condiciones para cuidar de ti." },
  { icon: "user",   title: "Personal capacitado",           text: "Formación constante en cosmetología y estética para aplicar técnicas actualizadas con criterio profesional." },
  { icon: "heart",  title: "Atención personalizada",        text: "Te acompañamos antes, durante y después de cada sesión, con recomendaciones para potenciar tus resultados en casa." },
  { icon: "home",   title: "Ambiente confortable",          text: "Un espacio cálido, limpio y tranquilo, pensado para que cada cita sea también un momento de descanso." }
];

/* Cada servicio:
   slug, category, name, icon, image, shortDesc, benefits[], includes[],
   duration?, sessions?, priceFrom?, prices? [{label, value}], note?,
   beforeAfter? {before, after}, featured */
const SERVICES = [
  /* ---------- LIMPIEZAS ---------- */
  {
    slug: "limpieza-facial-profunda", category: "limpiezas", name: "Limpieza facial profunda", icon: "face",
    image: "img/pieles-maduras.webp", featured: true,
    shortDesc: "Desobstruye poros y deja la piel luminosa y suave. Ideal para pieles sin acné activo.",
    benefits: ["Poros más limpios y menos visibles", "Piel más luminosa y suave al tacto", "Mejor absorción de tus productos en casa", "Textura más uniforme", "Sensación de frescura inmediata"],
    includes: ["Valoración de tu tipo de piel", "Doble higienización", "Exfoliación", "Peeling ultrasónico", "Mascarilla según necesidad", "Hidratación y protección solar"],
    duration: "1 h 30 min", priceFrom: 25
  },
  {
    slug: "limpieza-pieles-maduras", category: "limpiezas", name: "Limpieza facial para pieles maduras", icon: "sparkle",
    image: "img/limpieza-facial.webp", featured: false,
    shortDesc: "Limpieza profunda + diatermia para estimular colágeno con efecto lifting.",
    benefits: ["Estimula colágeno y elastina", "Efecto tensor y lifting visible", "Piel más firme y luminosa", "Hidratación profunda", "Mejora la textura de la piel"],
    includes: ["Higienización y exfoliación", "Extracción suave", "Diatermia (radiofrecuencia facial)", "Masaje facial reafirmante", "Mascarilla nutritiva", "Hidratación y protección solar"],
    duration: "1 h 45 min", priceFrom: 35
  },
  {
    slug: "dermaplaning", category: "limpiezas", name: "Dermaplaning", icon: "leaf",
    image: "img/dermaplaning.webp", featured: false,
    shortDesc: "Exfoliación mecánica que retira células muertas y vello fino. Se suma a cualquier tratamiento.",
    benefits: ["Remueve células muertas y vello fino", "Maquillaje que se asienta mejor", "Piel visiblemente más lisa", "Potencia la absorción de activos"],
    includes: ["Preparación y limpieza de la piel", "Exfoliación con bisturí especializado", "Calmante e hidratación"],
    note: "Se añade como extra a cualquier tratamiento facial.", priceFrom: 5
  },

  /* ---------- ACNÉ Y CICATRICES ---------- */
  {
    slug: "higiene-quimica-descongestiva", category: "acne", name: "Higiene química facial descongestiva", icon: "drop",
    image: "img/higiene-quimica.webp", featured: true,
    shortDesc: "Limpia a profundidad, controla el sebo y calma brotes inflamatorios sin agredir la piel.",
    benefits: ["Desobstruye poros a profundidad", "Calma la inflamación y el enrojecimiento", "Controla el exceso de grasa y la bacteria del acné", "Reduce brotes con constancia", "Piel más equilibrada"],
    includes: ["Valoración del grado de acné", "Higienización y exfoliación química suave", "Extracción profesional", "Activos descongestivos y antibacterianos", "Mascarilla seborreguladora y calmante", "Hidratación y protección solar"],
    duration: "1 h 45 min", priceFrom: 35
  },
  {
    slug: "peeling-quimico-acne", category: "acne", name: "Peeling químico para acné", icon: "sparkle",
    image: "img/peeling-acne.webp", featured: false,
    shortDesc: "Exfolia, regula el sebo y atenúa manchas o marcas post-acné para renovar la piel.",
    benefits: ["Destapa poros y reduce comedones", "Regula la producción de sebo", "Atenúa la hiperpigmentación post-inflamatoria", "Acelera el recambio celular y mejora la textura"],
    includes: ["Valoración y desengrase de la piel", "Aplicación de ácidos seleccionados", "Neutralización", "Mascarilla calmante", "Protección solar e indicaciones en casa"],
    duration: "1 h 30 min", priceFrom: 38
  },
  {
    slug: "microneedling-cicatrices", category: "acne", name: "Microneedling para cicatrices de acné", icon: "needle",
    image: "img/microneedling-cicatrices.webp", featured: true,
    beforeAfter: null,
    shortDesc: "Inducción de colágeno con microagujas para mejorar cicatrices atróficas o pigmentadas.",
    benefits: ["Estimula colágeno de forma natural", "Mejora cicatrices atróficas (hundidas)", "Atenúa marcas pigmentadas", "Afina la textura de la piel", "Resultados progresivos sesión a sesión"],
    includes: ["Valoración de cicatrices", "Higienización", "Microneedling con dermapen", "Activos regeneradores", "Mascarilla calmante y protección solar"],
    duration: "2 horas", priceFrom: 45
  },

  /* ---------- MANCHAS Y MELASMA ---------- */
  {
    slug: "control-melasma", category: "manchas", name: "Tratamiento control de melasma", icon: "shield",
    image: "img/peeling-melasma.webp", featured: true,
    beforeAfter: { before: "img/melasma-antes.webp", after: "img/melasma-despues.webp" },
    shortDesc: "Terapia descongestiva que recupera la barrera e hidrata para que la piel responda mejor.",
    benefits: ["Recupera la barrera cutánea", "Hidratación profunda", "Prepara la piel para despigmentar", "Reduce sensibilidad y enrojecimiento", "Tono más uniforme con constancia"],
    includes: ["Valoración del tipo de melasma", "Higienización suave", "Activos reparadores y despigmentantes", "Mascarilla descongestiva", "Protocolo de fotoprotección"],
    duration: "1 h 30 min", priceFrom: 45
  },
  {
    slug: "microneedling-melasma", category: "manchas", name: "Microneedling para melasma", icon: "needle",
    image: "img/microneedling-melasma.webp", featured: false,
    shortDesc: "Introduce activos despigmentantes para frenar la producción de melanina.",
    benefits: ["Mayor penetración de activos", "Ayuda a frenar la melanogénesis", "Unifica el tono", "Mejora la textura"],
    includes: ["Higienización", "Microneedling superficial", "Cóctel despigmentante", "Luz LED y protección solar"],
    duration: "1 h 45 min", priceFrom: 38
  },
  {
    slug: "peeling-melasma", category: "manchas", name: "Peeling para melasma", icon: "sun",
    image: "img/peeling-melasma.webp", featured: false,
    beforeAfter: { before: "img/melasma-antes.webp", after: "img/melasma-despues.webp" },
    shortDesc: "Exfolia las capas pigmentadas, mejora la textura y atenúa el melasma.",
    benefits: ["Atenúa manchas de forma progresiva", "Mejora la textura", "Piel más luminosa", "Potencia tu rutina despigmentante en casa"],
    includes: ["Preparación de la piel", "Peeling despigmentante", "Neutralización", "Mascarilla calmante", "Protección solar"],
    duration: "1 h 30 min", priceFrom: 45
  },

  /* ---------- REJUVENECIMIENTO ---------- */
  {
    slug: "exosomas", category: "rejuvenecimiento", name: "Exosomas", icon: "sparkle",
    image: "img/exosomas.webp", featured: true,
    shortDesc: "Regeneración profunda: reparan tejidos, inducen colágeno y reducen la inflamación.",
    benefits: ["Estimula colágeno y elastina", "Acelera la reparación de la piel", "Reduce la inflamación", "Mejora firmeza y luminosidad", "Ideal tras procedimientos o en pieles cansadas"],
    includes: ["Higienización", "Microneedling o vehiculización", "Aplicación de exosomas", "Mascarilla regeneradora", "Protección solar"],
    duration: "1 h 30 min", priceFrom: 45,
    note: "También disponible en paquete de 4 sesiones por $171."
  },
  {
    slug: "glass-skin", category: "rejuvenecimiento", name: "Glass Skin con PDRN de salmón", icon: "drop",
    image: "img/glass-skin.webp", featured: true,
    shortDesc: "Facial con PDRN que aporta soporte estructural, hidrata y deja efecto piel de cristal.",
    benefits: ["Hidratación intensa", "Efecto piel de cristal", "Repara y fortalece el tejido", "Estimula la producción de colágeno", "Luminosidad inmediata"],
    includes: ["Higienización y exfoliación", "Vehiculización de PDRN", "Masaje facial", "Mascarilla hidratante", "Protección solar"],
    duration: "1 h 45 min", priceFrom: 40
  },
  {
    slug: "mesoterapia-facial", category: "rejuvenecimiento", name: "Mesoterapia facial", icon: "needle",
    image: "img/mesoterapia.webp", featured: false,
    shortDesc: "Activos elegidos según tu piel, incluido PRP. Ideal para flacidez facial.",
    benefits: ["Mejora la flacidez", "Hidrata y nutre en profundidad", "Activos personalizados", "Opción con plasma rico en plaquetas (PRP)", "Piel más firme y descansada"],
    includes: ["Valoración", "Higienización", "Mesoterapia con activos seleccionados", "Luz LED y protección solar"],
    duration: "1 h 30 min", priceFrom: 45
  },

  /* ---------- CORPORALES ---------- */
  {
    slug: "drenaje-linfatico-brasileno", category: "corporales", name: "Drenaje linfático brasileño + aparatología", icon: "hands",
    image: "img/drenaje.webp", featured: true,
    shortDesc: "Desinflama el abdomen, elimina retención de líquidos y moldea la figura desde la primera sesión.",
    benefits: ["Desinflama el abdomen", "Elimina retención de líquidos", "Moldea la silueta", "Resultados visibles en la misma sesión", "Sensación de ligereza"],
    includes: ["Valoración corporal", "Drenaje linfático manual técnica brasileña", "Aparatología complementaria (gimnasia pasiva, vacumterapia, etc.)", "Recomendaciones post-sesión"],
    duration: "1 h 30 min", priceFrom: 35
  },
  {
    slug: "reduccion-abdomen-espalda", category: "corporales", name: "Reducción de medidas abdomen y espalda", icon: "body",
    image: "img/reduccion-despues.webp", featured: true,
    beforeAfter: { before: "img/reduccion-antes.webp", after: "img/reduccion-despues.webp" },
    shortDesc: "Paquetes para moldear la silueta y reducir hasta 10 cm. Incluye guía nutricional.",
    benefits: ["Reduce hasta 10 cm de contorno", "Moldea la silueta", "Desinflama el abdomen", "Elimina retención de líquidos", "Incluye guía nutricional y tips extras"],
    includes: ["Valoración previa obligatoria", "Cavitación", "Radiofrecuencia corporal", "Drenaje linfático", "Seguimiento de medidas"],
    packFrom: "Paquetes desde 4 sesiones",
    sessions: "Paquetes desde 4 sesiones · 2 sesiones por semana",
    prices: [{ label: "4 sesiones", value: 80 }, { label: "8 sesiones", value: 200 }, { label: "12 sesiones", value: 250 }],
    note: "Puedes pagar por sesión o en 2 abonos (al inicio y a la mitad del tratamiento)."
  },
  {
    slug: "reduccion-brazos", category: "corporales", name: "Reducción de brazos", icon: "body",
    image: "img/brazos.webp", featured: false,
    shortDesc: "Disminuye el contorno del brazo, tonifica y ayuda a eliminar grasa localizada.",
    benefits: ["Disminuye el contorno del brazo", "Tonifica la zona", "Ayuda a eliminar grasa localizada", "Mejora la firmeza de la piel"],
    includes: ["Valoración previa", "Cavitación", "Radiofrecuencia", "Drenaje de la zona"],
    packFrom: "Paquetes desde 4 sesiones",
    sessions: "Paquetes desde 4 sesiones · 2 sesiones por semana",
    prices: [{ label: "4 sesiones", value: 80 }, { label: "8 sesiones", value: 160 }, { label: "10 sesiones", value: 200 }],
    note: "Puedes pagar por sesión o en 2 abonos (al inicio y a la mitad del tratamiento)."
  },
  {
    slug: "tratamiento-celulitis", category: "corporales", name: "Tratamiento de celulitis", icon: "wave",
    image: "img/celulitis.webp", featured: false,
    beforeAfter: null,
    shortDesc: "Mejora visiblemente la celulitis y elimina la sensación de piernas hinchadas.",
    benefits: ["Mejora la apariencia de la celulitis", "Estimula el drenaje linfático", "Reduce la retención de líquidos", "Piernas más ligeras", "Piel más lisa y firme"],
    includes: ["Valoración", "Maderoterapia", "Radiofrecuencia", "Vacumterapia", "Drenaje linfático"],
    packFrom: "Paquetes desde 4 sesiones",
    sessions: "Paquetes desde 4 sesiones · 2 sesiones por semana",
    prices: [{ label: "4 sesiones", value: "consultar" }, { label: "6 sesiones", value: 150 }, { label: "8 sesiones", value: 200 }, { label: "10 sesiones", value: 240 }]
  },
  {
    slug: "reduccion-estrias", category: "corporales", name: "Reducción de estrías", icon: "needle",
    image: "img/reduccion-estrias.webp", featured: false,
    shortDesc: "Estimula colágeno en la zona y mejora la apariencia de las estrías entre un 60 % y 70 %.",
    benefits: ["Estimula colágeno en la zona", "Mejora textura y color de la estría", "Resultados progresivos", "Piel más uniforme"],
    includes: ["Valoración de la zona", "Microneedling corporal", "Activos regeneradores", "Alta frecuencia"],
    duration: "40 min", priceFrom: 45
  },
  {
    slug: "limpieza-de-espalda", category: "corporales", name: "Limpieza de espalda", icon: "leaf",
    image: "img/limpieza-espalda.webp", featured: false,
    shortDesc: "Mejora la textura, desobstruye poros y atenúa manchas de la espalda.",
    benefits: ["Desobstruye poros", "Mejora la textura de la piel", "Atenúa hiperpigmentaciones", "Ayuda a prevenir brotes"],
    includes: ["Higienización", "Exfoliación", "Extracción", "Mascarilla purificante", "Hidratación"],
    duration: "1 h 30 min", priceFrom: 35
  },
  {
    slug: "despigmentacion-corporal", category: "corporales", name: "Despigmentación corporal", icon: "sun",
    image: "img/despigmentacion.webp", featured: false,
    shortDesc: "Unifica el tono atenuando manchas en axilas, entrepierna, codos y rodillas.",
    benefits: ["Unifica el tono de la piel", "Atenúa zonas oscurecidas", "Mejora la textura", "Protocolo seguro para zonas sensibles"],
    includes: ["Valoración de la zona", "Exfoliación", "Peeling despigmentante corporal", "Activos aclarantes", "Indicaciones de cuidado"],
    duration: "1 hora", priceFrom: 45
  },
  {
    slug: "masaje-relajante", category: "corporales", name: "Masaje relajante", icon: "heart",
    image: "img/masaje.webp", featured: false,
    shortDesc: "Alivia la tensión muscular y reduce el estrés. Un respiro para cuerpo y mente.",
    benefits: ["Disminuye el dolor muscular de espalda y cuello", "Favorece la flexibilidad de los tejidos", "Estimula la producción de endorfinas", "Reduce los niveles de cortisol (estrés)", "Mejora la calidad del descanso"],
    includes: ["Ambiente con aromaterapia", "Masaje de cuerpo completo", "Aceites y técnicas relajantes"],
    duration: "2 horas", priceFrom: 30
  },

  /* ---------- LÁSER ---------- */
  {
    slug: "depilacion-laser-mujeres", category: "laser", name: "Depilación láser mujeres", icon: "laser",
    image: "img/depilacion-laser-mujeres.webp", featured: true,
    shortDesc: "Láser de 4 diodos: reduce entre un 20 % y 30 % del vello desde la primera sesión.",
    benefits: ["Resultados desde la primera sesión", "Tecnología de 4 diodos", "Apto para varias zonas del cuerpo", "Menos vellos encarnados", "Piel más suave y uniforme"],
    includes: ["Valoración de piel y vello", "Preparación de la zona", "Sesión con láser diodo y enfriamiento", "Principio activo calmante post-sesión"],
    sessions: "Precio por 1 sesión / paquete de 6 sesiones",
    prices: [
      { label: "Axilas", value: "22 / 110" }, { label: "Bikini sencillo", value: "22 / 110" }, { label: "Bikini completo", value: "35 / 180" },
      { label: "Rostro", value: "25 / 130" }, { label: "Brazos", value: "40 / 215" }, { label: "Senos", value: "25 / 130" },
      { label: "Abdomen", value: "35 / 180" }, { label: "Línea alba", value: "15 / 72" }, { label: "Espalda", value: "50 / 260" },
      { label: "Media pierna", value: "30 / 170" }, { label: "Pierna completa", value: "60 / 300" }, { label: "Glúteos", value: "35 / 180" },
      { label: "Bigote", value: "10 / 50" }, { label: "Patillas", value: "10 / 50" }
    ]
  },
  {
    slug: "depilacion-laser-hombres", category: "laser", name: "Depilación láser hombres", icon: "laser",
    image: "img/depilacion-laser-hombres.webp", featured: false,
    shortDesc: "Láser de 4 diodos para barba, espalda, piernas y más, con resultados desde la primera sesión.",
    benefits: ["Resultados desde la primera sesión", "Ideal para barba y foliculitis", "Tecnología de 4 diodos", "Menos irritación por afeitado"],
    includes: ["Valoración de piel y vello", "Preparación de la zona", "Sesión con láser diodo y enfriamiento", "Principio activo calmante post-sesión"],
    sessions: "Precio por 1 sesión / paquete de 6 sesiones",
    prices: [
      { label: "Axilas", value: "27 / 135" }, { label: "Rostro", value: "30 / 150" }, { label: "Brazos", value: "45 / 225" },
      { label: "Abdomen", value: "40 / 200" }, { label: "Espalda", value: "55 / 250" }, { label: "Media pierna", value: "35 / 175" },
      { label: "Pierna completa", value: "65 / 325" }, { label: "Barba", value: "20 / 110" }
    ]
  }
];

const TESTIMONIALS = [
  { name: "Andrea M.", service: "Tratamiento anti-acné", text: "Después de varias sesiones mi piel está mucho más tranquila. Me explicaron todo y me armaron una rutina para casa." },
  { name: "Carolina P.", service: "Reducción de medidas", text: "Se nota desde las primeras sesiones, sobre todo en el abdomen. La atención es súper cálida y puntual." },
  { name: "Daniela R.", service: "Depilación láser", text: "Ya casi no tengo vello en axilas y se acabaron los vellos encarnados. El lugar es muy limpio y cómodo." },
  { name: "Gabriela S.", service: "Glass Skin", text: "Salí con la piel brillante e hidratada. Ahora es mi tratamiento favorito antes de un evento." }
];

const FAQS = [
  { q: "¿La valoración tiene costo o requiere anticipo?", a: "No. Las valoraciones para cualquier tratamiento son completamente gratuitas y no requieren anticipo. Escríbenos por WhatsApp y te ayudamos a elegir el mejor tratamiento para ti." },
  { q: "¿Cómo reservo mi cita para un tratamiento?", a: "Una vez elegido el servicio, fecha y hora, se solicita un anticipo de $5 (no reembolsable, descontable del valor total de tu tratamiento) dentro de las siguientes 3 horas para asegurar tu cupo." },
  { q: "¿Qué pasa si necesito reagendar o llego tarde?", a: "Puedes reagendar 1 vez con tu anticipo vigente avisando con más de 12 horas de anticipación. El tiempo máximo de tolerancia al llegar es de 10 a 15 minutos; además, es importante confirmar el recordatorio que te enviamos el día anterior." },
  { q: "¿Cuántas sesiones necesito y qué vigencia tienen los paquetes?", a: "Depende de tu piel y tus objetivos. En tratamientos corporales trabajamos 2 sesiones por semana: los paquetes de 8 sesiones tienen vigencia de 6 semanas y los de 12 sesiones de 8 semanas." },
  { q: "¿Puedo pagar por sesión?", a: "Sí. Los paquetes corporales se pueden pagar por sesión o en 2 abonos: al inicio y a la mitad del tratamiento." },
  { q: "¿La depilación láser duele?", a: "La mayoría de personas siente un leve calor o pinchazo. Nuestro láser de 4 diodos cuenta con enfriamiento para que la sesión sea cómoda." },
  { q: "¿Qué debo hacer después de un peeling o microneedling?", a: "Evitar el sol directo, usar protector solar a diario y seguir la rutina de cuidado que te indicamos al final de la sesión." }
];

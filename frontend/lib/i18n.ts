import type { Kind, Level, RainCategory } from "./api";

export type Lang = "en" | "hi";
type Text = Record<Lang, string>;

/** Fills {name} slots in a string. */
export const fill = (s: string, values: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(values[k]));

export const LEVEL: Record<Level, Text & { meaning: Text }> = {
  CLEAR: { en: "Clear", hi: "सामान्य", meaning: { en: "Less than 15 cm of water", hi: "15 सेमी से कम पानी" } },
  WATCH: {
    en: "Watch",
    hi: "सतर्क",
    meaning: {
      en: "Model shows little water, but this place has flooded before",
      hi: "मॉडल में पानी कम है, पर यहाँ पहले जलभराव हुआ है",
    },
  },
  FLOODED: {
    en: "Flooded",
    hi: "जलभराव",
    meaning: { en: "15 to 30 cm. Kerbs and open chambers are hidden", hi: "15 से 30 सेमी। फुटपाथ और खुले चैंबर दिखाई नहीं देते" },
  },
  DANGEROUS: {
    en: "Dangerous",
    hi: "खतरनाक",
    meaning: { en: "30 to 50 cm. Small cars can float", hi: "30 से 50 सेमी। छोटी कारें बह सकती हैं" },
  },
  SEVERE: {
    en: "Severe",
    hi: "अति गंभीर",
    meaning: { en: "Over 50 cm. Unsafe for every vehicle", hi: "50 सेमी से अधिक। हर वाहन के लिए असुरक्षित" },
  },
};

export const RAIN: Record<RainCategory, Text> = {
  DRY: { en: "No rain", hi: "बारिश नहीं" },
  LIGHT: { en: "Light rain", hi: "हल्की बारिश" },
  MODERATE: { en: "Moderate rain", hi: "मध्यम बारिश" },
  HEAVY: { en: "Heavy rain", hi: "भारी बारिश" },
  VERY_HEAVY: { en: "Very heavy rain", hi: "बहुत भारी बारिश" },
  EXTREMELY_HEAVY: { en: "Extremely heavy rain", hi: "अत्यंत भारी बारिश" },
};

export const KIND: Record<Kind, Text> = {
  OPEN_CHAMBER: { en: "Open drain chamber", hi: "खुला चैंबर" },
  WATERLOGGING: { en: "Waterlogging", hi: "जलभराव" },
  BLOCKED_DRAIN: { en: "Blocked drain", hi: "जाम नाली" },
  FALLEN_WIRE: { en: "Fallen electric wire", hi: "गिरा बिजली का तार" },
  FALLEN_TREE: { en: "Fallen tree", hi: "गिरा पेड़" },
};

export const STRINGS = {
  brand: { en: "Monsoon Shield", hi: "मानसून शील्ड" },
  city: { en: "Jabalpur", hi: "जबलपुर" },
  simulate: { en: "Simulate", hi: "सिमुलेशन" },
  forecast: { en: "Forecast", hi: "पूर्वानुमान" },
  report: { en: "Report", hi: "सूचना दें" },
  help: { en: "Get help", hi: "मदद" },
  evidence: { en: "Evidence", hi: "प्रमाण" },
  cm: { en: "cm", hi: "सेमी" },
  mm: { en: "mm", hi: "मिमी" },
  h: { en: "h", hi: "घंटे" },
  loading: { en: "Loading the map of Jabalpur", hi: "जबलपुर का नक्शा खुल रहा है" },
  pages: { en: "Pages", hi: "पेज" },
  mapLabel: { en: "Map of Jabalpur", hi: "जबलपुर का नक्शा" },
  mapPlace: {
    en: "Map of Jabalpur. Move it with the arrow keys and press Enter to place the pin in the middle.",
    hi: "जबलपुर का नक्शा। तीर वाली कुंजियों से खिसकाएँ और बीच में निशान लगाने के लिए Enter दबाएँ।",
  },
  mapFailed: {
    en: "Some map layers did not load. Reload the page to try again.",
    hi: "नक्शे का कुछ हिस्सा नहीं खुला। पेज दोबारा खोलें।",
  },
  backendDown: {
    en: "The flood server is not answering. Start it, then reload this page.",
    hi: "सर्वर से जवाब नहीं मिल रहा। उसे चालू करके पेज दोबारा खोलें।",
  },
  retry: { en: "Try again", hi: "फिर कोशिश करें" },

  simTitle: { en: "What happens if it rains this hard?", hi: "इतनी तेज़ बारिश हुई तो क्या होगा?" },
  rain: { en: "Rain", hi: "बारिश" },
  over: { en: "Falling over", hi: "कितने समय में" },
  hours: { en: "hours", hi: "घंटे" },
  hour: { en: "hour", hi: "घंटा" },
  drains: { en: "Drains and nallahs", hi: "नालियाँ और नाले" },
  clean: { en: "Clean", hi: "साफ़" },
  half: { en: "Half blocked", hi: "आधे जाम" },
  choked: { en: "Choked", hi: "जाम" },
  wet: { en: "Ground already soaked by earlier rain", hi: "पहले की बारिश से ज़मीन गीली है" },
  running: { en: "Running the flood model", hi: "मॉडल चल रहा है" },
  past: { en: "Replay a real storm", hi: "असली बारिश दोहराएँ" },
  floodedArea: {
    en: "{a} km² of the built-up city ends up under at least 15 cm of water",
    hi: "शहर का {a} वर्ग किमी बसा इलाका 15 सेमी या अधिक पानी में",
  },
  noFlood: { en: "Streets in the built-up city stay under 15 cm", hi: "बसे इलाके की सड़कों पर पानी 15 सेमी से कम" },
  peak: {
    en: "Peak rain {p} mm an hour. The drains were designed for {d}.",
    hi: "सबसे तेज़ बारिश {p} मिमी प्रति घंटा। नालियाँ {d} के लिए बनी थीं।",
  },
  compare: {
    en: "With clean drains it would be {a} km², {p}% less.",
    hi: "साफ़ नालियों के साथ यह {a} वर्ग किमी होता, {p}% कम।",
  },
  compareSame: {
    en: "Cleaning the drains barely changes this storm: the rain is far beyond what they can carry.",
    hi: "इस बारिश में नालियाँ साफ़ करने से भी खास फ़र्क नहीं: पानी उनकी क्षमता से बहुत अधिक है।",
  },
  places: { en: "Places with a flood record", hi: "जहाँ पहले जलभराव हुआ" },
  place: { en: "Place", hi: "जगह" },
  deepest: { en: "Peak", hi: "अधिकतम" },
  from: { en: "Floods after", hi: "कब से" },
  play: { en: "Play", hi: "चलाएँ" },
  pause: { en: "Pause", hi: "रोकें" },
  time: { en: "Time since the rain began", hi: "बारिश शुरू होने से समय" },
  depth: { en: "Water depth", hi: "पानी की गहराई" },
  mainDrain: { en: "Main nallah", hi: "मुख्य नाला" },
  sideDrain: { en: "Secondary drain", hi: "सहायक नाली" },
  rainOver: { en: "Rain stops", hi: "बारिश बंद" },
  warn: { en: "Make a warning message", hi: "चेतावनी संदेश बनाएँ" },

  back: { en: "All places", hi: "सभी जगहें" },
  curveTitle: { en: "How much rain floods {p}", hi: "{p} में कितनी बारिश से जलभराव" },
  curveSub: {
    en: "Rain falling over {h} hours. Estimated by the AI model.",
    hi: "{h} घंटे में हुई बारिश। AI मॉडल का अनुमान।",
  },
  tipping: {
    en: "Street flooding (15 cm) starts at about {c} mm with clean drains and {b} mm when they are choked.",
    hi: "साफ़ नालियों में लगभग {c} मिमी और जाम नालियों में {b} मिमी बारिश से सड़क पर 15 सेमी पानी भरता है।",
  },
  tippingNever: {
    en: "The model keeps this place under 15 cm up to 200 mm of rain, whatever the drains.",
    hi: "मॉडल के अनुसार 200 मिमी तक बारिश में यहाँ पानी 15 सेमी से कम रहता है।",
  },
  tippingOne: {
    en: "Street flooding (15 cm) starts at about {b} mm when drains are choked, and not at all up to 200 mm when they are clean.",
    hi: "जाम नालियों में लगभग {b} मिमी से जलभराव शुरू होता है; साफ़ नालियों में 200 मिमी तक नहीं।",
  },
  record: { en: "Reported flooding", hi: "दर्ज जलभराव" },
  located: { en: "Location taken from", hi: "स्थान का आधार" },
  rainAxis: { en: "Rain, mm", hi: "बारिश, मिमी" },
  depthAxis: { en: "Depth, cm", hi: "गहराई, सेमी" },

  warnTitle: { en: "Warning message", hi: "चेतावनी संदेश" },
  warnNote: {
    en: "This is a drill made from the simulation. Only the India Meteorological Department and the district administration issue real warnings.",
    hi: "यह सिमुलेशन से बना अभ्यास संदेश है। असली चेतावनी केवल मौसम विभाग और ज़िला प्रशासन देते हैं।",
  },
  share: { en: "Share on WhatsApp", hi: "WhatsApp पर भेजें" },
  copy: { en: "Copy", hi: "कॉपी करें" },
  copied: { en: "Copied", hi: "कॉपी हो गया" },
  listen: { en: "Read aloud", hi: "पढ़कर सुनाएँ" },
  close: { en: "Close", hi: "बंद करें" },
  msgHead: { en: "DRILL, not a real warning. Monsoon Shield Jabalpur", hi: "अभ्यास, असली चेतावनी नहीं। मानसून शील्ड जबलपुर" },
  msgRain: { en: "If {r} mm of rain falls in {h} hours:", hi: "यदि {h} घंटे में {r} मिमी बारिश हो:" },
  msgPlace: { en: "{p}: up to {d} cm of water", hi: "{p}: {d} सेमी तक पानी" },
  msgNone: {
    en: "No listed place is expected to go over 15 cm.",
    hi: "किसी दर्ज जगह पर 15 सेमी से अधिक पानी का अनुमान नहीं है।",
  },
  msgDo: {
    en: "Do not walk or drive through floodwater: it hides open chambers. Stay away from electric poles. Emergency: 112.",
    hi: "भरे पानी में न चलें, न वाहन चलाएँ: उसमें खुले चैंबर छिपे हो सकते हैं। बिजली के खंभों से दूर रहें। आपातकाल: 112.",
  },

  fcTitle: { en: "The next three days", hi: "अगले तीन दिन" },
  fcCalm: { en: "No flooding rain is forecast", hi: "जलभराव वाली बारिश का अनुमान नहीं" },
  fcRisk: { en: "Flooding is possible in {n} places", hi: "{n} जगहों पर जलभराव संभव" },
  fcRange: { en: "most forecasts say {a} to {b} mm", hi: "ज़्यादातर अनुमान {a} से {b} मिमी" },
  fcHeavy: { en: "Chance of heavy rain (64.5 mm or more)", hi: "भारी बारिश (64.5 मिमी या अधिक) की संभावना" },
  fcPlaces: { en: "Chance of street flooding", hi: "सड़क पर जलभराव की संभावना" },
  fcNoPlaces: {
    en: "No listed place floods in any of the {n} forecasts.",
    hi: "{n} में से किसी अनुमान में दर्ज जगहों पर जलभराव नहीं।",
  },
  fcHow: {
    en: "The AI model checks every place against {n} versions of the European forecast. A weather forecast averages rain over a wide area, so a sudden cloudburst over one part of the city can be missed.",
    hi: "AI मॉडल यूरोपीय पूर्वानुमान के {n} रूपों पर हर जगह को जाँचता है। पूर्वानुमान बड़े इलाके का औसत होता है, इसलिए शहर के एक हिस्से पर अचानक तेज़ बारिश छूट सकती है।",
  },
  fcAiDown: {
    en: "Chances for each place are missing because the AI service is not running.",
    hi: "AI सेवा बंद है, इसलिए हर जगह की संभावना उपलब्ध नहीं है।",
  },
  fcSoil: {
    en: "{r} mm fell in the past five days, so the ground is {s}.",
    hi: "पिछले पाँच दिनों में {r} मिमी बारिश हुई, इसलिए ज़मीन {s}।",
  },
  soaked: { en: "already soaked", hi: "गीली है" },
  notSoaked: { en: "not soaked", hi: "गीली नहीं है" },
  fcOfficial: { en: "Official IMD warnings", hi: "मौसम विभाग की आधिकारिक चेतावनी" },
  updated: { en: "Updated {t}", hi: "{t} पर अपडेट" },

  repTitle: { en: "Report a hazard", hi: "खतरे की सूचना दें" },
  repIntro: {
    en: "Uncovered chambers vanish under floodwater. Mark one now and others can avoid it later.",
    hi: "खुले चैंबर पानी भरने पर दिखाई नहीं देते। अभी निशान लगाएँ, ताकि दूसरे बच सकें।",
  },
  repKind: { en: "What did you see?", hi: "आपने क्या देखा?" },
  repWhere: { en: "Where is it?", hi: "कहाँ है?" },
  repTap: { en: "Tap the map to place the pin", hi: "नक्शे पर छूकर निशान लगाएँ" },
  repPlaced: { en: "Pin placed. Tap again to move it.", hi: "निशान लग गया। बदलने के लिए फिर छुएँ।" },
  repHere: { en: "Use my location", hi: "मेरा स्थान लें" },
  repNote: { en: "Landmark or detail (optional)", hi: "पास की पहचान या विवरण (ज़रूरी नहीं)" },
  repNoteHint: { en: "Do not include names or phone numbers.", hi: "नाम या फ़ोन नंबर न लिखें।" },
  repSend: { en: "Add to the map", hi: "नक्शे पर जोड़ें" },
  repSent: { en: "Added. Thank you.", hi: "जोड़ दिया गया। धन्यवाद।" },
  repCall: {
    en: "This map does not alert the Municipal Corporation. For action, call the CM Helpline on 181.",
    hi: "यह नक्शा नगर निगम को सूचना नहीं भेजता। कार्रवाई के लिए CM हेल्पलाइन 181 पर कॉल करें।",
  },
  repWire: {
    en: "Stay well away and call the electricity helpline on 1912.",
    hi: "दूर रहें और बिजली हेल्पलाइन 1912 पर कॉल करें।",
  },
  repOpen: { en: "Open reports", hi: "खुली सूचनाएँ" },
  repNone: { en: "Nobody has reported a hazard yet.", hi: "अभी कोई सूचना नहीं है।" },
  repSeen: { en: "I see it too", hi: "मैंने भी देखा" },
  repFixed: { en: "It is fixed", hi: "ठीक हो गया" },
  repPeople: { en: "{n} people", hi: "{n} लोग" },
  repPerson: { en: "1 person", hi: "1 व्यक्ति" },
  repOutside: {
    en: "You appear to be outside the map. Tap the map instead.",
    hi: "आप नक्शे से बाहर लगते हैं। नक्शे पर छूकर निशान लगाएँ।",
  },
  repNoGps: {
    en: "Your location is not available. Tap the map instead.",
    hi: "आपका स्थान नहीं मिला। नक्शे पर छूकर निशान लगाएँ।",
  },

  helpTitle: { en: "In danger now? Call 112", hi: "अभी खतरे में हैं? 112 पर कॉल करें" },
  helpNumbers: { en: "Emergency numbers", hi: "आपातकालीन नंबर" },
  helpDuring: { en: "When streets are flooded", hi: "जब सड़कों पर पानी भरा हो" },
  helpBefore: { en: "Before the rain: your checklist", hi: "बारिश से पहले: आपकी सूची" },
  helpHospitals: { en: "Hospitals", hi: "अस्पताल" },
  helpNear: { en: "Sort by distance from me", hi: "मेरे पास के पहले दिखाएँ" },
  helpFind: { en: "Find a hospital", hi: "अस्पताल खोजें" },
  helpRoute: { en: "Directions", hi: "रास्ता" },
  helpOsm: {
    en: "Hospital list from OpenStreetMap. Call ahead: it does not show who is open.",
    hi: "अस्पताल सूची OpenStreetMap से। पहले फ़ोन कर लें: इसमें खुला या बंद नहीं दिखता।",
  },
  helpSource: {
    en: "Safety steps follow National Disaster Management Authority advice on urban floods.",
    hi: "सुरक्षा सलाह राष्ट्रीय आपदा प्रबंधन प्राधिकरण (NDMA) के अनुसार।",
  },
} satisfies Record<string, Text>;

export type Key = keyof typeof STRINGS;
export type T = (key: Key, values?: Record<string, string | number>) => string;
export const translator =
  (lang: Lang): T =>
  (key, values) =>
    values ? fill(STRINGS[key][lang], values) : STRINGS[key][lang];

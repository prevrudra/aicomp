"use client";

import { useState } from "react";
import { useApi, type Facility } from "@/lib/api";
import type { Lang, T } from "@/lib/i18n";

type Text = Record<Lang, string>;
const NUMBERS: { n: string; name: Text }[] = [
  { n: "112", name: { en: "All emergencies", hi: "सभी आपातकाल" } },
  { n: "108", name: { en: "Ambulance", hi: "एम्बुलेंस" } },
  { n: "101", name: { en: "Fire and rescue", hi: "दमकल" } },
  { n: "100", name: { en: "Police", hi: "पुलिस" } },
  { n: "1079", name: { en: "State disaster helpline", hi: "राज्य आपदा हेल्पलाइन" } },
  { n: "1912", name: { en: "Electricity faults", hi: "बिजली की खराबी" } },
  { n: "181", name: { en: "CM Helpline, civic complaints", hi: "CM हेल्पलाइन, नागरिक शिकायत" } },
  { n: "0761-2626106", name: { en: "Red Cross Jabalpur", hi: "रेड क्रॉस जबलपुर" } },
];
const DURING: Text[] = [
  { en: "Do not walk or swim through flowing water.", hi: "बहते पानी में न चलें, न तैरें।" },
  { en: "Do not drive through flooded roads or underbridges.", hi: "भरी सड़क या अंडरब्रिज से वाहन न निकालें।" },
  {
    en: "Keep away from drains, gutters and sewer lines. Covers may be missing.",
    hi: "नाली, गटर और सीवर से दूर रहें। ढक्कन खुले हो सकते हैं।",
  },
  { en: "Stay away from electric poles and fallen wires.", hi: "बिजली के खंभों और गिरे तारों से दूर रहें।" },
  { en: "Turn off the power and gas if water is entering your home.", hi: "घर में पानी आए तो बिजली और गैस बंद करें।" },
  { en: "Leave low-lying ground early and move higher.", hi: "निचली जगह जल्दी छोड़ें और ऊँचाई पर जाएँ।" },
  {
    en: "Drink boiled or chlorinated water. Throw away food the flood has touched.",
    hi: "उबला या क्लोरीन वाला पानी पिएँ। बाढ़ के पानी से छुआ खाना फेंक दें।",
  },
];
const BEFORE: Text[] = [
  { en: "Documents and valuables in a waterproof bag", hi: "कागज़ात और कीमती सामान वाटरप्रूफ़ बैग में" },
  { en: "Torch, power bank and a first-aid kit ready", hi: "टॉर्च, पावर बैंक और प्राथमिक उपचार किट तैयार" },
  { en: "Regular medicines for one week", hi: "एक हफ़्ते की नियमित दवाएँ" },
  { en: "Drinking water and dry food for three days", hi: "तीन दिन का पीने का पानी और सूखा भोजन" },
  { en: "The drain outside your home is free of plastic", hi: "घर के बाहर की नाली में प्लास्टिक नहीं" },
  { en: "Family knows where to meet on higher ground", hi: "परिवार को पता है कि ऊँचाई पर कहाँ मिलना है" },
];
const SAVED = "monsoon-shield-checklist";
const readDone = (): number[] => {
  try {
    return JSON.parse(localStorage.getItem(SAVED) ?? "[]");
  } catch {
    return [];
  }
};
const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  Math.hypot((a.lat - b.lat) * 110.6, (a.lon - b.lon) * 102.3);

export default function HelpView({ lang, t, onHospital }: { lang: Lang; t: T; onHospital: (f: Facility) => void }) {
  const { data: hospitals, error } = useApi<Facility[]>("/api/facilities");
  const [done, setDone] = useState(readDone);
  const [find, setFind] = useState("");
  const [me, setMe] = useState<{ lat: number; lon: number } | null>(null);
  const [noGps, setNoGps] = useState(false);
  const tick = (i: number) => {
    const next = done.includes(i) ? done.filter((x) => x !== i) : [...done, i];
    setDone(next);
    localStorage.setItem(SAVED, JSON.stringify(next));
  };
  const near = () =>
    navigator.geolocation
      ? navigator.geolocation.getCurrentPosition(
          ({ coords: c }) => setMe({ lat: c.latitude, lon: c.longitude }),
          () => setNoGps(true),
          { timeout: 10000 },
        )
      : setNoGps(true);
  const list = (hospitals ?? []).filter((h) => h.name.toLowerCase().includes(find.trim().toLowerCase()));
  if (me) list.sort((a, b) => km(a, me) - km(b, me));

  return (
    <section>
      <h1>
        <a href="tel:112">{t("helpTitle")}</a>
      </h1>
      <h2>{t("helpNumbers")}</h2>
      <ul className="numbers">
        {NUMBERS.map((x) => (
          <li key={x.n}>
            <a href={`tel:${x.n}`}>
              <b>{x.n}</b>
              <span>{x.name[lang]}</span>
            </a>
          </li>
        ))}
      </ul>
      <h2>{t("helpDuring")}</h2>
      <ul className="steps">
        {DURING.map((d) => (
          <li key={d.en}>{d[lang]}</li>
        ))}
      </ul>
      <h2>{t("helpBefore")}</h2>
      <div className="checks">
        {BEFORE.map((b, i) => (
          <label className="check" key={b.en}>
            <input type="checkbox" checked={done.includes(i)} onChange={() => tick(i)} />
            {b[lang]}
          </label>
        ))}
      </div>
      <p className="quiet">{t("helpSource")}</p>
      <h2>{t("helpHospitals")}</h2>
      {error && <p className="notice">{error}</p>}
      <div className="row">
        <input
          type="search"
          id="find-hospital"
          aria-label={t("helpFind")}
          placeholder={t("helpFind")}
          value={find}
          onChange={(e) => setFind(e.target.value)}
        />
        <button className="button" onClick={near}>
          {t("helpNear")}
        </button>
      </div>
      {noGps && <p className="notice">{t("repNoGps").split(/[.।]/)[0]}.</p>}
      <ul className="hospitals">
        {list.slice(0, 30).map((h) => (
          <li key={h.name + h.lat}>
            <button onClick={() => onHospital(h)}>{h.name}</button>
            {me && <small>{km(h, me).toFixed(1)} km</small>}
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lon}`}
              target="_blank"
              rel="noreferrer"
            >
              {t("helpRoute")}
            </a>
          </li>
        ))}
      </ul>
      <p className="quiet">{t("helpOsm")}</p>
    </section>
  );
}

"use client";

import { useApi, type City, type Evidence } from "@/lib/api";
import type { Lang } from "@/lib/i18n";
import Chart from "./Chart";

/** Time-intensity values of the once-in-two-years storm, Joint Committee report, NGT O.A. 625/2024, page 10. */
const MEASURED: [number, number][] = [
  [7.78, 60],
  [9.29, 50],
  [13.57, 45],
  [22.5, 40],
  [38.33, 35],
  [52.5, 30],
  [57.5, 25],
  [75, 20],
  [97.5, 15],
  [108.33, 10],
  [112.5, 5],
];
const FORMULA: [number, number][] = Array.from({ length: 114 }, (_, i) => i + 7).map((m) => [m, 303.42 / m ** 0.79]);
const NGT = "https://www.greentribunal.gov.in/sites/default/files/news_updates/";
const JOINT =
  NGT +
  encodeURIComponent(
    "REPORT OF JOINT COMMITTEE IN OA NO. 625 of 2024 NEWS ITEM TITLED JABALPUR NALO KE PAKKA KARNE MEI PAUNE CHAR SAU CRORE KAHRCH AUR WORK AB BHI ADHURA.pdf",
  );

export default function EvidenceView({ city, lang }: { city: City; lang: Lang }) {
  const { data: e, error } = useApi<Evidence>("/api/evidence");
  const L = (en: string, hi: string) => (lang === "hi" ? hi : en);
  const v = e?.validation,
    storms = v && [v.jul2019, v.jul2024];
  const built = (107.66 / 145.6) * 100;

  return (
    <div className="evidence">
      <section className="lead">
        <div>
          <h1>
            {L(
              "Jabalpur’s drains may be sized for half the rain in the city’s own records",
              "जबलपुर की नालियाँ शायद शहर के अपने आँकड़ों से आधी बारिश के लिए बनीं",
            )}
          </h1>
          <p>
            {L(
              "The 2009 drainage plan tabulated 25 years of rain-gauge data, then fitted a formula to it. For storms lasting 40 to 75 minutes, the formula gives about half the rain in the table beside it.",
              "2009 की ड्रेनेज योजना ने 25 साल के वर्षा आँकड़ों की तालिका बनाई, फिर उस पर एक सूत्र बैठाया। 40 से 75 मिनट की बारिश के लिए सूत्र, साथ दी गई तालिका से लगभग आधी बारिश बताता है।",
            )}
          </p>
          <p>
            {L(
              "At one hour the formula gives 12 mm. The table shows about 25 mm, an intensity reached roughly once in two years.",
              "एक घंटे के लिए सूत्र 12 मिमी देता है। तालिका में करीब 25 मिमी है, जो लगभग हर दो साल में एक बार होता है।",
            )}
          </p>
          <p className="quiet">
            {L(
              "This comparison is our own reading of the published sheets. It needs checking by a drainage engineer, as the full design file is not public.",
              "यह तुलना प्रकाशित पन्नों पर हमारा अपना विश्लेषण है। पूरी डिज़ाइन फ़ाइल सार्वजनिक नहीं है, इसलिए किसी ड्रेनेज इंजीनियर से जाँच ज़रूरी है।",
            )}
          </p>
          <p>
            <a href={JOINT} target="_blank" rel="noreferrer">
              {L(
                "Joint Committee report, pages 10 and 11 (PDF, 19 MB)",
                "संयुक्त समिति रिपोर्ट, पृष्ठ 10 और 11 (PDF, 19 MB)",
              )}
            </a>
          </p>
        </div>
        <Chart
          height={360}
          label={L("Rain intensity against storm length", "बारिश की तीव्रता और अवधि")}
          xMax={120}
          yMax={65}
          xTicks={[0, 30, 60, 90, 120]}
          yTicks={[0, 20, 40, 60]}
          xLabel={L("Storm length, minutes", "अवधि, मिनट")}
          yLabel={L("Rain, mm per hour", "बारिश, मिमी/घंटा")}
          series={[
            { name: L("Formula used for design", "डिज़ाइन का सूत्र"), colour: "#c2410c", points: FORMULA },
            { name: L("Rain-gauge table", "वर्षा तालिका"), colour: "#1d6fd1", points: MEASURED, dots: true },
          ]}
        />
      </section>

      <section>
        <h2>{L("A quarter of the contracted drains were never built", "ठेके की एक चौथाई नालियाँ कभी बनी ही नहीं")}</h2>
        <div className="split" role="img" aria-label="107.66 km built, 37.9 km not built">
          <span style={{ width: `${built}%` }}>{L("107.7 km built", "107.7 किमी बनी")}</span>
          <span>{L("37.9 km not built", "37.9 किमी नहीं बनी")}</span>
        </div>
        <p>
          {L(
            "The contract ended in 2018 after ₹364 crore had been paid. In 2024 a committee set up by the National Green Tribunal inspected the five main nallahs, found “a lot of solid waste” in them, and said it was not satisfied with the work.",
            "₹364 करोड़ के भुगतान के बाद 2018 में ठेका खत्म हुआ। 2024 में राष्ट्रीय हरित अधिकरण की समिति ने पाँच मुख्य नालों का निरीक्षण किया, उनमें बहुत ठोस कचरा पाया और काम से असंतोष जताया।",
          )}
        </p>
      </section>

      <section>
        <h2>{L("Does the flood model put water in the right places?", "क्या मॉडल सही जगह पानी दिखाता है?")}</h2>
        {error && <p className="notice">{error}</p>}
        {v && storms && (
          <>
            <p>
              {L(
                `Partly. We compared ${v.reported} places named in news and official reports with ${v.control} random built-up points. Given one of each, the model puts deeper water at the reported place ${Math.round(storms[0].auc * 100)}% of the time. Guessing would score 50%, and so does ground height alone.`,
                `आंशिक रूप से। हमने खबरों और सरकारी रिपोर्टों में दर्ज ${v.reported} जगहों की तुलना ${v.control} यादृच्छिक बसे बिंदुओं से की। दोनों में से एक-एक लेने पर मॉडल ${Math.round(storms[0].auc * 100)}% बार दर्ज जगह पर अधिक पानी दिखाता है। अंदाज़े से 50% मिलता, और केवल ऊँचाई देखने से भी उतना ही।`,
              )}
            </p>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>{L("Storm replayed", "बारिश")}</th>
                    <th className="num">{L("Model score", "मॉडल अंक")}</th>
                    <th className="num">{L("90% range", "90% सीमा")}</th>
                    <th className="num">{L("Reported places over 15 cm", "15 सेमी से अधिक: दर्ज जगहें")}</th>
                    <th className="num">{L("Random points over 15 cm", "15 सेमी से अधिक: यादृच्छिक")}</th>
                  </tr>
                </thead>
                <tbody>
                  {storms.map((s, i) => (
                    <tr key={i}>
                      <td>
                        {i
                          ? L("22 July 2024, 119.6 mm", "22 जुलाई 2024, 119.6 मिमी")
                          : L("2 July 2019, 108.2 mm", "2 जुलाई 2019, 108.2 मिमी")}
                      </td>
                      <td className="num">{Math.round(s.auc * 100)}%</td>
                      <td className="num">
                        {Math.round(s.ci[0] * 100)}–{Math.round(s.ci[1] * 100)}%
                      </td>
                      <td className="num">{Math.round((s.reported_over_15cm / v.reported) * 100)}%</td>
                      <td className="num">{s.control_over_15cm_pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              {L(
                "It does well along the Omti nallah, at Civic Centre, Madan Mahal and Ranital. It misses Garha, Gupteshwar and Sadar. That is why any place with a flood record goes on watch in heavy rain, whatever the model says.",
                "ओमती नाले, सिविक सेंटर, मदन महल और रानीताल में यह अच्छा है। गढ़ा, गुप्तेश्वर और सदर इससे छूट जाते हैं। इसलिए भारी बारिश में हर दर्ज जगह को सतर्क सूची में रखा जाता है, मॉडल कुछ भी कहे।",
              )}
            </p>
          </>
        )}
      </section>

      <section className="columns">
        <div>
          <h2>{L("How the simulation works", "सिमुलेशन कैसे काम करता है")}</h2>
          <p>
            {L(
              "The city is split into 72,624 squares of 60 m. Rain falls on each, soil absorbs some, drains carry some to the nearest lower nallah, and the rest flows downhill by the shallow-water equations that professional flood models use (Bates and others, 2010).",
              "शहर को 60 मीटर के 72,624 चौकोर हिस्सों में बाँटा गया है। हर हिस्से पर बारिश गिरती है, कुछ ज़मीन सोखती है, कुछ नालियाँ पास के निचले नाले तक ले जाती हैं, और बाकी ढलान पर बहता है। गणना पेशेवर बाढ़ मॉडलों वाले समीकरणों से होती है (बेट्स व अन्य, 2010)।",
            )}
          </p>
          <p>
            {L(
              "Nallah routes come from the Municipal Corporation’s own drain map, which we matched to satellite terrain.",
              "नालों के रास्ते नगर निगम के ड्रेन नक्शे से हैं, जिसे हमने उपग्रह से मिली ऊँचाई पर बैठाया।",
            )}
          </p>
        </div>
        <div>
          <h2>{L("What the AI does", "AI क्या करता है")}</h2>
          {e && (
            <p>
              {L(
                `One simulation takes a few seconds, too slow to test 153 possible forecasts. So a ${e.ai.model} learned from ${e.ai.trained_on} simulated storms and answers instantly. On ${e.ai.tested_on} storms it had never seen, its depth was off by ${e.ai.mean_error_cm} cm on average, and it caught ${e.ai.floods_caught_pct}% of the floods the simulation showed, with ${e.ai.false_alarm_pct}% false alarms.`,
                `एक सिमुलेशन में कुछ सेकंड लगते हैं, जो 153 संभावित पूर्वानुमान जाँचने के लिए धीमा है। इसलिए AI मॉडल (${e.ai.model}) ने ${e.ai.trained_on} सिमुलेशन से सीखा और तुरंत जवाब देता है। ${e.ai.tested_on} नई बारिशों पर औसत गलती ${e.ai.mean_error_cm} सेमी रही; उसने सिमुलेशन के ${e.ai.floods_caught_pct}% जलभराव पकड़े, ${e.ai.false_alarm_pct}% झूठे अलार्म के साथ।`,
              )}
            </p>
          )}
          <p>
            {L(
              "It copies the simulation, so it shares the simulation’s mistakes.",
              "यह सिमुलेशन की नकल करता है, इसलिए उसकी गलतियाँ भी इसमें आती हैं।",
            )}
          </p>
        </div>
        <div>
          <h2>{L("What we do not know", "जो हमें नहीं पता")}</h2>
          <ul>
            <li>
              {L(
                "How blocked each drain is today. “Half blocked” is an assumption.",
                "आज कौन सी नाली कितनी जाम है। “आधे जाम” एक अनुमान है।",
              )}
            </li>
            <li>
              {L(
                "Exact street levels. Satellite height includes roofs and can be metres out.",
                "सड़कों की सटीक ऊँचाई। उपग्रह की ऊँचाई में छतें भी हैं और मीटरों का अंतर हो सकता है।",
              )}
            </li>
            <li>
              {L(
                "Small storms. 24.9 mm caused waterlogging in July 2026, but the model stays almost dry.",
                "छोटी बारिश। जुलाई 2026 में 24.9 मिमी से जलभराव हुआ, पर मॉडल लगभग सूखा रहता है।",
              )}
            </li>
            <li>
              {L(
                "Narmada floods from Bargi dam releases are not modelled.",
                "बरगी बाँध से छोड़े पानी से नर्मदा की बाढ़ मॉडल में नहीं है।",
              )}
            </li>
          </ul>
        </div>
      </section>

      <section>
        <h2>{L("Sources", "स्रोत")}</h2>
        <ul className="sources">
          <li>
            <a href={JOINT} target="_blank" rel="noreferrer">
              {L("Joint Committee report, NGT O.A. 625/2024", "संयुक्त समिति रिपोर्ट, NGT O.A. 625/2024")}
            </a>
          </li>
          {city.events.map((x) => (
            <li key={x.id}>
              <a href={x.url} target="_blank" rel="noreferrer">
                {x.label}
              </a>
            </li>
          ))}
          <li>
            <a
              href="https://www.thehitavada.com/Encyc/2026/9/1/open-drain-chambers-uncovered-nullahs.html"
              target="_blank"
              rel="noreferrer"
            >
              {L("Open drain chambers, The Hitavada, 1 September 2026", "खुले चैंबर, द हितवाद, 1 सितंबर 2026")}
            </a>
          </li>
          <li>
            <a
              href="https://www.unsw.edu.au/content/dam/pdfs/engineering/civil-environmental/water-research-laboratory/publications/WRL-TR2017-07-Vehicle-Stability-Testing-for-Flood-Flows.pdf"
              target="_blank"
              rel="noreferrer"
            >
              {L("Depths at which vehicles float, UNSW Water Research Laboratory", "वाहन किस गहराई पर तैरते हैं, UNSW")}
            </a>
          </li>
          <li>
            <a href="https://doi.org/10.1016/j.jhydrol.2010.03.027" target="_blank" rel="noreferrer">
              Bates, Horritt &amp; Fewtrell 2010, Journal of Hydrology 387
            </a>
          </li>
          <li>
            <a href="https://jabalpur.nic.in/en/helpline/" target="_blank" rel="noreferrer">
              {L("District helplines, jabalpur.nic.in", "ज़िला हेल्पलाइन, jabalpur.nic.in")}
            </a>
          </li>
          <li>
            {L(
              "Terrain: Copernicus DEM GLO-30. Land cover: ESA WorldCover 2021. Roads and hospitals: OpenStreetMap. Forecast: Open-Meteo and ECMWF.",
              "ऊँचाई: Copernicus DEM GLO-30। भूमि: ESA WorldCover 2021। सड़कें और अस्पताल: OpenStreetMap। पूर्वानुमान: Open-Meteo और ECMWF।",
            )}
          </li>
        </ul>
      </section>
    </div>
  );
}

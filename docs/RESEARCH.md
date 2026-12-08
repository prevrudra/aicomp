# Research: flooding in Jabalpur

Everything here was read in the original source unless marked otherwise. Collected 8 December 2026.

## 1. What we found

**The drains may have been sized for about half the one-hour storm in the city's own rain table.** This is our own reading, and a drainage engineer should check it.
The 2009 drainage plan used `i = 303.42 / t^0.79` (i in mm/h, t in minutes) for a once-in-two-years storm. At 60 minutes that gives 11.95 mm/h. The frequency table on the previous page of the same report counts 12 storms of 25 mm/h or more lasting 60 minutes in 25 years, close to the 13 the plan defines as once in two years.

| Storm length, min | Rain table, mm/h | Formula, mm/h | Table ÷ formula |
|---:|---:|---:|---:|
| 7.8 | 60 | 60.0 | 1.0 |
| 22.5 | 40 | 25.9 | 1.5 |
| 38.3 | 35 | 17.0 | 2.1 |
| 57.5 | 25 | 12.4 | 2.0 |
| 75.0 | 20 | 10.0 | 2.0 |
| 112.5 | 5 | 7.3 | 0.7 |

This is our own comparison of two published sheets. The formula fits short storms, so small drains may be fine; the gap matters most for larger drains, where water takes 20 to 100 minutes to arrive. The full design file is not public. Have a drainage engineer check this before presenting it as a fault.
Source: Joint Committee report, NGT O.A. 625/2024, report pages 10 and 11 [1].

**A quarter of the contracted drains were never built.** 145.60 km was in the final contract, 107.66 km was completed, about 37.90 km was not [1]. ₹364.24 crore was paid and the contract ended in May 2018 [2].

**Inspectors found the nallahs full of waste.** The committee visited on 28 and 29 August 2024, saw "a lot of solid waste" in the drains, and "was not satisfied with the work of the storm water drainage system" [1].

**The city has asked for what this project prototypes.** In June 2025 the Municipal Corporation wrote to the National Disaster Management Authority to join the Urban Flood Risk Management Programme. Its list includes "GIS-based flood mapping and early warning systems" [2].

**Officially flood-prone areas:** the Ukhari nallah catchment, the foot of the Madan Mahal hills, and low-lying pockets across the city (City Development Plan, quoted in [2]). The 2025 letter adds Adhartal, Gohalpur, Wright Town and Sadar.

**Open chambers are a live issue.** On 1 September 2026 The Hitavada reported deep chambers left uncovered after cleaning and hidden by rainwater, and residents asking for a citywide survey [3]. In April 2025 a dog fell into one near Dhanvantari Nagar [4]. A cow fell into an unfinished one in Bhukamp Colony in 2023 [5].

## 2. Flood events

| Date | Rain | What was reported | Source |
|---|---|---|---|
| 2 Jul 2019 | 108.2 mm | Knee-deep water in about two dozen named localities; all of Civic Centre waterlogged | [6] |
| 27 Jun 2024 | not given | Control room complaints from Garha, Gupteshwar, Madan Mahal, Adhartal, Dhanvantari Nagar, Damoh Naka, Medical | [7] |
| 22 Jul 2024 | 119.6 mm | Sector D, Dhanvantari Nagar submerged; corporator says it has happened for 15 years | [8] |
| 9 Jun 2026 | not given | About 90 minutes of rain; 1.5 to 2 feet of water; car stuck in Madan Mahal underbridge | [9] |
| 29 Jul 2026 | 24.9 mm in 24 h | "Severe waterlogging in low-lying areas" | [10] |
| 22 Aug 2026 | four days of rain | Sainik Society, Ganga Nagar, New Ramnagar flooded; 13 Bargi dam gates open; Narmada ghats submerged | [11] |

The app maps 23 localities whose position we could confirm in OpenStreetMap. Not mapped, because we could not confirm where they are: Gohalpur, Baldev Bagh, Jagdamba Colony, Sainik Society, Ganga Nagar, New Ramnagar, Mother Teresa Nagar, Bhukamp Colony and others. **Local knowledge can fix this:** add them to `data/localities.json`, then run `ai/retrain.sh`.

## 3. Standards used

- **Rain classes (IMD, 24 hours):** heavy 64.5–115.5 mm, very heavy 115.6–204.4 mm, extremely heavy 204.5 mm or more [12].
- **Depth and vehicles:** small cars can float in 0.3 m of still water, large 4WDs in 0.5 m [13].
- **Safety advice:** NDMA urban flood dos and don'ts, as published in [14].
- **Runoff:** USDA SCS curve numbers for soil group D. A Jabalpur study describes the local soil as black cotton soil [15] (read only as a search summary).
- **Flow:** local inertial shallow-water equations, Bates, Horritt and Fewtrell 2010 [16] (equation from our own knowledge, paper not opened).

## 4. Open-source projects we looked at

| Project | Licence | What it does | Used here? |
|---|---|---|---|
| [osm-in/flood-map](https://github.com/osm-in/flood-map) | MIT | Crowdsourced flooded streets, made for Indian cities | Idea only: tap the map to report |
| [letmaik/floodit](https://github.com/letmaik/floodit) | Unlicense | Flood grid on a Leaflet map with a threshold slider | Idea only: water grid over a web map |
| [openearth/lisflood-fp-bmi](https://github.com/openearth/lisflood-fp-bmi) | GPL-3.0 | Professional flood model | No code: GPL would bind this project. Same published equations, written fresh in Java |
| [shramish2057/HydroForge](https://github.com/shramish2057/HydroForge) | MIT | Urban rain flooding in Julia | No |

No code was copied from any of them. A GitHub search found no flood model for Jabalpur. Libraries: Spring Boot, H2, Next.js, React, Leaflet, FastAPI, scikit-learn, Anek typeface (OFL).

## 5. Phone numbers

| Number | Checked against |
|---|---|
| 100, 101, 108, 181, Red Cross 0761-2626106 | Jabalpur district site, [jabalpur.nic.in/en/helpline](https://jabalpur.nic.in/en/helpline/) |
| 1079 | Barwani district site, [barwani.nic.in](https://barwani.nic.in/en/disaster-management/), listed there as a toll-free emergency number |
| 1912 | Named as the electricity complaint line in [9] |
| 112 | National emergency number; its official site did not load for us |

We found no reliable number for the Municipal Corporation's flood control room. Directories disagree, so the app does not list one. **Ask the Corporation and add it.**

## Sources

1. [Joint Committee report, NGT O.A. 625/2024](https://www.greentribunal.gov.in/sites/default/files/news_updates/REPORT%20OF%20JOINT%20COMMITTEE%20IN%20OA%20NO.%20625%20of%202024%20NEWS%20ITEM%20TITLED%20JABALPUR%20NALO%20KE%20PAKKA%20KARNE%20MEI%20PAUNE%20CHAR%20SAU%20CRORE%20KAHRCH%20AUR%20WORK%20AB%20BHI%20ADHURA.pdf)
2. [Municipal Corporation affidavit, NGT O.A. 223/2025](https://www.greentribunal.gov.in/sites/default/files/news_updates/AFFIDAVIT%20BY%20R-1%20JABALPUR%20MC%20IN%20OA%20NO.%20223%20of%202025%20NEWS%20ITEM%20TITLED%20YEH%20BHI%20AJAB%20CRORE%20KE%20BANE%20NAALE%20MEIN%20BHARA%20MALBA%20AGAL%20BAGAL%20SE%20NIKAL%20RAHA%20PAANI.pdf)
3. [Open drain chambers and uncovered nullahs, The Hitavada, 1 Sep 2026](https://www.thehitavada.com/Encyc/2026/9/1/open-drain-chambers-uncovered-nullahs.html)
4. [Open sewer chambers pose danger, Free Press Journal, 26 Apr 2025](https://www.freepressjournal.in/bhopal/open-sewer-chambers-pose-danger-to-commuters-and-animals-in-mps-jabalpur)
5. [Rainfall exposes negligence in sewer line project, The Hitavada, 3 Jul 2023](https://thehitavada.com/Encyc/2023/7/3/Rainfall-exposes-negligence-in-sewer-line-project.html)
6. [Torrential rains, The Hitavada, 3 Jul 2019](https://www.thehitavada.com/Encyc/2019/7/3/Torrential-rains-throw-life-out-of-gear-in-city.html)
7. [Season's first downpour, The Hitavada, 28 Jun 2024](https://thehitavada.com/Encyc/2024/6/28/Season-s-first-downpour-exposes-JMC-s-tall-claims-inundates-many-areas.html)
8. [Inundated, The Hitavada, 23 Jul 2024](https://thehitavada.com/Encyc/2024/7/23/Inundated.html)
9. [First rain exposes preparations, Palpal India, 10 Jun 2026 (Hindi)](https://www.palpalindia.com/2026/06/10/madhya-pradesh-Jabalpur-first-rain-exposed-city-lack-of-preparedness-waterlogging-power-outages-and-fallen-trees-bringing-city-to-standstill..html)
10. [Intermittent rainfall, The Hitavada, 30 Jul 2026](https://www.thehitavada.com/Encyc/2026/7/30/intermittent-rainfall-throws-life-out-of-gear-in-city.html)
11. [Narmada submerges ghats, ETV Bharat, 22 Aug 2026 (Hindi)](https://www.etvbharat.com/hi/state/jabalpur-heavy-rainfall-narmada-river-submerges-gwarighat-tilwara-bhedaghat-bargi-dam-gates-open-mps26082203502)
12. [IMD colour-coded alerts, Business Standard](https://www.business-standard.com/india-news/imd-colour-coded-weather-alerts-red-orange-yellow-monsoon-125052700761_1.html) (read as a search summary)
13. [Vehicle Stability Testing for Flood Flows, UNSW WRL TR 2017/07](https://www.unsw.edu.au/content/dam/pdfs/engineering/civil-environmental/water-research-laboratory/publications/WRL-TR2017-07-Vehicle-Stability-Testing-for-Flood-Flows.pdf)
14. [NDMA urban flood advice, Free Press Journal](https://www.freepressjournal.in/india/how-to-protect-yourself-from-urban-floods-ndma-releases-list-of-dos-and-donts-check-here-now)
15. [Kanari River runoff study, JNKVV Jabalpur](https://nahep.icar.gov.in/KMS/UploadKC1/958d9471-4c10-47e7-87a0-091a9f97dd47/2.Ayushi%20trivedi%20Runoff%20Estimation%20by%20Integration%20of%20GIS%20and%20SCS-CN%20Method%20for%20Kanari%20River%20Watershed.pdf)
16. [Bates, Horritt and Fewtrell 2010](https://doi.org/10.1016/j.jhydrol.2010.03.027)

Map data: Copernicus DEM GLO-30, ESA WorldCover 2021, OpenStreetMap contributors (ODbL). Weather: Open-Meteo (CC BY 4.0) with ECMWF ensemble.

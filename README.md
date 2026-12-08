# Monsoon Shield Jabalpur

Monsoon Shield shows where Jabalpur is likely to flood, how deep the water could get, and what to do about it. It works in English and Hindi, on a phone or a computer.

It is a student prototype. Only the India Meteorological Department and the district administration issue real warnings.

## What it does

| Page | What you can do there |
|---|---|
| **Simulate** | Replay real storms or set your own rain, and watch the water spread over the city. Compare clean, half-blocked and choked drains. Turn the result into a drill warning to share on WhatsApp, copy or hear read aloud. |
| **Forecast** | See rain for the next three days and the chance that each of 23 flood-prone places floods. |
| **Report** | Mark an open chamber, blocked drain, waterlogging, fallen wire or fallen tree on the map. Others can confirm it or say it is fixed. |
| **Get help** | Find emergency numbers, hospitals and safety advice. |
| **Evidence** | Read what the city's drainage documents show, how well the model does, and what it gets wrong. |

## Run it

You need Java 17 or newer, Maven, Node.js, npm and [uv](https://docs.astral.sh/uv/). Then:

```bash
./start.sh
```

Open http://localhost:3000. The first run takes a few minutes because it downloads packages. Press Ctrl+C to stop everything.

The app uses ports 3000, 8010 and 8080. The live forecast needs internet access. The simulation does not.

## Five-minute demo

1. **Simulate, 2 July 2019.** Press play. Water collects along the Omti nallah and around Civic Centre, which was reported flooded that day.
2. **Set 60 mm over 3 hours, then switch the drains from Clean to Choked.** At Civic Centre the simulated depth goes from 17 cm to 39 cm. This is the case for cleaning drains before June.
3. **Click Civic Centre.** The curve shows how much rain it takes to flood that place in each drain state.
4. **Make a warning message.** Switch to Hindi and press "Read aloud".
5. **Report an open chamber** on the map.
6. **Finish on Evidence.** Show the model's score and its misses before the judges ask.

In the dry season the Forecast page correctly shows no flooding, so use Simulate to show a storm.

## How it works

```
Next.js  :3000  ──►  Spring Boot  :8080  ──►  Python AI  :8010
pages and map        flood physics,           fast copy of the
                     reports, forecast        flood physics
                          │
                          └──►  Open-Meteo (live rain forecast)
```

- **Flood physics (Java).** The city is split into 72,624 squares of 60 m. Rain falls on each one, the soil absorbs some, drains carry some to a nallah, and the rest flows downhill by the local inertial shallow-water equations (Bates and others, 2010).
- **AI (Python).** One simulation takes a few seconds, which is too slow for the 153 storms in each forecast (51 versions of three days). A Gaussian process trained on 320 simulated storms answers at once.
- **Drain map.** Nallah and drain routes were traced from the Municipal Corporation's own map, published in a National Green Tribunal report.

| Folder | Contents |
|---|---|
| `backend/` | Spring Boot API and flood engine |
| `frontend/` | Next.js app |
| `ai/` | AI service, training code and the scripts that built the map data |
| `data/` | Terrain, drains, roads, hospitals and flood records the app reads |
| `docs/RESEARCH.md` | Findings, flood events and sources |

## How good is it?

**Against real floods, modest.** We compared 23 places named in flood reports with 600 random built-up points. Given one of each, the model puts deeper water at the reported place about 65% of the time. Guessing scores 50%, and so does ground height alone. The 90% range for the 2019 storm is 56% to 74%.

**The AI against the simulation, close.** On 80 storms it had not seen, its depth was off by 0.3 cm on average. This measures how well it copies the simulation, so it shares the simulation's mistakes.

## Limits

- **It misses some places.** Garha, Gupteshwar and Sadar flood in reality but stay mostly dry in the model. Any place with a flood record therefore goes on watch in heavy rain.
- **It misses small storms.** 24.9 mm caused waterlogging in July 2026, but the model stays almost dry.
- **Drain condition is assumed.** No public survey says how blocked each drain is. The forecast assumes half blocked.
- **Some storm details are estimates.** The 5-hour length of the 2019 storm and the 45 mm for 9 June 2026 are ours.
- **Street heights are rough.** Satellite terrain includes roofs and can be metres out.
- **Narmada floods from Bargi dam releases are not modelled.**
- **The Municipal Corporation's flood control room number is missing.** Directories disagree, so confirm it with the Corporation and add it.
- **Reports are open to anyone.** There is no login or moderation, which a public launch would need.

## Tests

```bash
(cd backend && mvn test)
(cd ai && uv run --group dev pytest)
(cd frontend && npm run format:check && npm run lint && npm run typecheck && npm test && npm run build)
```

GitHub runs all of these on every push to main and every pull request (`.github/workflows/test.yml`).

After changing the flood engine or the terrain, run `ai/retrain.sh` to rebuild the AI model and the scores. It takes about 20 minutes.

## Security and privacy

- **No accounts and no names.** Reports hold a place, a type, a time and an optional note. The form asks people to leave out names and phone numbers.
- **One vote each.** A hazard leaves the map when two visitors say it is fixed. The server tells visitors apart by a salted hash of their address, kept only in memory. People who share one internet connection count as one visitor.
- **Limits per visitor.** The backend allows 20 reports or votes and 240 simulations or AI curves a minute. Change them in `backend/src/main/resources/application.yaml`.
- **Browser protection.** Each page view gets its own content security policy (`frontend/proxy.ts`), so injected scripts do not run and other sites cannot frame the app.
- **Private services.** The backend and the AI service listen only on this machine. To open the backend to others, set `MONSOON_ADDRESS`.
- **Checked model file.** The AI service opens `emulator.joblib` only if it matches `emulator.sha256`.

## Live site and updates

The app runs at https://forecast.squem.com as three Docker containers (`compose.yaml`) behind nginx. `deploy/nginx.conf` is the nginx site before certbot added HTTPS to it. It limits how fast one visitor can run storms or send reports.

To update the live site, copy the project folders to `/opt/monsoon-shield` on the server, then run this there:

```bash
cd /opt/monsoon-shield && docker compose up -d --build
```

For about two minutes after a restart the server works out the storms offered as buttons, so they open quickly. Any other storm takes around 10 seconds there.

Reports are kept in the `monsoon-shield_reports` Docker volume. `docker compose down -v` deletes them, so leave out `-v`.

## Data credits

Roads and hospitals © OpenStreetMap contributors. Terrain: Copernicus DEM GLO-30. Land cover: ESA WorldCover 2021. Forecast: Open-Meteo and ECMWF. Drains: Jabalpur Municipal Corporation map in NGT O.A. 625/2024.

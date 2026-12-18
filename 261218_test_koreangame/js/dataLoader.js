// Loads all static JSON datasets (no live external API calls)

export async function loadGameData() {
  const [placesData, stationsData, wordsData, scenariosData, phoneticsData] = await Promise.all([
    fetchJson('./data/places.json'),
    fetchJson('./data/stations.json'),
    fetchJson('./data/words.json'),
    fetchJson('./data/scenarios.json'),
    fetchJson('./data/phonetics.json')
  ]);

  const wordsById = Object.fromEntries(wordsData.words.map((w) => [w.id, w]));
  const scenariosById = Object.fromEntries(scenariosData.scenarios.map((s) => [s.id, s]));
  const stationsById = Object.fromEntries(stationsData.stations.map((st) => [st.id, st]));
  const placesById = Object.fromEntries(placesData.places.map((p) => [p.id, p]));

  return {
    raw: { placesData, stationsData, wordsData, scenariosData, phoneticsData },
    places: placesData.places,
    stations: stationsData.stations,
    line: stationsData.line,
    words: wordsData.words,
    scenarios: scenariosData.scenarios,
    phonetics: phoneticsData,
    placesById,
    stationsById,
    wordsById,
    scenariosById
  };
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load ${url}: HTTP ${res.status}`);
  }
  return res.json();
}

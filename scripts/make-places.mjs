// Makes the small place lists the signup form uses, from the open source package @countrystatecity/countries (ODbL).
// The package is 65 MB, so it is not installed in this project. To update the lists:
//   1. In an empty folder: npm install @countrystatecity/countries
//   2. Here: node scripts/make-places.mjs <that folder>/node_modules/@countrystatecity/countries/dist/data
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const source = process.argv[2];
const read = (...path) => JSON.parse(readFileSync(join(source, ...path), "utf8"));
const byName = (a, b) => a.localeCompare(b, "en");
const countries = {};
mkdirSync("public/places", { recursive: true });

for (const folder of readdirSync(source)) {
  if (!existsSync(join(source, folder, "meta.json"))) continue;
  const { name, iso2 } = read(folder, "meta.json");
  const states = existsSync(join(source, folder, "states.json")) ? read(folder, "states.json") : [];
  const folders = readdirSync(join(source, folder));
  const places = states
    .map((state) => {
      const home = folders.find((item) => item.endsWith(`-${state.iso2}`) && existsSync(join(source, folder, item, "cities.json")));
      // India's list also has districts as places of their own, such as "Lucknow District".
      const cities = (home ? read(folder, home, "cities.json") : []).filter((city) => iso2 !== "IN" || !city.name.endsWith(" District"));
      // The largest first, so most people find theirs without typing.
      cities.sort((a, b) => (b.population ?? 0) - (a.population ?? 0) || byName(a.name, b.name));
      return [state.name, [...new Set(cities.map((city) => city.name))]];
    })
    .sort((a, b) => byName(a[0], b[0]));
  // A country without states is its own only state, so the form works the same everywhere.
  const list = places.length ? places : [[name, []]];
  writeFileSync(`public/places/${iso2}.json`, JSON.stringify(list));
  countries[iso2] = [name, list.map(([state]) => state)];
}
writeFileSync("lib/server/countries.json", JSON.stringify(countries));
console.log(Object.keys(countries).length, "countries");

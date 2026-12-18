/** Without capitals and marks, so "Orai" finds "Orāi". */
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Names that start with the typed text come first, then those that have it anywhere. The given order is kept. */
export function findPlaces(names: string[], typed: string, most = 50): string[] {
  const wanted = plain(typed);
  if (!wanted) return names.slice(0, most);
  const start: string[] = [];
  const inside: string[] = [];
  for (const name of names) {
    const at = plain(name).indexOf(wanted);
    if (at === 0) start.push(name);
    else if (at > 0) inside.push(name);
  }
  return [...start, ...inside].slice(0, most);
}

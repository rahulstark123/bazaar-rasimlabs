import "server-only";
import { getCountries, getCountryCallingCode } from "libphonenumber-js/mobile";
import { HOME_COUNTRY } from "@/lib/world-phone";
import places from "./countries.json";

export type Country = { code: string; name: string };
export type DialCountry = Country & { dial: string };

/** Each country's name and states. Cities are in public/places, one file for each country. Made by scripts/make-places.mjs. */
const COUNTRY = new Map(Object.entries(places as unknown as Record<string, [name: string, states: string[]]>));
const names = new Intl.DisplayNames("en", { type: "region" });
/** India first, then by name. */
const inOrder = <T extends Country>(list: T[]) => list.sort((a, b) => Number(b.code === HOME_COUNTRY) - Number(a.code === HOME_COUNTRY) || a.name.localeCompare(b.name, "en"));

export const COUNTRIES: Country[] = inOrder([...COUNTRY].map(([code, [name]]) => ({ code, name })));
export const DIAL_COUNTRIES: DialCountry[] = inOrder(getCountries().map((code) => ({ code, name: names.of(code) ?? code, dial: `+${getCountryCallingCode(code)}` })));

/** States, provinces or regions of a country. Null for a country we do not know. */
export const statesOf = (country: string): string[] | null => COUNTRY.get(country)?.[1] ?? null;

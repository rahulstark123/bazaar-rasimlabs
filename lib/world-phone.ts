import { isSupportedCountry, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/mobile";
import { phoneSchema } from "@/lib/phone-schema";

export const HOME_COUNTRY = "IN";

/** A mobile number of any country, like +971501234567. Null when it is not one. A number that starts with + keeps its own country. */
export function toPhone(value: string, country: string = HOME_COUNTRY): string | null {
  if (country === HOME_COUNTRY) {
    const indian = phoneSchema.safeParse(value);
    if (indian.success) return indian.data;
  }
  if (!isSupportedCountry(country)) return null;
  const read = parsePhoneNumberFromString(value, { defaultCountry: country as CountryCode, extract: false });
  return read?.isValid() ? read.number : null;
}

export const countryOfPhone = (phone: string | null) => (phone && parsePhoneNumberFromString(phone)?.country) || HOME_COUNTRY;

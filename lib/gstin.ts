/** A GSTIN is 15 characters: state code, PAN, a serial, "Z" and a check character. */
const STATES: Record<string, string> = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana", "07": "Delhi",
  "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur",
  "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh",
  "23": "Madhya Pradesh", "24": "Gujarat", "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra", "29": "Karnataka", "30": "Goa",
  "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry", "35": "Andaman and Nicobar Islands", "36": "Telangana",
  "37": "Andhra Pradesh", "38": "Ladakh",
};
const SYMBOLS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** The last character, worked out from the first 14. It catches typing mistakes. */
export function gstinCheck(first14: string): string {
  let sum = 0;
  [...first14].forEach((symbol, position) => {
    const product = SYMBOLS.indexOf(symbol) * (position % 2 ? 2 : 1);
    sum += Math.floor(product / 36) + (product % 36);
  });
  return SYMBOLS[(36 - (sum % 36)) % 36];
}

export const stateCode = (gstin: string) => gstin.slice(0, 2);
export const stateName = (gstin: string): string | undefined => STATES[stateCode(gstin)];

export const isGstin = (text: string) => /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(text) && Boolean(stateName(text)) && gstinCheck(text.slice(0, 14)) === text[14];

import {
  countries as packageCountries,
  type CountryInterface,
} from "country-codes-flags-phone-codes";

export type PhoneCountry = {
  code: string;
  name: string;
  dial: string;
  flag: string;
};

function toPhoneCountry(country: CountryInterface): PhoneCountry {
  return {
    code: country.code,
    name: country.name,
    dial: country.dialCode,
    flag: country.flag,
  };
}

/** Full country list from `country-codes-flags-phone-codes` (name, ISO code, dial, flag). */
export const PHONE_COUNTRIES: PhoneCountry[] = [...packageCountries]
  .map(toPhoneCountry)
  .filter((country) => Boolean(country.code && country.dial && country.flag))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

export const DEFAULT_PHONE_COUNTRY =
  PHONE_COUNTRIES.find((c) => c.code === "PK") ?? PHONE_COUNTRIES[0];

export function findPhoneCountry(code: string): PhoneCountry {
  return PHONE_COUNTRIES.find((c) => c.code === code) ?? DEFAULT_PHONE_COUNTRY;
}

export function formatE164(dial: string, nationalDigits: string): string {
  const dialDigits = dial.replace(/\D/g, "");
  const local = nationalDigits.replace(/\D/g, "").replace(/^0+/, "");
  return `+${dialDigits}${local}`;
}

export function searchPhoneCountries(query: string): PhoneCountry[] {
  const q = query.trim().toLowerCase();
  if (!q) return PHONE_COUNTRIES;
  return PHONE_COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.dial.includes(q) ||
      c.code.toLowerCase().includes(q),
  );
}

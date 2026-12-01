"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import {
  AuthFieldShell,
  authInputClass,
  authInputCompactClass,
} from "@/components/auth/AuthFields";
import { CountryFlag } from "@/components/auth/CountryFlag";
import { cn } from "@/lib/cn";
import {
  findPhoneCountry,
  formatE164,
  searchPhoneCountries,
  type PhoneCountry,
} from "@/lib/phoneCountries";
import { validatePhoneDigits } from "@/lib/authValidation";

type PhoneCountryInputProps = {
  countryCode: string;
  nationalNumber: string;
  onCountryChange: (code: string) => void;
  onNumberChange: (value: string) => void;
  error?: string;
  compact?: boolean;
  disabled?: boolean;
  id?: string;
};

export function PhoneCountryInput({
  countryCode,
  nationalNumber,
  onCountryChange,
  onNumberChange,
  error,
  compact,
  disabled,
  id = "phone",
}: PhoneCountryInputProps) {
  const country = findPhoneCountry(countryCode);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const countries = useMemo(() => searchPhoneCountries(query), [query]);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    const focusTimer = window.setTimeout(() => searchRef.current?.focus(), 0);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  function selectCountry(next: PhoneCountry) {
    onCountryChange(next.code);
    setOpen(false);
    setQuery("");
  }

  return (
    <AuthFieldShell id={id} label="Phone number" error={error} compact={compact}>
      <div
        ref={rootRef}
        className={cn(
          "relative flex rounded-xl border bg-white",
          error
            ? "border-[#f0a8b8] focus-within:border-[#e35d7a]"
            : "border-[#e8e1f1] focus-within:border-[#a66aff] focus-within:shadow-[0_0_0_4px_rgba(139,61,255,0.10)]",
        )}
      >
        <button
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((value) => !value)}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 border-0 border-r border-[#e8e1f1] bg-[#faf8ff] px-2.5 font-sans text-[12px] font-semibold text-[#30283d] outline-none transition hover:bg-[#f3eefc] disabled:opacity-60",
            compact ? "h-10 min-w-[6.75rem]" : "h-11 min-w-[7.25rem]",
          )}
        >
          <CountryFlag code={country.code} title={country.name} />
          <span>{country.dial}</span>
          <ChevronDown
            className={cn(
              "ml-auto h-3.5 w-3.5 text-[#9a93a8] transition",
              open && "rotate-180",
            )}
            strokeWidth={2.2}
            aria-hidden
          />
        </button>

        <input
          id={id}
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          disabled={disabled}
          value={nationalNumber}
          placeholder="300 1234567"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) =>
            onNumberChange(e.target.value.replace(/[^\d\s()-]/g, ""))
          }
          className={cn(
            compact ? authInputCompactClass : authInputClass,
            "flex-1 rounded-none border-0 shadow-none focus:shadow-none",
          )}
        />

        {open ? (
          <div
            className="absolute top-[calc(100%+0.4rem)] left-0 z-40 w-[min(100%,22rem)] overflow-hidden rounded-2xl border border-[#ebe4f5] bg-white shadow-[0_18px_40px_rgba(40,20,70,0.16)]"
            role="presentation"
          >
            <div className="border-b border-[#efeaf8] p-2">
              <label className="relative block">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#9a93a8]"
                  strokeWidth={2.2}
                  aria-hidden
                />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search country or code"
                  className="h-9 w-full rounded-xl border border-[#e8e1f1] bg-[#faf8ff] pr-3 pl-8 font-sans text-[12px] text-[#171126] outline-none placeholder:text-[#aaa2b5] focus:border-[#a66aff]"
                />
              </label>
            </div>

            <ul
              id={listId}
              role="listbox"
              aria-label="Country calling codes"
              className="max-h-56 overflow-y-auto overscroll-contain py-1"
            >
              {countries.length === 0 ? (
                <li className="px-3 py-4 text-center font-sans text-[12px] text-[#8b849c]">
                  No countries match “{query}”.
                </li>
              ) : (
                countries.map((item) => {
                  const selected = item.code === country.code;
                  return (
                    <li key={item.code} role="option" aria-selected={selected}>
                      <button
                        type="button"
                        onClick={() => selectCountry(item)}
                        className={cn(
                          "flex w-full items-center gap-2.5 px-3 py-2 text-left transition hover:bg-[#f6f2fc]",
                          selected && "bg-[#f3eefc]",
                        )}
                      >
                        <CountryFlag code={item.code} title={item.name} />
                        <span className="min-w-0 flex-1 truncate font-sans text-[12px] font-medium text-[#30283d]">
                          {item.name}
                        </span>
                        <span className="shrink-0 font-sans text-[12px] font-semibold text-[#6e687b]">
                          {item.dial}
                        </span>
                        {selected ? (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-[#7c3aed]"
                            strokeWidth={2.4}
                            aria-hidden
                          />
                        ) : (
                          <span className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        ) : null}
      </div>

      <p className="mt-1 flex items-center gap-1.5 font-sans text-[10px] text-[#9a93a8]">
        <CountryFlag code={country.code} title={country.name} />
        <span>
          {country.name} · saved as {previewE164(country, nationalNumber)}
        </span>
      </p>
    </AuthFieldShell>
  );
}

function previewE164(country: PhoneCountry, national: string) {
  const digits = national.replace(/\D/g, "");
  if (!digits) return `${country.dial}…`;
  return formatE164(country.dial, digits);
}

export function resolvePhoneValue(
  countryCode: string,
  nationalNumber: string,
): { phone: string; error: string | null } {
  const country = findPhoneCountry(countryCode);
  const digits = nationalNumber.replace(/\D/g, "").replace(/^0+/, "");
  const error = validatePhoneDigits(digits);
  if (error) return { phone: "", error };
  return { phone: formatE164(country.dial, digits), error: null };
}

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Globe, Phone } from 'lucide-react';
import { COUNTRIES } from '../data/countries';

interface CountryPhoneFieldProps {
  countryCode: string;
  onChangeCountryCode: (code: string) => void;
  localNumber: string;
  onChangeLocalNumber: (value: string) => void;
  idPrefix?: string;
}

export const CountryPhoneField: React.FC<CountryPhoneFieldProps> = ({
  countryCode,
  onChangeCountryCode,
  localNumber,
  onChangeLocalNumber,
  idPrefix = 'contact',
}) => {
  const selectedCountry = COUNTRIES.find((c) => c.code === countryCode) || COUNTRIES[0];
  const digitsOnly = localNumber.replace(/\D/g, '');
  const isReady = digitsOnly.length >= 5;

  return (
    <div className="space-y-3 rounded-2xl border border-[#EAE2E0] bg-[#FAF8F7] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#1D1718] inline-flex items-center gap-1.5">
          <Globe className="w-3.5 h-3.5 text-[#A82848]" />
          <span>Contact Country &amp; Phone Number</span>
        </span>
        <AnimatePresence mode="wait">
          {isReady ? (
            <motion.span
              key="valid-phone"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.18 }}
              className="text-[11px] font-medium text-[#1F7A52] inline-flex items-center gap-1"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">
                {selectedCountry.dialCode} {localNumber.trim()}
              </span>
            </motion.span>
          ) : (
            <motion.span
              key="hint-phone"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-[11px] text-[#6F6164]"
            >
              Select country first
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* Step 1: Country Name First */}
      <div>
        <label
          htmlFor={`${idPrefix}-country`}
          className="block text-xs font-medium text-[#6F6164] mb-1.5"
        >
          1. Country Name
        </label>
        <select
          id={`${idPrefix}-country`}
          value={selectedCountry.code}
          onChange={(e) => onChangeCountryCode(e.target.value)}
          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-white text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848] transition-colors cursor-pointer"
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.flag} {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Step 2: Animated Auto-Updated Country Code + Phone Input */}
      <div>
        <label
          htmlFor={`${idPrefix}-phone`}
          className="block text-xs font-medium text-[#6F6164] mb-1.5"
        >
          2. Phone Number (country code updates automatically)
        </label>
        <div className="flex items-stretch gap-2">
          <div
            aria-live="polite"
            className="min-w-[96px] px-3 rounded-xl border border-[#F3D2DA] bg-[#FDF2F4] flex items-center justify-center overflow-hidden shrink-0"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedCountry.code}
                initial={{ opacity: 0, y: 10, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                className="flex items-center gap-1.5"
              >
                <span className="text-base leading-none">{selectedCountry.flag}</span>
                <span className="font-mono tabular-nums text-sm font-semibold text-[#A82848]">
                  {selectedCountry.dialCode}
                </span>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="relative flex-1">
            <Phone className="w-3.5 h-3.5 text-[#6F6164] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id={`${idPrefix}-phone`}
              type="tel"
              required
              maxLength={22}
              value={localNumber}
              onChange={(e) => {
                // Allow digits, spaces, dashes, parentheses
                const cleaned = e.target.value.replace(/[^0-9()\-\s]/g, '');
                onChangeLocalNumber(cleaned);
              }}
              placeholder="300 1234567"
              className="w-full min-h-[44px] pl-9 pr-3.5 py-2.5 rounded-xl border border-[#EAE2E0] bg-white font-mono text-sm text-[#1D1718] focus:outline-none focus:border-[#A82848] transition-colors"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

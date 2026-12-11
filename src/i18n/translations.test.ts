import { describe, expect, it } from 'vitest';
import { TRANSLATIONS } from './translations';

describe('i18n completeness', () => {
  it('defines every English key in Tamil and Hindi with non-empty strings', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    expect(Object.keys(TRANSLATIONS.ta).sort()).toEqual(enKeys);
    expect(Object.keys(TRANSLATIONS.hi).sort()).toEqual(enKeys);

    for (const lang of ['en', 'ta', 'hi'] as const) {
      for (const key of enKeys) {
        const val = TRANSLATIONS[lang][key as keyof typeof TRANSLATIONS.en];
        expect(typeof val).toBe('string');
        expect(val.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

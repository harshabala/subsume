/** Clocks that belong to one country. A browser's language says little about where it is. */
const CLOCKS: Record<string, string> = {
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Asia/Singapore': 'SG',
  'Asia/Dubai': 'AE', 'Europe/Berlin': 'DE', 'Europe/Paris': 'FR', 'Europe/Madrid': 'ES', 'Europe/Rome': 'IT',
  'Europe/Amsterdam': 'NL', 'Europe/Stockholm': 'SE', 'America/Sao_Paulo': 'BR', 'America/Mexico_City': 'MX',
  'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Africa/Johannesburg': 'ZA', 'Pacific/Auckland': 'NZ', 'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU', 'America/Toronto': 'CA', 'America/Vancouver': 'CA',
};

/** Where the owner probably watches, until they say. Worked out on this device. */
export const guessRegion = (): string => CLOCKS[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? 'US';

export const regionName = (code: string): string => new Intl.DisplayNames(undefined, { type: 'region' }).of(code) ?? code;
/** As it reads in a sentence. */
export const inRegion = (code: string): string => `in ${/^(US|GB|AE|NL)$/.test(code) ? 'the ' : ''}${regionName(code)}`;

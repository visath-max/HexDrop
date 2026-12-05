import type { ActiveAmbience, AmbienceMode, FestivalKind } from '../types/hexdrop';

const DAY_MS = 86400000;

const DIWALI_DATES: Record<number, readonly [number, number]> = {
  2025: [10, 20],
  2026: [11, 8],
  2027: [10, 29],
  2028: [10, 17],
  2029: [11, 5],
  2030: [10, 26],
  2031: [11, 14],
  2032: [11, 2],
  2033: [10, 22],
  2034: [11, 10],
  2035: [10, 30],
  2036: [10, 19],
  2037: [11, 7],
  2038: [10, 27],
  2039: [10, 17],
  2040: [11, 4]
};

export const AMBIENCE_LABELS: Record<AmbienceMode, string> = {
  auto: 'Auto',
  winter: 'Winter Snow',
  christmas: 'Christmas',
  pongal: 'Pongal',
  diwali: 'Diwali',
  ramadan: 'Ramadan / Eid',
  off: 'Off'
};

export const FESTIVAL_GREETINGS: Record<FestivalKind, string> = {
  christmas: 'Merry Christmas',
  pongal: 'Happy Pongal',
  diwali: 'Happy Diwali',
  ramadan: 'Ramadan & Eid'
};

export function isWinterMonth(date = new Date()): boolean {
  const month = date.getMonth();
  return month === 11 || month === 0 || month === 1;
}

function isDiwaliWindow(date: Date): boolean {
  const localDayMs = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  for (const year of [date.getFullYear() - 1, date.getFullYear(), date.getFullYear() + 1]) {
    const entry = DIWALI_DATES[year];
    if (!entry) continue;
    const targetDayMs = Date.UTC(year, entry[0] - 1, entry[1]);
    if (Math.abs(localDayMs - targetDayMs) <= DAY_MS) {
      return true;
    }
  }
  return false;
}

function isRamadanOrEidWindow(date: Date): boolean {
  try {
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      month: 'numeric',
      day: 'numeric'
    });
    const calendar = formatter.resolvedOptions().calendar;
    if (!calendar || !calendar.startsWith('islamic')) {
      return false;
    }
    const parts = formatter.formatToParts(date);
    const monthPart = parts.find((part) => part.type === 'month')?.value;
    const dayPart = parts.find((part) => part.type === 'day')?.value;
    const hijriMonth = Number(monthPart);
    const hijriDay = Number(dayPart);
    if (!Number.isFinite(hijriMonth) || !Number.isFinite(hijriDay)) {
      return false;
    }
    if (hijriMonth === 9) {
      return true;
    }
    if (hijriMonth === 10 && hijriDay >= 1 && hijriDay <= 3) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function getFestivalForDate(date = new Date()): FestivalKind | null {
  const month = date.getMonth();
  const day = date.getDate();

  if (month === 11 && day >= 20 && day <= 26) {
    return 'christmas';
  }
  if (month === 0 && day >= 13 && day <= 17) {
    return 'pongal';
  }
  if (isDiwaliWindow(date)) {
    return 'diwali';
  }
  if (isRamadanOrEidWindow(date)) {
    return 'ramadan';
  }
  return null;
}

export function resolveAmbience(
  mode: AmbienceMode,
  date = new Date()
): {
  active: ActiveAmbience | null;
  festival: FestivalKind | null;
  snowEnabled: boolean;
} {
  if (mode === 'off') {
    return { active: null, festival: null, snowEnabled: false };
  }
  if (mode === 'winter') {
    return { active: 'winter', festival: null, snowEnabled: true };
  }
  if (mode === 'christmas') {
    return { active: 'christmas', festival: 'christmas', snowEnabled: true };
  }
  if (mode === 'pongal' || mode === 'diwali' || mode === 'ramadan') {
    return { active: mode, festival: mode, snowEnabled: false };
  }

  const festival = getFestivalForDate(date);
  if (festival) {
    return {
      active: festival,
      festival,
      snowEnabled: isWinterMonth(date)
    };
  }
  if (isWinterMonth(date)) {
    return { active: 'winter', festival: null, snowEnabled: true };
  }
  return { active: null, festival: null, snowEnabled: false };
}

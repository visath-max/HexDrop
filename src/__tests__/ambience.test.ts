import { describe, expect, it } from 'vitest';
import {
  AMBIENCE_LABELS,
  FESTIVAL_GREETINGS,
  getFestivalForDate,
  isWinterMonth,
  resolveAmbience,
} from '../utils/ambience';

describe('ambience and festival calendar', () => {
  it('detects winter months (Dec, Jan, Feb)', () => {
    expect(isWinterMonth(new Date(2026, 11, 5))).toBe(true);
    expect(isWinterMonth(new Date(2026, 0, 15))).toBe(true);
    expect(isWinterMonth(new Date(2026, 1, 20))).toBe(true);
    expect(isWinterMonth(new Date(2026, 2, 1))).toBe(false);
    expect(isWinterMonth(new Date(2026, 6, 15))).toBe(false);
    expect(isWinterMonth(new Date(2026, 10, 8))).toBe(false);
  });

  it('detects Christmas, Pongal, Diwali, and Ramadan/Eid windows', () => {
    expect(getFestivalForDate(new Date(2026, 11, 25))).toBe('christmas');
    expect(getFestivalForDate(new Date(2026, 11, 20))).toBe('christmas');
    expect(getFestivalForDate(new Date(2026, 11, 27))).toBeNull();

    expect(getFestivalForDate(new Date(2026, 0, 14))).toBe('pongal');
    expect(getFestivalForDate(new Date(2026, 0, 17))).toBe('pongal');
    expect(getFestivalForDate(new Date(2026, 0, 18))).toBeNull();

    expect(getFestivalForDate(new Date(2026, 10, 7))).toBe('diwali');
    expect(getFestivalForDate(new Date(2026, 10, 8))).toBe('diwali');
    expect(getFestivalForDate(new Date(2026, 10, 9))).toBe('diwali');
    expect(getFestivalForDate(new Date(2026, 10, 11))).toBeNull();

    expect(getFestivalForDate(new Date(2026, 2, 10))).toBe('ramadan');
    expect(getFestivalForDate(new Date(2026, 2, 20))).toBe('ramadan');
  });

  it('resolves auto, explicit, and off ambience modes', () => {
    expect(resolveAmbience('off', new Date(2026, 11, 25))).toEqual({
      active: null,
      festival: null,
      snowEnabled: false,
    });
    expect(resolveAmbience('winter', new Date(2026, 6, 15))).toEqual({
      active: 'winter',
      festival: null,
      snowEnabled: true,
    });
    expect(resolveAmbience('christmas', new Date(2026, 6, 15))).toEqual({
      active: 'christmas',
      festival: 'christmas',
      snowEnabled: true,
    });
    expect(resolveAmbience('diwali', new Date(2026, 11, 5))).toEqual({
      active: 'diwali',
      festival: 'diwali',
      snowEnabled: false,
    });
    expect(resolveAmbience('auto', new Date(2026, 11, 5))).toEqual({
      active: 'winter',
      festival: null,
      snowEnabled: true,
    });
    expect(resolveAmbience('auto', new Date(2026, 11, 25))).toEqual({
      active: 'christmas',
      festival: 'christmas',
      snowEnabled: true,
    });
    expect(resolveAmbience('auto', new Date(2026, 0, 14))).toEqual({
      active: 'pongal',
      festival: 'pongal',
      snowEnabled: true,
    });
    expect(resolveAmbience('auto', new Date(2026, 6, 15))).toEqual({
      active: null,
      festival: null,
      snowEnabled: false,
    });

    expect(Object.keys(AMBIENCE_LABELS)).toEqual([
      'auto',
      'winter',
      'christmas',
      'pongal',
      'diwali',
      'ramadan',
      'off',
    ]);
    expect(Object.keys(FESTIVAL_GREETINGS)).toEqual([
      'christmas',
      'pongal',
      'diwali',
      'ramadan',
    ]);
  });
});

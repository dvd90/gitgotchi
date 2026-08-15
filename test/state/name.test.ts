import { describe, expect, it } from 'vitest';
import { MAX_NAME, safeName } from '../../src/state/name.js';

// Built by code point so the control bytes survive editors, linters and diffs.
const ESC = String.fromCharCode(27);
const BEL = String.fromCharCode(7);
const NUL = String.fromCharCode(0);

describe('safeName', () => {
  it('keeps an ordinary name untouched', () => {
    expect(safeName('Pixel')).toBe('Pixel');
    expect(safeName('byte-2 の犬')).toBe('byte-2 の犬');
  });

  it('trims and collapses whitespace', () => {
    expect(safeName('  Pixel   the   Pet  ')).toBe('Pixel the Pet');
  });

  it('leaves no escape byte behind, so no sequence can execute', () => {
    for (const hostile of [
      `${ESC}[31mRed${ESC}[0m`,
      `${ESC}]0;pwned${BEL}Pixel`,
      `${ESC}]0;pwned${ESC}\\Pixel`,
    ]) {
      const cleaned = safeName(hostile);
      expect(cleaned).not.toContain(ESC);
      expect(cleaned).not.toContain(BEL);
    }
  });

  it('turns control whitespace into a space and drops other control bytes', () => {
    expect(safeName('Pi\nxel')).toBe('Pi xel');
    expect(safeName('Pi\txel')).toBe('Pi xel');
    expect(safeName(`Pi${NUL}xel`)).toBe('Pixel');
  });

  it('caps the length', () => {
    expect(safeName('x'.repeat(200))).toHaveLength(MAX_NAME);
  });

  it('returns empty when nothing survives, so callers can fall back', () => {
    expect(safeName('')).toBe('');
    expect(safeName('   ')).toBe('');
    expect(safeName(NUL + NUL)).toBe('');
  });
});

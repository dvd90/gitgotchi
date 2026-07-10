import { render } from 'ink-testing-library';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { Hud } from '../../src/ui/Hud.js';
import { barCells, barColor } from '../../src/ui/bars.js';
import type { VitalStats } from '../../src/state/types.js';

describe('bar cell math', () => {
  it.each([
    [0, 0],
    [5, 1], // half rounds up
    [15, 2],
    [50, 5],
    [100, 10],
  ])('value %i → %i filled cells', (value, cells) => {
    expect(barCells(value)).toBe(cells);
  });

  it('color thresholds: ≥70 green, 30–69 yellow, <30 red', () => {
    expect(barColor(70)).toBe('green');
    expect(barColor(69)).toBe('yellow');
    expect(barColor(30)).toBe('yellow');
    expect(barColor(29)).toBe('red');
  });
});

const vitals: VitalStats = { health: 82, hunger: 45, hygiene: 20, social: 95 };

describe('Hud rendering', () => {
  it('no-color snapshot', () => {
    const { lastFrame } = render(createElement(Hud, { vitals, color: false }));
    expect(lastFrame()).toMatchSnapshot();
  });
});

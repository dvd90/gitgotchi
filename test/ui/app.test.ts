import { render } from 'ink-testing-library';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/ui/App.js';
import { renderPlain } from '../../src/ui/plain.js';
import type { PetState } from '../../src/state/types.js';

const born = 1_700_000_000_000;
const clock = () => born + 12 * 24 * 60 * 60 * 1000; // day 12
const seed = 0;

const state: PetState = {
  schemaVersion: 1,
  name: 'Byte',
  species: 'tabby',
  stage: 'kid',
  born,
  vitals: { health: 82, hunger: 45, hygiene: 20, social: 95 },
  mood: 'grubby',
  lifetime: { checkIns: 30, bestCoverage: 60, longestGreenStreak: 4 },
  history: [],
};

describe('App', () => {
  it('one-shot render snapshot (no color)', () => {
    const { lastFrame } = render(
      createElement(App, { state, clock, seed, frame: 0, color: false }),
    );
    expect(lastFrame()).toMatchSnapshot();
  });

  it('header shows name · stage · day', () => {
    const { lastFrame } = render(
      createElement(App, { state, clock, seed, frame: 0, color: false }),
    );
    expect(lastFrame()).toContain('Byte · kid · day 12');
  });
});

describe('non-TTY plain render', () => {
  it('snapshot', () => {
    expect(renderPlain(state, clock, seed)).toMatchSnapshot();
  });
});

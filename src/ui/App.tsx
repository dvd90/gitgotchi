import { Box, Text } from 'ink';
import { computeMood } from '../engine/mood.js';
import type { PetState } from '../state/types.js';
import { Hud } from './Hud.js';
import { Sprite } from './Sprite.js';
import { ageDays } from './age.js';

export function App({
  state,
  clock,
  seed,
  frame = 0,
  color = true,
}: {
  state: PetState;
  clock: () => number;
  seed: number;
  frame?: 0 | 1;
  color?: boolean;
}) {
  const { flavor } = computeMood(state.vitals, seed);
  const header = `${state.name} · ${state.stage} · day ${ageDays(state.born, clock)}`;

  return (
    <Box flexDirection="column">
      <Text bold>{header}</Text>
      <Sprite species={state.species} stage={state.stage} mood={state.mood} frame={frame} />
      <Text dimColor>{flavor}</Text>
      <Box marginTop={1}>
        <Hud vitals={state.vitals} color={color} />
      </Box>
    </Box>
  );
}

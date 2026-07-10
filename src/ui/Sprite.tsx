import { Box, Text } from 'ink';
import type { Mood, Stage } from '../state/types.js';
import { getSprite } from './sprites/index.js';

export function Sprite({
  species,
  stage,
  mood,
  frame,
}: {
  species: string;
  stage: Stage;
  mood: Mood;
  frame: 0 | 1;
}) {
  const lines = getSprite(species, stage, mood)[frame].split('\n');
  return (
    <Box flexDirection="column">
      {lines.map((line, i) => (
        <Text key={i}>{line}</Text>
      ))}
    </Box>
  );
}

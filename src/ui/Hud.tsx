import { Box, Text } from 'ink';
import type { VitalStats } from '../state/types.js';
import { VITAL_ROWS, barColor, barString } from './bars.js';

export function Hud({ vitals, color }: { vitals: VitalStats; color: boolean }) {
  return (
    <Box flexDirection="column">
      {VITAL_ROWS.map((row) => {
        const value = vitals[row.key];
        return (
          <Box key={row.key}>
            <Text>{`${row.label.padEnd(8)} `}</Text>
            <Text color={color ? barColor(value) : undefined}>{barString(value)}</Text>
            <Text>{` ${String(value).padStart(3)}`}</Text>
          </Box>
        );
      })}
    </Box>
  );
}

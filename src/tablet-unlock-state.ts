const clamp = (value: number) => Math.max(0, Math.min(1, value));
const fade = (value: number, start: number, end: number) => {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
};
export const PIN_KEYS = [1, 0, 2, 4] as const;
const presses = [.44, .54, .64, .74];

// Every frame derives from scroll position, so reversing never leaves stale digits.
export function tabletUnlockState(progress: number, closing = false) {
  const p = clamp(progress);
  if (closing) return { power: fade(p, .015, .10), lockOpacity: 1, lockOffset: 0, keypadOpacity: 0, filled: 0, activeKey: null, unlock: 0 };
  const keypad = fade(p, .26, .40);
  const unlock = fade(p, .83, .97);
  const active = presses.findIndex(at => p >= at && p < at + .035);
  return {
    power: fade(p, .015, .10),
    lockOpacity: 1 - keypad,
    lockOffset: -100 * keypad,
    keypadOpacity: keypad * (1 - unlock),
    filled: presses.filter(at => p >= at).length,
    activeKey: active < 0 ? null : PIN_KEYS[active],
    unlock,
  };
}

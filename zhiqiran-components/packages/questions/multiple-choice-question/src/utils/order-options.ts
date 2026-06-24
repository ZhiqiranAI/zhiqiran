import type { ChoiceOption } from "@zhiqiran/protocol";

function hashSeed(seed: string): number {
  return [...seed].reduce((accumulator, char) => accumulator + char.charCodeAt(0), 0);
}

export function orderChoiceOptions(
  options: readonly ChoiceOption[],
  shuffle: boolean,
  seed: string,
): readonly ChoiceOption[] {
  if (!shuffle || options.length < 2) {
    return [...options];
  }

  const ordered = [...options];
  const seedValue = hashSeed(seed) % ordered.length;
  return [...ordered.slice(seedValue), ...ordered.slice(0, seedValue)];
}

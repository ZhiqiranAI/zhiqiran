import type { RuntimeSceneStore } from "../types/public-types";

export function createMemorySceneStore<TState>(
  initialState: TState,
  cloneState: (state: TState) => TState,
): RuntimeSceneStore<TState> {
  let currentState = cloneState(initialState);

  return {
    getState() {
      return cloneState(currentState);
    },
    replaceState(nextState) {
      currentState = cloneState(nextState);
    },
    reset(nextState) {
      currentState = cloneState(nextState ?? initialState);
    },
  };
}

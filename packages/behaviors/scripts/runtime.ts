// Ghost behavior runtime. Copied into dist by generate.mjs.
// Plain TypeScript: no DOM, no framework, no timers. Runs on web, React Native and Node.

export type Value = string | boolean;
export type Input = { type: string; [payload: string]: Value | undefined };
export type Emit = { name: string; payload?: Record<string, Value> };
export type Condition = {
  options?: Record<string, Value>;
  payload?: Record<string, Value>;
  /** Region → state the component must be in before the input. */
  in?: Record<string, string>;
};
export type Transition = { when?: Condition; target?: string; emit?: Emit };
export type Region = {
  initial: string;
  states: Record<string, { on?: Record<string, Transition[]> }>;
};
export type CompiledBehavior = {
  component: string;
  defaults: Record<string, Value>;
  regions: Record<string, Region>;
  /** Emit guards: an event is only emitted when its condition holds. */
  emits: Record<string, { when?: Condition }>;
  /** Spec interaction state → region state that shows it (for the recipe). */
  exposes: Record<string, Record<string, string>>;
};
export type State = Record<string, string>;

export const initialState = (b: CompiledBehavior): State =>
  Object.fromEntries(Object.entries(b.regions).map(([name, r]) => [name, r.initial]));

const matches = (
  want: Record<string, Value> | undefined,
  have: Record<string, Value | undefined>,
) => !want || Object.entries(want).every(([k, v]) => have[k] === v);

export function conditionHolds(
  c: Condition | undefined,
  state: State,
  options: Record<string, Value>,
  input?: Input,
) {
  if (!c) return true;
  return (
    matches(c.options, options) &&
    matches(c.payload, (input ?? {}) as Record<string, Value>) &&
    matches(c.in, state)
  );
}

/**
 * Pure transition: every region reacts to the input from the same previous state.
 * In each region the first transition whose condition holds wins. Returns the next state and emitted events.
 */
export function transition(
  b: CompiledBehavior,
  state: State,
  input: Input,
  options: Record<string, Value> = {},
) {
  const opts = { ...b.defaults, ...options };
  const next: State = { ...state };
  const emits: Emit[] = [];
  for (const [name, region] of Object.entries(b.regions)) {
    const list = region.states[state[name]]?.on?.[input.type] ?? [];
    const t = list.find((x) => conditionHolds(x.when, state, opts, input));
    if (!t) continue;
    if (t.target) next[name] = t.target;
    if (t.emit && conditionHolds(b.emits[t.emit.name]?.when, state, opts, input))
      emits.push(t.emit);
  }
  return { state: next, emits };
}

/** Spec interaction states currently shown, for the recipe resolver (`buttonStyles(tokens, options, states)`). */
export const interactionStates = (b: CompiledBehavior, state: State) =>
  Object.entries(b.exposes)
    .filter(([, where]) => Object.entries(where).every(([region, s]) => state[region] === s))
    .map(([name]) => name);

/** Small stateful wrapper for apps: keeps the state, calls `onEmit` for each emitted event. */
export function createBehavior(b: CompiledBehavior, onEmit: (e: Emit) => void = () => {}) {
  let state = initialState(b);
  return {
    get state() {
      return state;
    },
    send(input: Input, options: Record<string, Value> = {}) {
      const r = transition(b, state, input, options);
      state = r.state;
      r.emits.forEach(onEmit);
      return r.emits;
    },
    interactionStates: () => interactionStates(b, state),
    reset() {
      state = initialState(b);
    },
  };
}

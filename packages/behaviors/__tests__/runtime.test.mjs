import {
  conditionHolds,
  createBehavior,
  initialState,
  interactionStates,
  transition,
} from "../scripts/runtime.ts";

const behavior = {
  component: "thing",
  defaults: { isDisabled: false },
  regions: {
    press: {
      initial: "idle",
      states: {
        idle: { on: { DOWN: [{ target: "down" }], PING: [{ emit: { name: "ping" } }] } },
        down: {
          on: {
            UP: [
              { when: { payload: { inside: true } }, target: "idle", emit: { name: "press" } },
              { target: "idle" },
            ],
          },
        },
      },
    },
  },
  emits: { press: { when: { options: { isDisabled: false } } } },
  exposes: { pressed: { press: "down" } },
};

test("conditions check options, payload and region states", () => {
  const state = { press: "idle" };
  expect(conditionHolds(undefined, state, {})).toBe(true);
  expect(conditionHolds({}, state, {})).toBe(true);
  expect(conditionHolds({ in: { press: "idle" } }, state, {})).toBe(true);
  expect(conditionHolds({ options: { a: true } }, state, { a: false })).toBe(false);
  expect(conditionHolds({ payload: { key: "Enter" } }, state, {})).toBe(false);
  expect(
    conditionHolds({ payload: { key: "Enter" } }, state, {}, { type: "K", key: "Enter" }),
  ).toBe(true);
});

test("transition takes the first matching rule and guards emits", () => {
  const start = initialState(behavior);
  const down = transition(behavior, start, { type: "DOWN" }).state;
  expect(down).toEqual({ press: "down" });
  expect(start).toEqual({ press: "idle" });
  expect(transition(behavior, down, { type: "UP", inside: true }).emits).toEqual([
    { name: "press" },
  ]);
  expect(transition(behavior, down, { type: "UP", inside: false }).emits).toEqual([]);
  expect(
    transition(behavior, down, { type: "UP", inside: true }, { isDisabled: true }).emits,
  ).toEqual([]);
  // An emit without a guard and without a target.
  expect(transition(behavior, start, { type: "PING" })).toEqual({
    state: start,
    emits: [{ name: "ping" }],
  });
  expect(transition(behavior, start, { type: "NOTHING" }).state).toEqual(start);
  expect(transition(behavior, { press: "unknown" }, { type: "DOWN" }).emits).toEqual([]);
});

test("createBehavior keeps state, reports emits and resets", () => {
  const emitted = [];
  const machine = createBehavior(behavior, (e) => emitted.push(e.name));
  machine.send({ type: "DOWN" });
  expect(machine.state).toEqual({ press: "down" });
  expect(machine.interactionStates()).toEqual(["pressed"]);
  expect(interactionStates(behavior, machine.state)).toEqual(["pressed"]);
  machine.reset();
  expect(machine.interactionStates()).toEqual([]);
  machine.send({ type: "PING" });
  expect(emitted).toEqual(["ping"]);
});

test("the listener is optional", () => {
  expect(createBehavior(behavior).send({ type: "PING" })).toEqual([{ name: "ping" }]);
});

test("every key of a condition and every exposed region must match", () => {
  const options = { a: true, b: false };
  expect(conditionHolds({ options: { a: true, b: true } }, {}, options)).toBe(false);
  const exposes = { active: { press: "down", focus: "focused" } };
  expect(interactionStates({ ...behavior, exposes }, { press: "down", focus: "blurred" })).toEqual(
    [],
  );
});

test("a state without transitions ignores every input", () => {
  const regions = { press: { initial: "idle", states: { idle: {} } } };
  expect(transition({ ...behavior, regions }, { press: "idle" }, { type: "DOWN" })).toEqual({
    state: { press: "idle" },
    emits: [],
  });
});

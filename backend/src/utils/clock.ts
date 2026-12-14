/**
 * The server clock (state-machine.md rule 1). Every response, reservation and request deadline is read
 * from here, so integration tests can move time forward without touching rows or using fake timers.
 */
export const clock = {
  now: () => new Date(),
};

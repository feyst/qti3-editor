/** For tests that mount the real player in jsdom. */
// jsdom has no ElementInternals states, which the player sets on its choices.
export function fakeInternals(): void {
  const original: unknown = Reflect.get(HTMLElement.prototype, 'attachInternals');
  HTMLElement.prototype.attachInternals = function (this: HTMLElement) {
    const made =
      typeof original === 'function' ? (Reflect.apply(original, this, []) as unknown) : undefined;
    const internals = (made ?? {}) as Record<string, unknown>;
    for (const k of ['setFormValue', 'setValidity', 'reportValidity', 'checkValidity'])
      internals[k] ??= () => true;
    internals['validity'] ??= { valid: true };
    internals['states'] ??= new Set<string>();
    return internals as unknown as ElementInternals;
  };
}

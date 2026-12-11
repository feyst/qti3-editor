/**
 * The hook for "Send it" (ADR 0051): the page has the button; what it does (check and save as zip,
 * with the choice at errors) belongs to the save dialog, which registers its handler here. Without
 * one the button saves the way File › Save does.
 */
export const sendIt: { handler: (() => void) | null } = { handler: null };

/** The save dialog calls this to take over the button. Returns the function that gives it back. */
export function registerSendIt(handler: () => void): () => void {
  sendIt.handler = handler;
  return () => {
    if (sendIt.handler === handler) sendIt.handler = null;
  };
}

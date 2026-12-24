/** Injected by the build (vite `define`, from `tauri.conf.json`): the name and version of this app. */
declare const __APP_TOOL__: { readonly name: string; readonly version: string } | undefined;

/**
 * The name and version of this app, from the build (the product name and version of the desktop
 * app, one source for the web build too). Every place that writes `tool-name` and `tool-version`
 * reads them here: a new item, a new test and the QTI 2.x import (ADR 0067). There is no made-up
 * fallback: a build without them is a mistake and says so.
 */
export function appTool(): { readonly name: string; readonly version: string } {
  if (typeof __APP_TOOL__ === 'undefined')
    throw new Error('The build did not define __APP_TOOL__ (apps/web/vite.config.ts).');
  return __APP_TOOL__;
}

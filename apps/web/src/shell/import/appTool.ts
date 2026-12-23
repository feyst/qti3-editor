/** Injected by the build (vite `define`, from tauri.conf.json): the app that writes tool-name and tool-version. */
declare const __APP_TOOL__: { readonly name: string; readonly version: string } | undefined;

/** The name and version of this app for the QTI 2.x import (ADR 0067); none outside a build. */
export const appTool = (): { readonly name: string; readonly version: string } | undefined =>
  typeof __APP_TOOL__ === 'undefined' ? undefined : __APP_TOOL__;

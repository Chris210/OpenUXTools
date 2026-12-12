// SPDX-License-Identifier: GPL-3.0-or-later
// Loads the built engine into a bare JavaScript context, the way the Mac app
// loads it into JavaScriptCore: no TextEncoder, atob, console or DOM.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export function loadEngine() {
  const source = readFileSync(new URL('../dist/engine.js', import.meta.url), 'utf8');
  const sandbox = vm.createContext({});
  vm.runInContext(source, sandbox, { filename: 'engine.js' });
  const engine = vm.runInContext('AccessibleSlidesEngine.bridge', sandbox);
  const call = (name, ...args) => {
    const result = JSON.parse(engine[name](...args));
    if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
    return result.value;
  };
  return { engine, call, sandbox };
}

export const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));

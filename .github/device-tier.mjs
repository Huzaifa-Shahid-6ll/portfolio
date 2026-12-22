// Exercise the real predicate using a finite classification of browser capabilities.
import { supportsHeavyEffects } from "../src/lib/deviceTier.ts";

const rows = [];
const memory = [undefined, 0, 1, 3, 4, 8];
const cores = [undefined, 0, 1, 3, 4, 8];
const constrained = new Set([1, 3]);
for (const reduced of [false, true]) {
  for (const touch of [false, true]) {
    for (const ram of memory) {
      for (const cpu of cores) {
        globalThis.window = {
          matchMedia(query) {
            if (query === "(prefers-reduced-motion: reduce)") return { matches: reduced };
            if (query === "(pointer: coarse)") return { matches: touch };
            throw new Error("Unexpected query " + query);
          },
        };
        Object.defineProperty(globalThis, "navigator", {
          configurable: true,
          value: { deviceMemory: ram, hardwareConcurrency: cpu },
        });
        const expected = ![reduced, touch, constrained.has(ram), constrained.has(cpu)].some(Boolean);
        // Mutant ignores the reduced-motion preference, leaving the oracle intact.
        if (process.env.MATH_VARIANT === "mutant") {
          window.matchMedia = (query) => ({ matches: query === "(pointer: coarse)" && touch });
        }
        rows.push({ id: JSON.stringify([reduced, touch, ram, cpu]), expected, actual: supportsHeavyEffects() });
      }
    }
  }
}
console.log(JSON.stringify({ covers: ["src/lib/deviceTier.ts"], rows }));

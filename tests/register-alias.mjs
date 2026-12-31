import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function resolveTarget(specifier) {
  const rel = specifier.slice(2);
  const candidates = [
    path.join(rootDir, "src", `${rel}.ts`),
    path.join(rootDir, "src", `${rel}.tsx`),
    path.join(rootDir, "src", rel, "index.ts"),
    path.join(rootDir, "src", rel),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

if (typeof module.registerHooks === "function") {
  module.registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.startsWith("@/")) {
        const resolved = resolveTarget(specifier);
        if (resolved) {
          return nextResolve(resolved, context);
        }
      }
      return nextResolve(specifier, context);
    },
  });
}

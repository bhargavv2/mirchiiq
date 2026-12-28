import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const MAX_ARTIFACT_ROUTE_CHARS = 512;

/**
 * Splits oversized `^/(?:...)/?$` compute artifact-deny routes emitted by
 * `@aws-amplifygen3/adapter-nextjs` so each route's `source` stays under
 * Amplify Edge's pattern length limits while matching the exact same paths.
 */
export function splitOversizedArtifactRoutes(
  routes,
  maxChars = MAX_ARTIFACT_ROUTE_CHARS
) {
  const out = [];
  for (const route of routes) {
    if (
      typeof route?.source === "string" &&
      route.source.length > maxChars &&
      route.source.startsWith("^/(?:") &&
      route.source.endsWith(")/?$")
    ) {
      const inner = route.source.slice("^/(?:".length, -")/?$".length);
      const parts = inner.split("|").filter(Boolean);
      let chunk = [];
      let chunkLen = 0;

      const flush = () => {
        if (chunk.length === 0) return;
        out.push({
          ...route,
          source: `^/(?:${chunk.join("|")})/?$`
        });
        chunk = [];
        chunkLen = 0;
      };

      for (const part of parts) {
        // Account for wrapper `^/(?:` + `)/?$` (9 chars) and `|` separators
        if (chunk.length > 0 && 9 + chunkLen + 1 + part.length > maxChars) {
          flush();
        }
        chunk.push(part);
        chunkLen += (chunk.length > 1 ? 1 : 0) + part.length;
      }
      flush();
    } else {
      out.push(route);
    }
  }
  return out;
}

export function patchDeploymentManifest(manifestPath, maxChars = MAX_ARTIFACT_ROUTE_CHARS) {
  const raw = fs.readFileSync(manifestPath, "utf8");
  const manifest = JSON.parse(raw);
  const beforeCount = manifest.routes?.length ?? 0;
  manifest.routes = splitOversizedArtifactRoutes(manifest.routes ?? [], maxChars);
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return {
    beforeCount,
    afterCount: manifest.routes.length,
    maxSourceLength: Math.max(...manifest.routes.map((r) => r.source.length))
  };
}

function main() {
  const res = spawnSync("npx", ["--yes", "@aws-amplifygen3/adapter-nextjs"], {
    stdio: "inherit",
    shell: process.platform === "win32"
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }

  const manifestPath = path.join(process.cwd(), ".amplify", "deployment-manifest.json");
  if (!fs.existsSync(manifestPath)) {
    console.error(`[amplify-build] Missing manifest at ${manifestPath}`);
    process.exit(1);
  }

  const stats = patchDeploymentManifest(manifestPath);
  console.log(
    `[amplify-build] Patched routing rules: ${stats.beforeCount} -> ${stats.afterCount} routes (max source length: ${stats.maxSourceLength} chars).`
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  main();
}

// Copies MapLibre's web worker next to the map style, so the browser loads it from /map/ (see brand-map.ts).
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("maplibre-gl/package.json")) + "/dist";
mkdirSync("public/map", { recursive: true });
copyFileSync(join(dist, "maplibre-gl-worker.mjs"), "public/map/maplibre-gl-worker.mjs");

// Turns the app's JSX (src/app.jsx) into plain JavaScript (app.js) so phones don't have to
// translate ~12,000 lines on every start. Run `npm run compile` after editing a file in src/parts.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";

const Babel = createRequire(import.meta.url)("@babel/standalone");
// The app is split into numbered files under src/parts; they are joined in order into one script.
import { readdirSync } from "node:fs";
const partsDir = new URL("./src/parts/", import.meta.url);
const src = readdirSync(partsDir).filter(f => /\.(js|jsx)$/.test(f)).sort().map(f => readFileSync(new URL(f, partsDir), "utf8")).join("");
const { code: jsx } = Babel.transform(src, { presets: ["react"], sourceType: "script", compact: true, comments: false });
// Minified: a smaller file starts faster on phones and weak connections.
const { minify } = await import("terser");
const { code } = await minify(jsx, { compress: { passes: 2 }, mangle: true, format: { comments: false } });
writeFileSync(new URL("./app.js", import.meta.url), code);

// Styles: Tailwind compiled once here, not in every browser on every start.
import { execSync } from "node:child_process";
execSync("npx tailwindcss -c tailwind.config.cjs -i styles/tw.css -o app.css --minify", { cwd: new URL(".", import.meta.url), stdio: "pipe" });
const css = readFileSync(new URL("./app.css", import.meta.url), "utf8");
const cssHash = createHash("sha256").update(css).digest("hex").slice(0, 10);

// Point index.html at this exact build, so browsers and the offline cache pick up new versions.
const hash = createHash("sha256").update(code).digest("hex").slice(0, 10);
const htmlUrl = new URL("./index.html", import.meta.url);
const html = readFileSync(htmlUrl, "utf8").replace(/<script src="app\.js(\?v=[0-9a-f]+)?" defer><\/script>/, `<script src="app.js?v=${hash}" defer></script>`)
  .replace(/<link rel="stylesheet" href="app\.css(\?v=[0-9a-f]+)?">/, `<link rel="stylesheet" href="app.css?v=${cssHash}">`);
writeFileSync(htmlUrl, html);
console.log(`app.js ${Math.round(code.length / 1024)} KB, version ${hash} · app.css ${Math.round(css.length / 1024)} KB`);

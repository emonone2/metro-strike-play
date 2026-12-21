import { readFileSync, writeFileSync } from "node:fs";
const html = readFileSync("dist/index.html", "utf8");
const license = readFileSync("node_modules/three/LICENSE", "utf8");
const rapier = readFileSync(
  "node_modules/@dimforge/rapier3d-compat/LICENSE",
  "utf8",
);
const output = html.replace(
  /<script type="module" crossorigin src="(.+?)"><\/script>/,
  (_, path) =>
    '<script type="module">/*' +
    license +
    "\nRapier 3D • Dimforge\n" +
    rapier +
    "*/\n" +
    readFileSync("dist/" + path, "utf8").replaceAll("</script", "<\\/script") +
    "</script>",
);
if (output === html) throw Error("Missing Vite entry");
// Local files and static hosts may omit the HTTP charset. The HTML parser
// needs the declaration in the first 1024 bytes, ahead of the embedded JS.
if (!Buffer.from(output).subarray(0, 1024).includes('<meta charset="utf-8"'))
  throw Error("Place the UTF-8 declaration before the inline bundle");
writeFileSync("dist/THREE-LICENSE.txt", license);
writeFileSync("dist/RAPIER-LICENSE.txt", rapier);
writeFileSync("MetroStrike.html", output);

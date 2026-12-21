// Verify the deployed entry and its versioned bundle, including the Pages subpath.
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
const base = new URL(process.argv[2]);
if (!base.pathname.endsWith("/")) base.pathname += "/";
const html = readFileSync("dist/index.html", "utf8");
const entry = html.match(/<script type="module"[^>]+src="([^"]+)"/)?.[1];
if (!entry) throw Error("No module entry in the local production build");
const bundle = readFileSync("dist/" + entry);
async function read(path) {
  const res = await fetch(new URL(path, base), {
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error(path + " returned HTTP " + res.status);
  return res;
}
for (let attempt = 0; attempt < 6; attempt++) {
  try {
    const page = await (await read("./")).text();
    if (!page.includes("Bangladesh Metro Strike") || !page.includes(entry))
      throw Error("Expected HTML or versioned script is missing");
    const js = await read(entry);
    if (
      !js.headers.get("content-type")?.includes("javascript") ||
      !bundle.equals(Buffer.from(await js.arrayBuffer()))
    )
      throw Error("Served script does not match local build");
    console.log("Verified Metro Strike at " + base);
    break;
  } catch (error) {
    if (attempt === 5) throw error;
    console.warn(error.message);
    await wait(5000);
  }
}

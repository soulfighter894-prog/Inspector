import { writeFile } from "node:fs/promises";

const input = process.env.TARGET_URL || "";
const target = new URL(input);
if (target.protocol !== "https:" || target.hostname !== "mangaup.ir") {
  throw new Error("Only https://mangaup.ir reader URLs are accepted.");
}

const pageResponse = await fetch(target, {
  headers: { "User-Agent": "Mozilla/5.0 (compatible; MangaUpInspector/1.0)" }
});
if (!pageResponse.ok) throw new Error(`Reader page returned HTTP ${pageResponse.status}`);
const html = await pageResponse.text();

const scriptUrls = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)]
  .map(m => new URL(m[1], target).href);
const candidates = scriptUrls.filter(u => /app-[^/]+\.js(?:\?|$)/i.test(u));
if (!candidates.length) {
  await writeFile("inspection.txt", "No app-*.js script URL was found in the returned HTML. The page may require a logged-in session or use a different bundle name.\n\nScript URLs found:\n" + scriptUrls.join("\n"));
  process.exit(0);
}

const terms = ["image-item", "js-group-files", "isPizzel", "postTypeData", "chapter", "imageUrl", "image_url", "api/", "reader"];
const report = [];
for (const url of candidates.slice(0, 5)) {
  const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; MangaUpInspector/1.0)" } });
  report.push(`BUNDLE: ${url}\nHTTP: ${response.status}\n`);
  if (!response.ok) continue;
  const js = await response.text();
  report.push(`SIZE: ${js.length} characters\n`);
  for (const term of terms) {
    let pos = 0, count = 0;
    while ((pos = js.indexOf(term, pos)) !== -1 && count < 8) {
      report.push(`--- ${term} (offset ${pos}) ---\n${js.slice(Math.max(0, pos - 350), Math.min(js.length, pos + 900))}\n`);
      pos += term.length;
      count++;
    }
  }
}
await writeFile("inspection.txt", report.join("\n"));
console.log("Inspection report written to inspection.txt");

// Copies the iOS Localizable.strings (keys are Russian source strings) into JSON dictionaries,
// so the website and the app share one set of translations.
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const iosDir = join(root, "..", "..", "ios", "MigraHelp");
const outDir = join(root, "..", "src", "i18n", "messages");
const languages = { ru: "ru", en: "en", kk: "kk", tr: "tr", zh: "zh-Hans", hi: "hi" };
const entry = /^"((?:[^"\\]|\\.)*)"\s*=\s*"((?:[^"\\]|\\.)*)";/gm;
// Deploys upload only web/ — then the committed messages are already up to date.
if (!existsSync(iosDir)) {
  console.log("iOS strings not found; using the generated src/i18n/messages");
  process.exit(0);
}

const unescape = (value) => value.replace(/\\(["\\n])/g, (_, c) => (c === "n" ? "\n" : c));

// Web-only strings: src/i18n/extra/*.json = { "Русский ключ": { "en": "...", "kk": "...", ... } }.
const extraDir = join(root, "..", "src", "i18n", "extra");
const extras = readdirSync(extraDir).filter((name) => name.endsWith(".json"))
  .map((name) => JSON.parse(readFileSync(join(extraDir, name), "utf8")));

mkdirSync(outDir, { recursive: true });
for (const [code, folder] of Object.entries(languages)) {
  const text = readFileSync(join(iosDir, `${folder}.lproj`, "Localizable.strings"), "utf8");
  const dict = {};
  for (const match of text.matchAll(entry)) dict[unescape(match[1])] = unescape(match[2]);
  for (const extra of extras) {
    for (const [key, values] of Object.entries(extra)) {
      if (code === "ru") { if (values.ru) dict[key] = values.ru; continue; }
      if (values[code] && !(key in dict)) dict[key] = values[code];
    }
  }
  writeFileSync(join(outDir, `${code}.json`), JSON.stringify(dict));
  console.log(`${code}: ${Object.keys(dict).length} strings`);
}

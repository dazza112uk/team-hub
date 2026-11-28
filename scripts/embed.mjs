import { readFile, writeFile } from "node:fs/promises";

const fontFiles = [400, 500, 600, 700, 800].map(weight => `poppins-${weight}.woff2`);
const [worker, markup, css, fixtures, browser, logo, fontLicense, bankHolidays, ...fonts] = await Promise.all([
  ...["worker/index.js", "ui/index.html", "ui/style.css", "ui/demo.js", "ui/app.js"].map(
    path => readFile(new URL("../" + path, import.meta.url), "utf8")
  ),
  readFile(new URL("../ui/coalesce-group-logo.webp", import.meta.url)),
  readFile(new URL("../ui/fonts/OFL-Poppins.txt", import.meta.url), "utf8"),
  readFile(new URL("../ui/bank-holidays.json", import.meta.url), "utf8"),
  ...fontFiles.map(file => readFile(new URL(`../ui/fonts/${file}`, import.meta.url)))
]);
const fontData = Object.fromEntries(fontFiles.map((file, index) => [file, fonts[index].toString("base64")]));
const bundle = [
  "const BANK_HOLIDAYS = " + JSON.stringify(JSON.parse(bankHolidays)) + ";",
  "const PAGE = " + JSON.stringify(markup) + ";",
  "const CSS = " + JSON.stringify(css) + ";",
  "const CLIENT = " + JSON.stringify(fixtures+"\n"+browser) + ";",
  "const COALESCE_LOGO = Uint8Array.from(atob(" + JSON.stringify(logo.toString("base64")) + "), character => character.charCodeAt(0));",
  "const POPPINS_FONTS = " + JSON.stringify(fontData) + ";",
  "const POPPINS_LICENSE = " + JSON.stringify(fontLicense) + ";",
  worker
].join("\n");
await writeFile(new URL("../dist/server/index.js", import.meta.url), bundle);

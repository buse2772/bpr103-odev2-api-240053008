import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const urunlerYolu = path.join(__dirname, "urunler.json");
const siparislerYolu = path.join(__dirname, "siparisler.json");

export async function urunleriOku() { return JSON.parse(await readFile(urunlerYolu, "utf-8")); }
export async function urunleriYaz(d) { await writeFile(urunlerYolu, JSON.stringify(d, null, 2) + "\n", "utf-8"); }
export async function siparisleriOku() { return JSON.parse(await readFile(siparislerYolu, "utf-8")); }
export async function siparisleriYaz(d) { await writeFile(siparislerYolu, JSON.stringify(d, null, 2) + "\n", "utf-8"); }
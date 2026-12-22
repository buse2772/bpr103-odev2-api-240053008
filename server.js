import express from "express";
import cors from "cors";
import { urunleriOku, urunleriYaz, siparisleriOku, siparisleriYaz } from "./depo.js";
import { KATEGORILER, SIPARIS_DURUMLARI, urunDenetle, urunVerisiHazirla, siparisGovdesiDenetle, sonrakiDurumGetir } from "./denetim.js";

const app = express();
const PORT = process.env.PORT || 3000;
app.use(cors({ origin: ["https://buse2772.github.io", "http://localhost:5173"] }));
app.use(express.json());

const hata = (res, kod, msg, ayrintilar) => Array.isArray(ayrintilar) ? res.status(kod).json({ hata: msg, ayrintilar }) : res.status(kod).json({ hata: msg });
const tamSayiMi = (v) => /^\d+$/.test(String(v));

app.get("/", (_, res) => res.json({ ad: "Sahil Kafe API", yollar: ["GET /api/urunler", "GET /api/urunler/istatistik", "GET /api/urunler/:id", "POST /api/urunler", "PUT /api/urunler/:id", "DELETE /api/urunler/:id", "GET /api/siparisler", "GET /api/siparisler/:id", "POST /api/siparisler", "PUT /api/siparisler/:id", "DELETE /api/siparisler/:id"] }));

app.get("/api/urunler/istatistik", async (_, res, next) => {
  try {
    const urunler = await urunleriOku();
    const kategoriler = Object.fromEntries(KATEGORILER.map((k) => [k, 0]));
    let toplam = 0, stoktaOlmayan = 0;
    for (const u of urunler) { toplam += u.fiyat; if (!u.stokta) stoktaOlmayan++; if (kategoriler[u.kategori] !== undefined) kategoriler[u.kategori]++; }
    res.json({ urunSayisi: urunler.length, ortalamaFiyat: urunler.length ? Math.round(toplam / urunler.length) : 0, stoktaOlmayan, kategoriler });
  } catch (e) { next(e); }
});

app.get("/api/urunler", async (req, res, next) => {
  try {
    const { kategori, ara, vejetaryen, stokta, enFazlaFiyat, sirala } = req.query;
    if (kategori !== undefined && !KATEGORILER.includes(kategori)) return hata(res, 400, "Geçersiz kategori parametresi.");
    if (ara !== undefined && (typeof ara !== "string" || !ara.trim())) return hata(res, 400, "Geçersiz arama parametresi.");
    if (vejetaryen !== undefined && vejetaryen !== "true") return hata(res, 400, "Geçersiz vejetaryen parametresi.");
    if (stokta !== undefined && stokta !== "true") return hata(res, 400, "Geçersiz stokta parametresi.");
    let ust = null;
    if (enFazlaFiyat !== undefined) {
      if (typeof enFazlaFiyat !== "string" || !enFazlaFiyat.trim() || Number.isNaN(Number(enFazlaFiyat))) return hata(res, 400, "Geçersiz enFazlaFiyat parametresi.");
      ust = Number(enFazlaFiyat);
    }
    if (sirala !== undefined && sirala !== "fiyat-artan" && sirala !== "fiyat-azalan") return hata(res, 400, "Geçersiz sıralama parametresi.");
    let liste = [...(await urunleriOku())];
    if (kategori) liste = liste.filter((u) => u.kategori === kategori);
    if (ara) { const q = ara.trim().toLocaleLowerCase("tr"); liste = liste.filter((u) => u.ad.toLocaleLowerCase("tr").includes(q) || u.aciklama.toLocaleLowerCase("tr").includes(q)); }
    if (vejetaryen === "true") liste = liste.filter((u) => u.vejetaryen);
    if (stokta === "true") liste = liste.filter((u) => u.stokta);
    if (ust !== null) liste = liste.filter((u) => u.fiyat <= ust);
    if (sirala === "fiyat-artan") liste = [...liste].sort((a, b) => a.fiyat - b.fiyat);
    if (sirala === "fiyat-azalan") liste = [...liste].sort((a, b) => b.fiyat - a.fiyat);
    res.json(liste);
  } catch (e) { next(e); }
});
app.get("/api/urunler/:id", async (req, res, next) => {
  try {
    if (!tamSayiMi(req.params.id)) return hata(res, 400, "Geçersiz ürün kimliği.");
    const u = (await urunleriOku()).find((x) => x.id === Number(req.params.id));
    if (!u) return hata(res, 404, "Ürün bulunamadı.");
    res.json(u);
  } catch (e) { next(e); }
});

app.post("/api/urunler", async (req, res, next) => {
  try {
    const g = req.body ?? {}, hatalar = urunDenetle(g);
    if (hatalar.length) return hata(res, 400, "Ürün bilgileri geçersiz.", hatalar);
    const liste = await urunleriOku();
    const yeni = { id: liste.reduce((m, x) => Math.max(m, x.id), 0) + 1, ...urunVerisiHazirla(g, true) };
    await urunleriYaz([...liste, yeni]);
    res.status(201).json(yeni);
  } catch (e) { next(e); }
});

app.put("/api/urunler/:id", async (req, res, next) => {
  try {
    if (!tamSayiMi(req.params.id)) return hata(res, 400, "Geçersiz ürün kimliği.");
    const g = req.body ?? {}, hatalar = urunDenetle(g);
    if (hatalar.length) return hata(res, 400, "Ürün bilgileri geçersiz.", hatalar);
    const liste = await urunleriOku(), idx = liste.findIndex((x) => x.id === Number(req.params.id));
    if (idx === -1) return hata(res, 404, "Ürün bulunamadı.");
    const guncel = { id: liste[idx].id, ...urunVerisiHazirla(g, liste[idx].stokta) };
    const kopya = [...liste]; kopya[idx] = guncel;
    await urunleriYaz(kopya);
    res.json(guncel);
  } catch (e) { next(e); }
});

app.delete("/api/urunler/:id", async (req, res, next) => {
  try {
    if (!tamSayiMi(req.params.id)) return hata(res, 400, "Geçersiz ürün kimliği.");
    const liste = await urunleriOku(), id = Number(req.params.id);
    if (!liste.some((x) => x.id === id)) return hata(res, 404, "Ürün bulunamadı.");
    await urunleriYaz(liste.filter((x) => x.id !== id));
    res.status(204).send();
  } catch (e) { next(e); }
});

app.get("/api/siparisler", async (req, res, next) => {
  try {
    const { durum } = req.query;
    if (durum !== undefined && !SIPARIS_DURUMLARI.includes(durum)) return hata(res, 400, "Geçersiz durum parametresi.");
    let liste = [...(await siparisleriOku())].sort((a, b) => b.id - a.id);
    if (durum) liste = liste.filter((s) => s.durum === durum);
    res.json(liste);
  } catch (e) { next(e); }
});

app.get("/api/siparisler/:id", async (req, res, next) => {
  try {
    if (!tamSayiMi(req.params.id)) return hata(res, 400, "Geçersiz sipariş kimliği.");
    const s = (await siparisleriOku()).find((x) => x.id === Number(req.params.id));
    if (!s) return hata(res, 404, "Sipariş bulunamadı.");
    res.json(s);
  } catch (e) { next(e); }
});

app.post("/api/siparisler", async (req, res, next) => {
  try {
    const g = req.body ?? {}, urunler = await urunleriOku(), hatalar = siparisGovdesiDenetle(g, urunler);
    if (hatalar.length) return hata(res, 400, "Sipariş bilgileri geçersiz.", hatalar);
    const kalemler = g.kalemler.map((k) => { const u = urunler.find((x) => x.id === k.urunId); return { urunId: u.id, ad: u.ad, adet: k.adet, birimFiyat: u.fiyat, araToplam: u.fiyat * k.adet }; });
    const siparisler = await siparisleriOku();
    const yeni = { id: siparisler.reduce((m, x) => Math.max(m, x.id), 0) + 1, masaNo: g.masaNo, kalemler, toplam: kalemler.reduce((t, x) => t + x.araToplam, 0), durum: "hazirlaniyor", olusturmaTarihi: new Date().toISOString() };
    await siparisleriYaz([...siparisler, yeni]);
    res.status(201).json(yeni);
  } catch (e) { next(e); }
});

app.put("/api/siparisler/:id", async (req, res, next) => {
  try {
    if (!tamSayiMi(req.params.id)) return hata(res, 400, "Geçersiz sipariş kimliği.");
    const istenen = (req.body ?? {}).durum;
    if (!SIPARIS_DURUMLARI.includes(istenen)) return hata(res, 400, "Geçersiz sipariş durumu.");
    const liste = await siparisleriOku(), idx = liste.findIndex((x) => x.id === Number(req.params.id));
    if (idx === -1) return hata(res, 404, "Sipariş bulunamadı.");
    const mevcut = liste[idx];
    if (mevcut.durum === "teslim-edildi") return hata(res, 400, "Teslim edilmiş bir sipariş değiştirilemez.");
    if (istenen !== sonrakiDurumGetir(mevcut.durum)) return hata(res, 400, "Hazırlanan bir sipariş önce hazır durumuna geçmeli.");
    const guncel = { ...mevcut, durum: istenen }, kopya = [...liste]; kopya[idx] = guncel;
    await siparisleriYaz(kopya);
    res.json(guncel);
  } catch (e) { next(e); }
});

app.delete("/api/siparisler/:id", async (req, res, next) => {
  try {
    if (!tamSayiMi(req.params.id)) return hata(res, 400, "Geçersiz sipariş kimliği.");
    const liste = await siparisleriOku(), id = Number(req.params.id), s = liste.find((x) => x.id === id);
    if (!s) return hata(res, 404, "Sipariş bulunamadı.");
    if (s.durum !== "hazirlaniyor") return hata(res, 400, "Hazırlanmış bir sipariş iptal edilemez.");
    await siparisleriYaz(liste.filter((x) => x.id !== id));
    res.status(204).send();
  } catch (e) { next(e); }
});

app.use((_, res) => hata(res, 404, "İstenen adres bulunamadı."));
app.use((err, _req, res, _next) => err?.type === "entity.parse.failed" ? hata(res, 400, "Geçersiz JSON gövdesi.") : (console.error(err), hata(res, 500, "Sunucuda beklenmeyen bir hata oluştu.")));
app.listen(PORT, () => console.log(`API sunucusu ${PORT} portunda çalışıyor.`));
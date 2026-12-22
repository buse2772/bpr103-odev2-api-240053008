export const KATEGORILER = ["kahve", "soguk-icecek", "tatli", "atistirmalik"];
export const SIPARIS_DURUMLARI = ["hazirlaniyor", "hazir", "teslim-edildi"];

export function tamSayiAraliktaMi(deger, min, max) {
  return Number.isInteger(deger) && deger >= min && deger <= max;
}

export function urunDenetle(govde = {}) {
  const hatalar = [];
  const k = govde && typeof govde === "object" ? govde : {};
  const ad = typeof k.ad === "string" ? k.ad.trim() : "";
  if (ad.length < 2 || ad.length > 40) hatalar.push("Ürün adı 2 ile 40 karakter arasında olmalı.");
  if (typeof k.kategori !== "string" || !KATEGORILER.includes(k.kategori)) hatalar.push("Kategori geçerli bir listeden seçilmeli.");
  if (!tamSayiAraliktaMi(k.fiyat, 1, 2000)) hatalar.push("Fiyat 1 ile 2000 arasında bir tam sayı olmalı.");
  if (typeof k.aciklama !== "string") hatalar.push("Açıklama metin olmalı.");
  else if (k.aciklama.trim().length > 200) hatalar.push("Açıklama en fazla 200 karakter olmalı.");
  if (typeof k.vejetaryen !== "boolean") hatalar.push("Vejetaryen alanı doğru ya da yanlış olmalı.");
  if (k.stokta !== undefined && typeof k.stokta !== "boolean") hatalar.push("Stokta alanı doğru ya da yanlış olmalı.");
  return hatalar;
}

export function urunVerisiHazirla(govde = {}, varsayilanStokta = true) {
  return {
    ad: govde.ad.trim(),
    kategori: govde.kategori,
    fiyat: govde.fiyat,
    aciklama: govde.aciklama.trim(),
    vejetaryen: govde.vejetaryen,
    stokta: typeof govde.stokta === "boolean" ? govde.stokta : varsayilanStokta
  };
}

export function siparisGovdesiDenetle(govde = {}, urunler = []) {
  const hatalar = [];
  const k = govde && typeof govde === "object" ? govde : {};
  if (!tamSayiAraliktaMi(k.masaNo, 1, 30)) hatalar.push("Masa numarası 1 ile 30 arasında bir tam sayı olmalı.");
  if (!Array.isArray(k.kalemler) || k.kalemler.length === 0) {
    hatalar.push("Siparişte en az bir kalem bulunmalı.");
    return hatalar;
  }
  const gorulen = new Set();
  k.kalemler.forEach((kalem, i) => {
    const s = `${i + 1}. kalem`; if (!kalem || typeof kalem !== "object") { hatalar.push(`${s}: Geçersiz kalem verisi.`); return; }
    if (!Number.isInteger(kalem.urunId)) { hatalar.push(`${s}: Ürün kimliği tam sayı olmalı.`); return; }
    if (gorulen.has(kalem.urunId)) hatalar.push(`${s}: Aynı ürün siparişte birden fazla kez yer alamaz.`);
    else gorulen.add(kalem.urunId);
    const urun = urunler.find((u) => u.id === kalem.urunId);
    if (!urun) hatalar.push(`${s}: Ürün bulunamadı.`);
    else if (!urun.stokta) hatalar.push(`${s}: Bu ürün şu an stokta yok.`);
    if (!tamSayiAraliktaMi(kalem.adet, 1, 10)) hatalar.push(`${s}: Adet 1 ile 10 arasında bir tam sayı olmalı.`);
  });
  return hatalar;
}

export function sonrakiDurumGetir(mevcut) {
  const i = SIPARIS_DURUMLARI.indexOf(mevcut);
  return i === -1 || i >= SIPARIS_DURUMLARI.length - 1 ? null : SIPARIS_DURUMLARI[i + 1];
}
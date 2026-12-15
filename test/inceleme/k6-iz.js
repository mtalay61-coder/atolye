// K6 İZ DÜZENEĞİ (V-1/V-2 teşhisi, 16 Aralık; YALNIZ YEREL SINAMA ARACI — ürün koduna girmez).
// Kullanıcı: "Bekleyen kayıtların ve kurtarma kopyasının bütün yazma/silme yollarını, firma taşıma işlemlerini ve depo işlemlerini
// kimlikleriyle izle. Aynı kaydın hangi adımda kaybolduğu gösterilsin. İlk kayıp görüldüğünde koşuyu durdurup tarayıcı deposunu ve
// izleri koru."
//
// NE YAPAR
// 1. Sayfadaki HER localStorage yazması/silmesi/temizlemesi (Storage.prototype) ve HER `atolye-depo*` IndexedDB put/add/delete/clear'ı
//    (IDBObjectStore.prototype, işlem tamamlanınca/iptal olunca ayrıca) ve deleteDatabase olay olarak kaydedilir: sıra no, yükleme no,
//    adım adı, anahtar, değer uzunluğu + özet, bekleyen kayıt KİMLİKLERİ, silmelerde çağrı yığını (hangi ürün işlevi).
// 2. "Beklenen" depo hâli sessionStorage'da EŞZAMANLI tutulur (her yazmada güncellenir; IndexedDB'de işlem tamamlanınca). Her sayfa
//    yüklemesinin İLK işi gerçek localStorage'ı beklenenle karşılaştırmaktır: olaysız kaybolan / değişen anahtar = AÇIKLANAMAYAN
//    KAYIP (ürünün ya da düzeneğin kayıtlı bir yolu değil). IndexedDB aynı şekilde (zaman uyumsuz; yarış payı için 1,5 sn sonra
//    yeniden bakılır, kayıp sürüyorsa bildirilir).
// 3. sessionStorage'ın kendisi kaybolursa (sıra no geriye gider) ayrıca bildirilir (Node tarafı, canlı bağlama ile).
// Olaylar hem sessionStorage halkasına (eşzamanlı, yenilemede kalır) hem Node'a (exposeBinding, canlı) gider; Node halkadaki
// görmediği sıra numaralarını da toplar (ayrılış anında gönderilemeyenler).
"use strict";
const fs = require("fs");
const path = require("path");

// ---------------- sayfa tarafı (her yüklemede, BÜTÜN öteki başlangıç betiklerinden ÖNCE) ----------------
function sayfaIzi() {
  if (window.__k6IzKurulu) return; window.__k6IzKurulu = true;
  const SS = window.sessionStorage, LS = window.localStorage;
  const P = Storage.prototype; const set0 = P.setItem, rem0 = P.removeItem, clr0 = P.clear, get0 = P.getItem, key0 = P.key;
  const lsUz = () => LS.length;
  const yuk = Math.random().toString(36).slice(2, 7);
  const ozet = (s) => { if (s == null) return null; s = String(s); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return s.length + ":" + h.toString(36); };
  const ssOku = (a, v) => { try { const x = get0.call(SS, a); return x == null ? v : JSON.parse(x); } catch (e) { return v; } };
  const ssYaz = (a, v) => { try { set0.call(SS, a, JSON.stringify(v)); } catch (e) { /* kota */ } };
  const yigin = () => String(new Error("iz").stack || "").split("\n").slice(3, 11).map((x) => x.trim().replace(/^at /, "").replace(/(?:file|https?):\/\/\S*?\/([^/\s)]+:\d+:\d+)/g, "$1")).filter((x) => !/k6|sayfaIzi|__puppeteer|<anonymous>:/.test(x)).slice(0, 6).join(" < ");
  // Bekleyen kayıt KİMLİKLERİ: hangi kaydın nerede durduğu izlensin (yazma defteri: tablo anahtarı; kayıt defteri: tablo/ana/id,
  // tablo/cocuk/alt/anahtar). Park ve firma saklama kutusu içindeki defterler de açılır.
  const kimlikler = (a, v) => {
    const J = (x) => { try { return typeof x === "string" ? JSON.parse(x) : x; } catch (e) { return null; } };
    const yazma = (o) => (o && typeof o === "object" ? Object.keys(o).map((k) => "Y:" + k) : []);
    const kayit = (o) => { const r = []; if (!o || typeof o !== "object") return r;
      for (const [t, d] of Object.entries(o)) { if (!d || typeof d !== "object") continue;
        for (const id of Object.keys(d.ana || {})) r.push(`K:${t}/${id}`);
        for (const [alt, m] of Object.entries(d.cocuk || {})) for (const id of Object.keys(m || {})) r.push(`K:${t}/${alt}/${id}`); }
      return r; };
    const demet = (o) => (o && typeof o === "object" ? [...yazma(J(o["bekleyen:yazma"])), ...kayit(J(o["bekleyen:kayitlar"]))] : []);
    const o = J(v);
    if (a === "bekleyen:yazma") return yazma(o);
    if (a === "bekleyen:kayitlar") return kayit(o);
    if (/^bekleyen:park/.test(a)) return demet(o && o.defter);
    if (/^firma:sakli:/.test(a)) return demet(o);
    return null;
  };
  const ILGILI = /^(bekleyen:|kurtarmaKopyasi:|firma:|stk2:|gunlukYedek:|atolye:|__k6_tohum|oturum:aktif|tanimlar:bekleyen)/;
  let seq = Number(get0.call(SS, "__k6_seq") || 0);
  const olay = (o) => {
    seq += 1; o.seq = seq; o.yuk = yuk; o.t = Date.now(); o.adim = get0.call(SS, "__k6_adim") || "";
    // Halka: olay başına ayrı anahtar (O(1) yazma — tek büyük dizi her olayda yeniden yazılsa uygulamanın zamanlamasını bozardı).
    try { set0.call(SS, "__k6_seq", String(seq)); ssYaz("__k6_h_" + seq, o); rem0.call(SS, "__k6_h_" + (seq - 800)); } catch (e) { /* kota */ }
    try { if (window.__k6olay) window.__k6olay(o); } catch (e) { /* bağlama yok */ }
  };
  // ---- localStorage: beklenen hâl (anahtar → özet) ----
  const lsBek = () => ssOku("__k6_ls_bek", null);
  const lsBekYaz = (f) => { const b = lsBek() || {}; f(b); ssYaz("__k6_ls_bek", b); };
  const lsGercek = () => { const o = {}; for (let i = 0; i < lsUz(); i++) { const k = key0.call(LS, i); if (k != null) o[k] = ozet(get0.call(LS, k)); } return o; };
  // YÜKLEME KARŞILAŞTIRMASI (eşzamanlı, sayfanın hiçbir betiği çalışmadan önce)
  const b0 = lsBek(); const g0 = lsGercek();
  if (b0 === null) {
    ssYaz("__k6_ls_bek", g0);
    // İlgili anahtarların özeti de gönderilir: sessionStorage sıfırlanırsa (16 Aralık ölçümü: boş sayfa → test.html geçişinde ~%3,5)
    // sayfa içi beklenen hâl de gider; karşılaştırmayı o yüklemede Node tarafındaki ayna yapar (kör nokta kalmasın).
    const anah = {}; for (const k of Object.keys(g0)) if (ILGILI.test(k)) anah[k] = g0[k];
    olay({ tur: "YUKLEME-ILK", ls: Object.keys(g0).length, anah });
  } else {
    const kayip = Object.keys(b0).filter((k) => !(k in g0));
    const ekli = Object.keys(g0).filter((k) => !(k in b0));
    const farkli = Object.keys(g0).filter((k) => k in b0 && b0[k] !== g0[k]);
    olay({ tur: kayip.length || farkli.length ? "KAYIP-LS" : (ekli.length ? "EKLENME-LS" : "YUKLEME"), href: location.href.slice(-24),
      ls: Object.keys(g0).length, beklenen: Object.keys(b0).length, kayip, ekli, farkli, ssUz: SS.length });
    ssYaz("__k6_ls_bek", g0);   // sonraki karşılaştırma bu yüklemenin gerçeğinden (kayıp bir kez bildirilir)
  }
  P.setItem = function (a, v) {
    if (this !== LS) return set0.call(this, a, v);
    const once = get0.call(LS, a); const r = set0.call(this, a, v);
    lsBekYaz((b) => { b[a] = ozet(String(v)); });
    if (ILGILI.test(String(a))) { const k = kimlikler(String(a), String(v)); const ko = once == null ? null : kimlikler(String(a), once);
      const giden = k && ko ? ko.filter((x) => !k.includes(x)) : [];
      olay({ tur: "LS-SET", a: String(a), uz: String(v).length, oz: ozet(String(v)), yeni: once == null, kimlik: k ? k.slice(0, 60) : undefined, giden: giden.length ? giden : undefined, yigin: giden.length || /^(firma:|kurtarmaKopyasi:)/.test(a) ? yigin() : undefined }); }
    return r;
  };
  P.removeItem = function (a) {
    if (this !== LS) return rem0.call(this, a);
    const once = get0.call(LS, a); const r = rem0.call(this, a);
    lsBekYaz((b) => { delete b[a]; });
    if (once != null) { const k = kimlikler(String(a), once); olay({ tur: "LS-DEL", a: String(a), uz: once.length, kimlik: k && k.length ? k.slice(0, 60) : undefined, yigin: yigin() }); }
    return r;
  };
  P.clear = function () {
    if (this !== LS) return clr0.call(this);
    const n = lsUz(); const r = clr0.call(this); ssYaz("__k6_ls_bek", {});
    olay({ tur: "LS-CLEAR", n, yigin: yigin() }); return r;
  };
  // ---- IndexedDB (yalnız atolye-depo*) ----
  const OS = IDBObjectStore.prototype; const put0 = OS.put, add0 = OS.add, del0 = OS.delete, clrI0 = OS.clear;
  const IDB_ILGILI = /^(yedek:|kurtarmaKopyasi:|__goc_tamam)|@park:/;
  const txBilgi = new WeakMap(); let txNo = 0;
  const idbBekYaz = (db, f) => { const b = ssOku("__k6_idb_bek", {}); b[db] = b[db] || {}; f(b[db]); ssYaz("__k6_idb_bek", b); };
  const kaydet = (st, tur, anahtar, deger) => {
    let tx, db; try { tx = st.transaction; db = tx.db.name; } catch (e) { return; }
    if (!/^atolye-depo/.test(db)) return;
    let bi = txBilgi.get(tx);
    if (!bi) { bi = { id: `${yuk}-t${++txNo}`, isler: [] }; txBilgi.set(tx, bi);
      tx.addEventListener("complete", () => { idbBekYaz(db, (b) => { for (const [t, a, oz] of bi.isler) { if (t === "put") b[a] = oz; else if (t === "delete") delete b[a]; else if (t === "clear") Object.keys(b).forEach((x) => delete b[x]); } });
        if (bi.isler.some(([t, a]) => t !== "put" || IDB_ILGILI.test(String(a)))) olay({ tur: "IDB-TAMAM", tx: bi.id, db, isler: bi.isler.map(([t, a]) => t + " " + a).slice(0, 20) }); });
      tx.addEventListener("abort", () => olay({ tur: "IDB-IPTAL", tx: bi.id, db, hata: String(tx.error && tx.error.name), isler: bi.isler.map(([t, a]) => t + " " + a).slice(0, 20) })); }
    const a = anahtar === undefined ? "*" : String(anahtar);
    bi.isler.push([tur, a, tur === "put" ? ozet(deger) : null]);
    if (tur !== "put" || IDB_ILGILI.test(a)) olay({ tur: "IDB-" + tur.toUpperCase(), tx: bi.id, db, a, uz: deger == null ? undefined : String(deger).length, yigin: tur !== "put" || /^kurtarmaKopyasi:|^yedek:geri/.test(a) ? yigin() : undefined });
  };
  OS.put = function (v, k) { const r = put0.apply(this, arguments); kaydet(this, "put", k, v); return r; };
  OS.add = function (v, k) { const r = add0.apply(this, arguments); kaydet(this, "put", k, v); return r; };
  OS.delete = function (k) { const r = del0.apply(this, arguments); kaydet(this, "delete", k); return r; };
  OS.clear = function () { const r = clrI0.apply(this, arguments); kaydet(this, "clear"); return r; };
  const dd0 = IDBFactory.prototype.deleteDatabase;
  IDBFactory.prototype.deleteDatabase = function (ad) { olay({ tur: "IDB-DELETEDB", db: String(ad), yigin: yigin() }); const b = ssOku("__k6_idb_bek", {}); delete b[ad]; ssYaz("__k6_idb_bek", b); return dd0.apply(this, arguments); };
  // IndexedDB yükleme karşılaştırması (zaman uyumsuz). DİKKAT: var olmayan veritabanı SÜRÜMSÜZ açılırsa boş (deposuz) v1 yaratılır ve
  // köprü `kv` deposunu kuramaz → yalnız databases() listesindekiler açılır.
  const idbGercek = async () => { const o = {}; const l = await indexedDB.databases();
    for (const { name } of l) { if (!/^atolye-depo/.test(name)) continue;
      o[name] = await new Promise((coz) => { const q = indexedDB.open(name);
        q.onerror = () => coz({ __hata: String(q.error) });
        q.onsuccess = () => { const db = q.result; if (!db.objectStoreNames.contains("kv")) { db.close(); coz({}); return; }
          const t = db.transaction("kv", "readonly"); const s = t.objectStore("kv"); const ks = s.getAllKeys(); const vs = s.getAll();
          t.oncomplete = () => { const m = {}; ks.result.forEach((k, i) => { m[k] = ozet(vs.result[i]); }); db.close(); coz(m); };
          t.onerror = () => { db.close(); coz({ __hata: String(t.error) }); }; }; }); }
    return o; };
  const idbKarsilastir = async (ikinci) => {
    const b = ssOku("__k6_idb_bek", null); const g = await idbGercek();
    if (b === null) { ssYaz("__k6_idb_bek", g); return null; }
    const kayip = [], farkli = [];
    for (const db of Object.keys(b)) for (const k of Object.keys(b[db] || {})) { if (!g[db] || !(k in g[db])) kayip.push(db + "|" + k); else if (g[db][k] !== b[db][k]) farkli.push(db + "|" + k); }
    if ((kayip.length || farkli.length) && !ikinci) { await new Promise((r) => setTimeout(r, 1500)); return idbKarsilastir(true); }
    if (kayip.length || farkli.length) olay({ tur: "KAYIP-IDB", kayip: kayip.slice(0, 40), farkli: farkli.slice(0, 40), dbler: Object.keys(g) });
    else olay({ tur: "IDB-YUKLEME", dbler: Object.fromEntries(Object.entries(g).map(([d, m]) => [d, Object.keys(m).length])) });
    return null; };
  window.__k6IdbKarsilastir = () => idbKarsilastir(false);
  setTimeout(() => { idbKarsilastir(false).catch((e) => olay({ tur: "IDB-KARSILASTIRMA-HATA", hata: String(e) })); }, 0);
  window.addEventListener("pagehide", () => olay({ tur: "AYRILIS", ls: lsUz() }));
}

// ---------------- Node tarafı ----------------
// izKur(sayfa, { kanitDizini }) → { adim(ad), dur(), olaylar, kayip, kanitAl(neden), kimlikRaporu() }
async function izKur(sayfa, { kanitDizini }) {
  fs.mkdirSync(kanitDizini, { recursive: true });
  const olaylar = []; const gorulen = new Set(); let sonSeq = 0; let adimAdi = "başlangıç";
  // ssSifir: sessionStorage'ın boş bulunduğu yüklemeler (DÜZENEK olayı — veri kaybı değil; koşu durmaz, ayrı sayılır).
  const durum = { kayip: null, ssSifir: [] };
  // Node aynası: ilgili localStorage anahtarı → özet (LS-SET / LS-DEL / LS-CLEAR olaylarından). Yalnız sessionStorage sıfırlanan
  // yüklemede kullanılır (sayfa içi karşılaştırma o yüklemede yapılamaz).
  const ayna = new Map(); let ilkGoruldu = false;
  const al = (o) => {
    if (!o || gorulen.has(o.seq + "|" + o.yuk)) return; gorulen.add(o.seq + "|" + o.yuk);
    if (o.tur === "YUKLEME-ILK") {
      if (ilkGoruldu) {
        durum.ssSifir.push({ seq: o.seq, onceki: sonSeq, adim: adimAdi, t: o.t, ls: o.ls });
        const g = o.anah || {}; const kayip = [...ayna.keys()].filter((k) => !(k in g)); const farkli = [...ayna.keys()].filter((k) => k in g && g[k] !== ayna.get(k));
        if ((kayip.length || farkli.length) && !durum.kayip) durum.kayip = { tur: "KAYIP-LS", ayrinti: "sessionStorage sıfırlanan yüklemede Node aynasıyla", olay: { ...o, kayip, farkli } };
      }
      ilkGoruldu = true; ayna.clear(); for (const [k, v] of Object.entries(o.anah || {})) ayna.set(k, v);
    }
    if (o.tur === "LS-SET") ayna.set(o.a, o.oz);
    if (o.tur === "LS-DEL") ayna.delete(o.a);
    if (o.tur === "LS-CLEAR") ayna.clear();
    sonSeq = o.tur === "YUKLEME-ILK" ? o.seq : Math.max(sonSeq, o.seq); olaylar.push(o);
    if (/^KAYIP-/.test(o.tur) && !durum.kayip) durum.kayip = { tur: o.tur, olay: o };
    if (o.tur === "LS-CLEAR" && !durum.kayip) durum.kayip = { tur: "LS-CLEAR", olay: o };
    if (o.tur === "IDB-DELETEDB" && !durum.kayip) durum.kayip = { tur: "IDB-DELETEDB", olay: o };
  };
  await sayfa.exposeBinding("__k6olay", (_k, o) => al(o));
  await sayfa.addInitScript(sayfaIzi);
  const halkaTopla = async () => { try { (await sayfa.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith("__k6_h_")).map((k) => JSON.parse(sessionStorage.getItem(k))))).sort((x, y) => x.seq - y.seq).forEach(al); } catch (e) { /* sayfa geçişte */ } };
  const adim = async (ad) => { adimAdi = ad; try { await sayfa.evaluate((a) => sessionStorage.setItem("__k6_adim", a), ad); } catch (e) { /* geçişte: sonraki yüklemede */ } };
  // Kimlik yaşam çizelgesi: her bekleyen kimliği hangi anahtarda, hangi adımda belirdi / çıktı, çıkışta hangi yol.
  const kimlikRaporu = () => {
    const sirali = [...olaylar].sort((a, b) => a.t - b.t || a.seq - b.seq);
    const yer = new Map();  // kimlik → Set(anahtar)
    const satir = [];
    for (const o of sirali) {
      if (o.tur === "LS-SET" && o.kimlik) { for (const k of o.kimlik) { const s = yer.get(k) || new Set(); if (!s.has(o.a)) { s.add(o.a); satir.push(`${o.seq}/${o.yuk} [${o.adim}] + ${k} → ${o.a}`); } yer.set(k, s); }
        for (const k of o.giden || []) { const s = yer.get(k); if (s) s.delete(o.a); satir.push(`${o.seq}/${o.yuk} [${o.adim}] - ${k} ← ${o.a} (yazmayla çıktı) yol: ${o.yigin || "?"}`); } }
      if (o.tur === "LS-DEL" && o.kimlik) for (const k of o.kimlik) { const s = yer.get(k); if (s) s.delete(o.a); satir.push(`${o.seq}/${o.yuk} [${o.adim}] - ${k} ← ${o.a} (anahtar silindi) yol: ${o.yigin}`); }
      if (o.tur === "KAYIP-LS") for (const a of [...o.kayip, ...o.farkli]) for (const [k, s] of yer) if (s.has(a)) satir.push(`${o.seq}/${o.yuk} [${o.adim}] !!! ${k} @ ${a} OLAYSIZ ${o.kayip.includes(a) ? "KAYBOLDU" : "DEĞİŞTİ"}`);
    }
    const son = [...yer].map(([k, s]) => `${k}: ${s.size ? [...s].join(", ") : "HİÇBİR YERDE"}`);
    return { satir, son };
  };
  const kanitAl = async (neden) => {
    await halkaTopla();
    const d = await sayfa.evaluate(async () => {
      const ls = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
      const ss = Object.fromEntries(Object.keys(sessionStorage).map((k) => [k, sessionStorage.getItem(k)]));
      const idb = {}; for (const { name, version } of await indexedDB.databases()) {
        idb[name] = await new Promise((coz) => { const q = indexedDB.open(name); q.onerror = () => coz({ __hata: String(q.error) });
          q.onsuccess = () => { const db = q.result; const o = { __surum: version, __depolar: [...db.objectStoreNames] };
            if (!db.objectStoreNames.contains("kv")) { db.close(); coz(o); return; }
            const t = db.transaction("kv", "readonly"); const s = t.objectStore("kv"); const ks = s.getAllKeys(); const vs = s.getAll();
            t.oncomplete = () => { ks.result.forEach((k, i) => { o[k] = vs.result[i]; }); db.close(); coz(o); }; }; }); }
      return { ls, ss, idb, ekran: document.body ? document.body.innerText.slice(0, 3000) : "", href: location.href };
    }).catch((e) => ({ hata: String(e) }));
    const y = (ad, v) => fs.writeFileSync(path.join(kanitDizini, ad), typeof v === "string" ? v : JSON.stringify(v, null, 1));
    y("neden.json", { neden, adim: adimAdi, kayip: durum.kayip, zaman: new Date().toISOString() });
    y("depo-localStorage.json", d.ls || d); y("depo-sessionStorage.json", d.ss || {}); y("depo-indexeddb.json", d.idb || {}); y("ekran.txt", d.ekran || "");
    y("iz.jsonl", [...olaylar].sort((a, b) => a.t - b.t || a.seq - b.seq).map((o) => JSON.stringify(o)).join("\n"));
    const kr = kimlikRaporu(); y("kimlik-cizelgesi.txt", kr.satir.join("\n") + "\n\nSON YER:\n" + kr.son.join("\n"));
    await sayfa.screenshot({ path: path.join(kanitDizini, "ekran.png") }).catch(() => {});
  };
  return { adim, olaylar, durum, kanitAl, halkaTopla, kimlikRaporu, adimAdi: () => adimAdi };
}
module.exports = { izKur };

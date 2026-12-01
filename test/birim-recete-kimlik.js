// BİRİM TESTİ — REÇETE SATIRI KİMLİĞİ VE TÜKETİM BAĞI (v1.744.57)
//
// Kullanıcı: "Reçete seçicilerini kimlik esaslı tamamla; tüketimde reçete satırı bağını gönder ve hedef varyantı sunucuda reçeteden çöz.
// … 'Yalnız değişen reçete satırı denetlenir' kuralında miktar değişikliğinin, satır kopyalamanın ve kimlik değiştirmenin nasıl ele
// alındığını açıkça belgeleyip doğrula."
const { receteSatirKimlikleriniKoru, receteKimlikleriniYaz, receteTuketimBagi, stokV2HareketSatiri, kimlikDeposuKur, receteKimlikSecimiYaz, stokV2AktifAyarla, TABLO_SEMA } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };
console.log("Reçete satırı kimliği");
stokV2AktifAyarla(true);
kimlikDeposuKur(
  [{ id: "v-siyah", urun_id: "astar", renk_id: "r-siyah" }, { id: "v-kahve-a", urun_id: "astar", renk_id: "r-kahve-a" }, { id: "v-kahve-b", urun_id: "astar", renk_id: "r-kahve-b" },
    { id: "v-s40", urun_id: "sunger", olcu_id: "o-40" }, { id: "v-std", urun_id: "astar", renk_id: "r-standart" }],
  [{ id: "r-siyah", ad: "Siyah", tur: "renk" }, { id: "r-kahve-a", ad: "Kahve", tur: "renk", kod: "K1" }, { id: "r-kahve-b", ad: "Kahve", tur: "model", kod: "K2" }, { id: "r-standart", ad: "Standart", tur: "renk" }, { id: "r-gri", ad: "Gri", tur: "renk" }],
  [{ id: "o-40", ad: "40", tur: "Boyut" }, { id: "b-40", ad: "40", tur: "Beden" }]);
const hammadde = [{ id: "astar", ad: "ASTAR", olcuTipi: "Beden", variants: [] }, { id: "sunger", ad: "SÜNGER", olcuTipi: "Boyut", variants: [] }];
const st = (recete) => [...hammadde, { id: "m", ad: "MODEL", recete }];
const s = (id, hid, renk, beden, ek) => ({ id, hammaddeUrunId: hid, hammaddeAd: hid, renk, beden, miktar: 1, ...(ek || {}) });
const kim = (r) => `${r.renk}/${r.renkId || "-"}·${r.beden}/${r.olcuId || "-"}`;
const calis = (eski, yeni) => { const c = receteKimlikleriniYaz(st(eski), st(yeni), null); return { satir: c.liste[2].recete.map(kim), belirsiz: c.belirsiz.map((b) => `${b.tur}:${b.ad}:${b.adaylar.length}`), ayniListe: c.liste[2].recete === yeni }; };

const eski = [s("a", "astar", "Siyah", "Standart"), s("b", "astar", "Kahve", "Standart", { renkId: "r-siyah" }), s("c", "sunger", "Standart", "40", { renkId: "r-standart" })];
bekle("YENİ satır: hammaddenin o adla tek varyant kaydının kimliği yazılır (renk ve ölçü ayrı ayrı; ölçü hammaddenin KENDİ grubundan — Boyut 40)",
  calis(eski, [...eski, s("y1", "astar", "Siyah", "Standart"), s("y2", "sunger", "Standart", "40")]).satir.slice(3), ["Siyah/r-siyah·Standart/-", "Standart/-·40/o-40"]);
bekle("DEĞİŞMEYEN satırlara dokunulmaz: kimliksiz eski satır doldurulmaz, çelişkili eski satır düzeltilmez, yer tutucu kimliği yerinde",
  calis(eski, [...eski, s("y1", "astar", "Siyah", "Standart")]).satir.slice(0, 3), ["Siyah/-·Standart/-", "Kahve/r-siyah·Standart/-", "Standart/r-standart·40/-"]);
const mik = calis(eski, eski.map((r) => (r.id === "b" ? { ...r, miktar: 9, proses: "Saya", mamulRenk: "Bordo" } : r)));
bekle("MİKTAR (ve proses / mamul rengi) değişikliği, satır kimliği aynı: satır değişmemiş sayılır — kimliğe dokunulmaz", [mik.satir[1], mik.ayniListe], ["Kahve/r-siyah·Standart/-", true]);
// BEKLENTİ DEĞİŞTİ (v1.744.96, AÇIK-7 — kullanıcı: "yeni renge kopyalanan satır yeni rengin kimliğini taşımalı; renksiz ile Standart ayrımını
// açık tut"): YENİ satırdaki yer tutucu alan kimlik TAŞIMAZ (eskiden kopyalanan kimlik olduğu gibi kalıyordu — canlıda 1047 satırı böyle Bej'de
// kaldı). DEĞİŞMEYEN eski satırın yer tutucu kimliği hâlâ yerinde (bir üstteki madde: "Standart/r-standart" — mevcut veri değişmez).
bekle("YER TUTUCU: yeni satırda \"Standart\" alanının kimliği yazılmaz; kopyalanan YENİ satırdaki yer tutucu kimliği de SİLİNİR (renksiz kimlik almaz)",
  calis(eski, [...eski, s("k1", "sunger", "Standart", "40", { renkId: "r-standart" })]).satir[3], "Standart/-·40/o-40");
bekle("SATIR KOPYALAMA (yeni satır kimliği), sağlıklı kaynak: kimlik adıyla uyuşuyor — aynen kalır",
  calis(eski, [...eski, s("k2", "astar", "Siyah", "Standart", { renkId: "r-siyah" })]).satir[3], "Siyah/r-siyah·Standart/-");
const kopya = calis(eski, [...eski, s("k3", "astar", "Kahve", "Standart", { renkId: "r-siyah" })]);
bekle("SATIR KOPYALAMA, çelişkili kaynak (ad Kahve, kimlik Siyah): yeni satır sayılır; çelişkili kimlik TAŞINMAZ, ad iki kayda çıktığı için kullanıcıya sorulur",
  [kopya.satir[3], kopya.belirsiz], ["Kahve/-·Standart/-", ["renk:Kahve:2"]]);
bekle("AD DEĞİŞTİ, kimlik eski kaldı (bayat): eski kimlik saklanmaz, yeni adın tek kaydı yazılır",
  calis([s("a", "astar", "Gri", "Standart", { renkId: "r-gri" })], [s("a", "astar", "Siyah", "Standart", { renkId: "r-gri" })]).satir[0], "Siyah/r-siyah·Standart/-");
bekle("AD DEĞİŞTİ, yeni adın hiçbir kaydı yok: kimlik alanı BOŞ kalır (uydurma yok)",
  calis([s("a", "astar", "Siyah", "Standart", { renkId: "r-siyah" })], [s("a", "astar", "Mor", "Standart", { renkId: "r-siyah" })]).satir[0], "Mor/-·Standart/-");
bekle("KİMLİK DEĞİŞTİRME, aynı adlı başka kayda (Kahve K1 → Kahve K2): adıyla uyuşan kimlik aynen kabul",
  calis([s("a", "astar", "Kahve", "Standart", { renkId: "r-kahve-a" })], [s("a", "astar", "Kahve", "Standart", { renkId: "r-kahve-b" })]).satir[0], "Kahve/r-kahve-b·Standart/-");
const bel = calis(eski, [...eski, s("y3", "astar", "Kahve", "Standart")]);
bekle("AYNI ADDA İKİ KAYIT (Kahve renk K1 + Kahve model K2), seçim yok: kimlik yazılmaz, `belirsiz` döner (çağıran sorar; vazgeçilirse reçete kaydedilmez)",
  [bel.satir[3], bel.belirsiz], ["Kahve/-·Standart/-", ["renk:Kahve:2"]]);
receteKimlikSecimiYaz("renk", "astar", "Kahve", "r-kahve-b");
const sec = calis(eski, [...eski, s("y3", "astar", "Kahve", "Standart")]);
bekle("kullanıcı kaydı seçince (model K2) o kimlik yazılır, belirsiz kalmaz", [sec.satir[3], sec.belirsiz], ["Kahve/r-kahve-b·Standart/-", []]);
bekle("seçicide KAYIT seçildiyse (aynı ad, başka kayıt) mevcut satırın tutarlı kimliğinin önüne geçer: K1 → K2",
  calis([s("a", "astar", "Kahve", "Standart", { renkId: "r-kahve-a" })], [s("a2", "astar", "Kahve", "Standart", { renkId: "r-kahve-a" })]).satir[0], "Kahve/r-kahve-b·Standart/-");
kimlikDeposuKur(null, null, null);
bekle("KİMLİKLER OKUNAMADI: yeni satıra kimlik uydurulmaz; adı değişen satırdaki eski kimlik saklanmaz",
  [calis(eski, [...eski, s("y1", "astar", "Siyah", "Standart")]).satir[3], calis([s("a", "astar", "Gri", "Standart", { renkId: "r-gri" })], [s("a", "astar", "Siyah", "Standart", { renkId: "r-gri" })]).satir[0]], ["Siyah/-·Standart/-", "Siyah/-·Standart/-"]);
stokV2AktifAyarla(false);
bekle("stok v2 kapalıyken hiçbir şey yapılmaz", calis(eski, [...eski, s("y1", "astar", "Siyah", "Standart")]).ayniListe, true);

console.log("Tüketim hareketinin reçete bağı");
const mamul = { id: "m", ad: "MODEL" };
bekle("reçeteden düşen hareket iki bağ alanını birlikte taşır", receteTuketimBagi(mamul, { id: "s1", renk: "Siyah", miktar: 2, proses: "Dikim" }, "Siyah"), { receteUrunId: "m", receteSatirId: "s1", receteMiktar: 2, receteProses: "Dikim" });
bekle("renk siparişteki ambalaj tercihinden geldiyse `ambalajRengi` işareti", receteTuketimBagi(mamul, { id: "s1", renk: "Standart" }, "Kırmızı"), { receteUrunId: "m", receteSatirId: "s1", receteMiktar: 0, receteProses: "", ambalajRengi: true });
bekle("kimliği olmayan (çok eski) reçete satırında bağ YOK — yarım bağ gönderilmez", receteTuketimBagi(mamul, { renk: "Siyah" }, "Siyah"), {});
const cocuk = TABLO_SEMA.urunler.cocuklar.find((c) => c.tablo === "stok_hareketleri");
const satir = (h) => stokV2HareketSatiri(cocuk.cikar({ id: "astar", hareketler: [h] })[0], { renkId: "r-siyah", renk: "Siyah", olcuId: null, olcu: null });
const g = satir({ id: "h1", fisNo: "ÜRT-1", renk: "Siyah", beden: "Standart", miktar: -2, kaynak: "Üretim", uretimId: "u1", receteUrunId: "m", receteSatirId: "s1", receteMiktar: 2, receteProses: "Dikim" });
bekle("giden satır: bağ ÜST düzeyde (sunucu oradan okur) + üretim emri + görülen birim miktar / proses; `ek`te de durur (harekette saklanır)",
  [g.receteUrunId, g.receteSatirId, g.uretimId, g.receteMiktar, g.receteProses, g.ek.receteSatirId, "ambalajRengi" in g], ["m", "s1", "u1", 2, "Dikim", "s1", false]);
const g2 = satir({ id: "h2", fisNo: "SG-1", renk: "Siyah", beden: "Standart", miktar: 5, kaynak: "Stok Girişi" });
bekle("reçeteye bağlı olmayan hareket (stok girişi, eski kayıt): bağ alanı YOK — bugünkü yük", ["receteUrunId" in g2, "receteSatirId" in g2], [false, false]);
const g3 = satir({ id: "h3", fisNo: "ÜRT-1", renk: "Siyah", beden: "Standart", miktar: -2, kaynak: "Üretim", receteSatirId: "s1" });
bekle("yalnız bir bağ alanı taşıyan hareket: istemci YARIM bağ göndermez", ["receteUrunId" in g3, "receteSatirId" in g3], [false, false]);
console.log("Reçete düzenlemesinde satır kimliği");
let sayac = 0; const uret = () => `yeni-${(sayac += 1)}`;
const rs = (id, mr, mb, hid, beden, ek) => ({ ...(id ? { id } : {}), mamulRenk: mr, mamulBeden: mb, hammaddeUrunId: hid, beden, renk: "Siyah", miktar: 1, ...(ek || {}) });
const eskiR = [rs("a", "Siyah", "40", "astar", "Standart"), rs("b", "Siyah", "41", "astar", "Standart"), rs("c", "Taba", "40", "astar", "Standart")];
const idl = (l) => l.map((x) => `${x.id}:${x.mamulRenk}/${x.mamulBeden}/${x.hammaddeUrunId}/${x.renk}/${x.miktar}`);
bekle("MİKTAR düzenlemesi (ekran satırı silip kimliksiz yeniden ekliyor): satır KİMLİĞİ korunur", idl(receteSatirKimlikleriniKoru(eskiR, ["a"], [rs(null, "Siyah", "40", "astar", "Standart", { miktar: 7 })], uret)), ["a:Siyah/40/astar/Siyah/7"]);
bekle("RENK düzenlemesi: kimlik korunur (sunucu satırı DEĞİŞMİŞ sayıp doğrular, yeni satır saymaz)", idl(receteSatirKimlikleriniKoru(eskiR, ["a"], [rs(null, "Siyah", "40", "astar", "Standart", { renk: "Kahve" })], uret)), ["a:Siyah/40/astar/Kahve/1"]);
bekle("grup düzenlemesi (birden çok satır, sıra karışık): her satır KENDİ kimliğini alır (mamul rengi + bedeniyle eşlenir, sıraya göre değil)",
  idl(receteSatirKimlikleriniKoru(eskiR, ["a", "b", "c"], [rs(null, "Taba", "40", "astar", "Standart", { miktar: 3 }), rs(null, "Siyah", "41", "astar", "Standart", { miktar: 3 }), rs(null, "Siyah", "40", "astar", "Standart", { miktar: 3 })], uret)), ["c:Taba/40/astar/Siyah/3", "b:Siyah/41/astar/Siyah/3", "a:Siyah/40/astar/Siyah/3"]);
bekle("HAMMADDE değişimi (stok değiştir): aynı mamul rengi + bedenindeki satırın kimliği korunur", idl(receteSatirKimlikleriniKoru(eskiR, ["a"], [rs(null, "Siyah", "40", "sunger", "40")], uret)), ["a:Siyah/40/sunger/Siyah/1"]);
bekle("GERÇEK KOPYA / yeni ekleme (silinen satır yok): YENİ kimlik", idl(receteSatirKimlikleriniKoru(eskiR, [], [rs(null, "Siyah", "40", "astar", "Standart")], uret)), ["yeni-1:Siyah/40/astar/Siyah/1"]);
bekle("bir satır silinip İKİ satır eklendi (bölme): biri eski kimliği alır, öteki yeni kimlik", idl(receteSatirKimlikleriniKoru(eskiR, ["a"], [rs(null, "Siyah", "40", "astar", "Standart"), rs(null, "Siyah", "40", "astar", "Standart", { miktar: 2 })], uret)), ["a:Siyah/40/astar/Siyah/1", "yeni-2:Siyah/40/astar/Siyah/2"]);
bekle("başka mamul rengine KOPYALAMA (kaynak silinmiyor): yeni kimlik; silinen başka satırın kimliği yanlış satıra verilmez", idl(receteSatirKimlikleriniKoru(eskiR, ["c"], [rs(null, "Bordo", "40", "astar", "Standart"), rs(null, "Bordo", "41", "astar", "Standart")], uret)), ["yeni-3:Bordo/40/astar/Siyah/1", "yeni-4:Bordo/41/astar/Siyah/1"]);
bekle("mamul rengi / bedeni değişen birebir düzenleme (silinen = eklenen sayısı): sırayla eşlenir, kimlik korunur", idl(receteSatirKimlikleriniKoru(eskiR, ["a", "b"], [rs(null, "Siyah", "Tüm Bedenler", "astar", "Standart"), rs(null, "Siyah", "42", "astar", "Standart")], uret)), ["a:Siyah/Tüm Bedenler/astar/Siyah/1", "b:Siyah/42/astar/Siyah/1"]);
bekle("kimliğiyle gelen satır aynen; aynı kimlik iki satıra verilmez", idl(receteSatirKimlikleriniKoru(eskiR, ["a"], [rs("a", "Siyah", "40", "astar", "Standart"), rs(null, "Siyah", "40", "astar", "Standart")], uret)), ["a:Siyah/40/astar/Siyah/1", "yeni-5:Siyah/40/astar/Siyah/1"]);
console.log("Üretim emri kimlikli mi");
const { uretimEmriKimliksizMi } = require("./erp.cjs");
const emir = (renk, bedenler, ek) => ({ id: "u1", siparis_no: "UE-1", renk, beden_miktarlari: bedenler.map((b) => ({ beden: b, miktar: 5 })), ek });
bekle("renk ve her beden kimlikli: kimlikli emir", uretimEmriKimliksizMi(emir("Siyah", ["40", "41"], { renkId: "r1", olcuIdleri: { 40: "b40", 41: "b41" } })), false);
bekle("ek boş (eski emir): KİMLİKSİZ", uretimEmriKimliksizMi(emir("Siyah", ["40"], {})), true);
bekle("renk kimliği yok: KİMLİKSİZ", uretimEmriKimliksizMi(emir("Siyah", ["40"], { olcuIdleri: { 40: "b40" } })), true);
bekle("bir bedenin kimliği yok: KİMLİKSİZ", uretimEmriKimliksizMi(emir("Siyah", ["40", "41"], { renkId: "r1", olcuIdleri: { 40: "b40" } })), true);
bekle("renksiz / bedensiz (yer tutucu) emirde kimlik beklenmez", uretimEmriKimliksizMi(emir("Standart", ["Standart"], {})), false);
console.log("Mamul bağı: satır seçimi kimlikle, reçete satırına mamul kimliği");
const { receteSatiriMamulRenginde, receteSatiriBedenAdi } = require("./erp.cjs");
stokV2AktifAyarla(true);
kimlikDeposuKur(
  [{ id: "m-s40", urun_id: "m", renk_id: "r-siyah", olcu_id: "b-40" }, { id: "m-s41", urun_id: "m", renk_id: "r-siyah", olcu_id: "b-41" }, { id: "m-ka40", urun_id: "m", renk_id: "r-kahve-a", olcu_id: "b-40" }, { id: "m-kb40", urun_id: "m", renk_id: "r-kahve-b", olcu_id: "b-40" },
    { id: "v-siyah", urun_id: "astar", renk_id: "r-siyah" }],
  [{ id: "r-siyah", ad: "Siyah", tur: "renk" }, { id: "r-kahve-a", ad: "Kahve", tur: "renk", kod: "K1" }, { id: "r-kahve-b", ad: "Kahve", tur: "model", kod: "K2" }],
  [{ id: "b-40", ad: "40", tur: "Beden" }, { id: "b-41", ad: "41", tur: "Beden" }, { id: "o-40", ad: "40", tur: "Boyut" }]);
bekle("renk: satır ve emir kimlikli → kimlik karşılaştırılır (aynı adlı iki mamul rengi KARIŞMAZ)",
  [receteSatiriMamulRenginde({ mamulRenk: "Kahve", mamulRenkId: "r-kahve-a" }, "m", "Kahve", "r-kahve-a"), receteSatiriMamulRenginde({ mamulRenk: "Kahve", mamulRenkId: "r-kahve-a" }, "m", "Kahve", "r-kahve-b")], [true, false]);
bekle("renk: satır yalnız adlı, ad üründe TEK kayıt → kimliğe çözülür ve emrin kimliğiyle karşılaştırılır",
  [receteSatiriMamulRenginde({ mamulRenk: "Siyah" }, "m", "Siyah", "r-siyah"), receteSatiriMamulRenginde({ mamulRenk: "Siyah" }, "m", "Kahve", "r-kahve-a")], [true, false]);
bekle("renk: satır yalnız adlı ve ad üründe İKİ kayıt → kimlik çözülemez, ada göre (kararı sunucu verir: KR089)", receteSatiriMamulRenginde({ mamulRenk: "Kahve" }, "m", "Kahve", "r-kahve-b"), true);
bekle("beden: kimlikle eşleşen emir bedeninin ADI döner; emirde olmayan beden → null",
  [receteSatiriBedenAdi({ mamulBeden: "41", mamulOlcuId: "b-41" }, "m", ["40", "41"], { 40: "b-40", 41: "b-41" }), receteSatiriBedenAdi({ mamulBeden: "41", mamulOlcuId: "b-41" }, "m", ["40"], { 40: "b-40" })], ["41", null]);
bekle("beden: aynı adlı başka gruptaki kayıt (Boyut 40) Beden 40 emrine uymaz", receteSatiriBedenAdi({ mamulBeden: "40", mamulOlcuId: "o-40" }, "m", ["40"], { 40: "b-40" }), null);
bekle("beden: satır yalnız adlı → mamulün varyantından çözülür", receteSatiriBedenAdi({ mamulBeden: "40" }, "m", ["40", "41"], { 40: "b-40", 41: "b-41" }), "40");
const mst = (recete) => [{ id: "astar", ad: "ASTAR", olcuTipi: "Beden", variants: [] }, { id: "m", ad: "MODEL", olcuTipi: "Beden", recete }];
const mkim = (r) => `${r.mamulRenk}/${r.mamulRenkId || "-"}·${r.mamulBeden}/${r.mamulOlcuId || "-"}`;
const mcalis = (eski, yeni) => { const c = receteKimlikleriniYaz(mst(eski), mst(yeni), null); return { satir: c.liste[1].recete.map(mkim), h: c.liste[1].recete.map((r) => r.renkId || "-"), belirsiz: c.belirsiz.map((b) => `${b.tur}:${b.ad}:${b.adaylar.length}`) }; };
const ms = (id, mr, mb, ek) => ({ id, hammaddeUrunId: "astar", hammaddeAd: "ASTAR", renk: "Siyah", beden: "Standart", mamulRenk: mr, mamulBeden: mb, miktar: 1, ...(ek || {}) });
bekle("YENİ satır: mamul rengi ve bedeni kimliği MAMULÜN kendi varyantlarından yazılır", mcalis([], [ms("a", "Siyah", "41")]).satir, ["Siyah/r-siyah·41/b-41"]);
bekle("\"TÜM BEDENLER\" kapsamı: beden kimliği YAZILMAZ; var olan alana dokunulmaz", [mcalis([], [ms("a", "Siyah", "Tüm Bedenler")]).satir[0], mcalis([], [ms("a", "Siyah", "Tüm Bedenler", { mamulOlcuId: "x" })]).satir[0]], ["Siyah/r-siyah·Tüm Bedenler/-", "Siyah/r-siyah·Tüm Bedenler/x"]);
const mes = [ms("a", "Siyah", "40", { renkId: "r-yanlis" })];
bekle("yalnız MAMUL tarafı değişti (beden 40 → 41): mamul kimliği yazılır; hammadde tarafına (çelişkili olsa da) dokunulmaz", [mcalis(mes, [{ ...mes[0], mamulBeden: "41" }]).satir[0], mcalis(mes, [{ ...mes[0], mamulBeden: "41" }]).h[0]], ["Siyah/r-siyah·41/b-41", "r-yanlis"]);
bekle("yalnız miktar değişti: iki tarafa da dokunulmaz (mevcut satır doldurulmaz)", mcalis(mes, [{ ...mes[0], miktar: 9 }]).satir[0], "Siyah/-·40/-");
const mb2 = mcalis([], [ms("a", "Kahve", "40")]);
bekle("mamulde AYNI ADLI iki renk: kimlik yazılmaz, `belirsiz` (kayıt sorulur)", [mb2.satir[0], mb2.belirsiz], ["Kahve/-·40/b-40", ["renk:Kahve:2"]]);
kimlikDeposuKur(
  [{ id: "v-siyah", urun_id: "astar", renk_id: "r-siyah" }, { id: "v-p", urun_id: "astar", renk_id: "r-pasif" }, { id: "m-s40", urun_id: "m", renk_id: "r-siyah", olcu_id: "b-40" }],
  [{ id: "r-siyah", ad: "Siyah", tur: "renk" }, { id: "r-pasif", ad: "Mavi", tur: "renk", aktif: false }], [{ id: "b-40", ad: "40", tur: "Beden" }]);
const pas = (eski, yeni) => receteKimlikleriniYaz(mst(eski), mst(yeni), null).pasif.map((x) => `${x.tur}:${x.ad}`);
const pe = [{ id: "p", hammaddeUrunId: "astar", hammaddeAd: "ASTAR", renk: "Mavi", renkId: "r-pasif", beden: "Standart", mamulRenk: "Siyah", mamulBeden: "40", miktar: 1 }];
bekle("YENİ satır pasif renk kaydına bağlanıyor → `pasif` döner (reçete kaydedilmez)", pas([], [{ ...pe[0], renkId: undefined }]), ["renk:Mavi"]);
bekle("pasif renge bağlı ESKİ satırda yalnız miktar değişti → pasif bildirilmez (eski satır kaydı engellemez)", pas(pe, [{ ...pe[0], miktar: 5 }]), []);
bekle("mevcut satırın rengi pasif kayda ÇEVRİLDİ → `pasif`", pas([{ ...pe[0], renk: "Siyah", renkId: "r-siyah" }], pe), ["renk:Mavi"]);
stokV2AktifAyarla(false); kimlikDeposuKur(null, null, null);
bekle("stok v2 kapalı / kimlikler yok: satır seçimi bugünkü gibi ADLA", [receteSatiriMamulRenginde({ mamulRenk: "Siyah" }, "m", "Siyah", null), receteSatiriBedenAdi({ mamulBeden: "40" }, "m", ["40", "41"], null)], [true, "40"]);
(async () => {
  console.log("Sunucuda reçete paketi var mı (tüketimden önce)");
  const { recetePaketiDenetle } = require("./erp.cjs");
  const dene = async (yanit) => { const eski = global.fetch; global.fetch = async () => yanit; try { await recetePaketiDenetle(); return "tamam"; } catch (e) { return String(e.message).slice(0, 60); } finally { global.fetch = eski; } };
  const y = (durum, govde) => ({ ok: durum < 400, status: durum, headers: { get: () => "application/json" }, text: async () => JSON.stringify(govde), json: async () => govde });
  const sonuclar = [await dene(y(200, 9)), await dene(y(200, 8)), await dene(y(404, { code: "PGRST202", message: "Could not find the function public.rct_surum" }))];
  if (sonuclar.every((x) => /Supabase|bağlantı|doğrulanamadı/.test(x) && x !== "tamam")) console.log("  (birim ortamında bulut kapalı: paket denetimi ekran sınamasında ölçülür)");
  else bekle("sürüm 9 → tamam · sürüm 8 → eski, gönderilmez · fonksiyon yok → paket kurulu değil, gönderilmez", sonuclar.map((x) => (x === "tamam" ? x : /eski/.test(x) ? "eski" : /kurulu değil/.test(x) ? "yok" : x)), ["tamam", "eski", "yok"]);
  // PAKET SONRADAN KALDIRILIRSA (v1.744.64 — inceleme bulgusu): olumlu yanıt SAKLANMAZ. Aynı açık sayfada ilk denetim geçtikten sonra paket
  // geri alınırsa bir sonraki gönderim sunucuya YENİDEN sorar ve durur.
  { let soru = 0; let kurulu = true; const eski = global.fetch;
    global.fetch = async () => { soru += 1; return kurulu ? y(200, 9) : y(404, { code: "PGRST202", message: "Could not find the function public.rct_surum" }); };
    const bir = async () => { try { await recetePaketiDenetle(); return "tamam"; } catch (e) { return /kurulu değil/.test(String(e.message)) ? "yok" : String(e.message).slice(0, 40); } };
    const s1 = await bir(); const s2 = await bir(); kurulu = false; const s3 = await bir(); kurulu = true; const s4 = await bir(); global.fetch = eski;
    if ([s1, s2, s3, s4].every((x) => x !== "tamam" && x !== "yok")) console.log("  (birim ortamında bulut kapalı: saklamama ekran / API sınamasında ölçülür)");
    else bekle("paket kuruluyken iki gönderim → iki soru; paket KALDIRILINCA açık sayfa durur; yeniden kurulunca yenilemeden çalışır; dört gönderimde dört soru", [s1, s2, s3, s4, soru], ["tamam", "tamam", "yok", "tamam", 4]); }
  process.exit(hata);
})();


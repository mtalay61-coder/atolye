#!/usr/bin/env node
// tanim-is-sirasi senaryosunun TEK bir durumunu koşar (senaryo dosyası değişmeden, bellekte derlenip iç işlevleri açılır) ve tam sonucu basar.
// Kullanım (istemcinin test/ dizininde): node <bu dosya> <istemci test dizini> <K1…K9> <bekleyen-once|otomatik-once>
// Önyükleyiciyle (NODE_OPTIONS="--require https-kok-onyukle.js") istek günlüğü ve depo dökümü alınır.
const Module = require("module"), fs = require("fs"), path = require("path");
const dosya = path.join(path.resolve(process.argv[2]), "senaryo-tanim-is-sirasi.js");
const m = new Module(dosya, null); m.filename = dosya; m.paths = Module._nodeModulePaths(path.dirname(dosya));
m._compile(fs.readFileSync(dosya, "utf8") + "\nmodule.exports.kos = kos; module.exports.kosZincir = kosZincir;", dosya);
const d = process.argv[3]; const f = /^K[1-4]$/.test(d) ? m.exports.kos : m.exports.kosZincir;
f(d, process.argv[4]).then((r) => { console.log(JSON.stringify(r, null, 2)); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });

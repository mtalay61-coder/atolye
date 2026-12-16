# TEMEL ŞEMA KAYNAK ÖLÇÜMÜ (17 Aralık; 241 A-1, görev 19) — YALNIZ YEREL.
# Zincirdeki (kur.sh ile kurulmuş taze taban) her public tablo sütununun türünü / NOT NULL / varsayılanını, depodaki TEST DIŞI SQL
# kaynaklarının (git ls-files '*.sql' eksi test/, stok-v2/test/, geri-al / geri-donus) create table ve alter table … add column
# bildirimiyle karşılaştırır. Geçişin `eski_` önekiyle yeniden adlandırdığı tablo, kaynaktaki özgün adıyla eşlenir.
# Sınıflar: AYNI · FARKLI (tür) · KAYNAK_CELISKILI (iki kaynak iki tür) · KAYNAKSIZ (ilk DDL'i depoda yok — tahmin olarak kalır).
# Kısıt farkı: kaynakta NOT NULL / default yazıyor, zincirde yok. Ayrıştırma düzenli ifadeyle: kaynakta biçimi olağandışı bir bildirim
# kaçabilir (o sütun KAYNAKSIZ görünür — yanlış "AYNI" vermez).
# Kullanım (depo kökünden): python3 test/temiz-kurulum/sema-kaynak.py <taban> <cikti.json>  → özet + test/temiz-kurulum/cikti/sema-kaynak.txt
import re, subprocess, sys, collections, json
db = sys.argv[1]
dosyalar = [f for f in subprocess.check_output(['git','ls-files','*.sql'], text=True).split()
            if not f.startswith(('test/','stok-v2/test/')) and 'geri-al' not in f and 'geri-donus' not in f]
TUR = r"(?:text\[\]|text|integer|int|bigint|smallint|numeric(?:\([0-9, ]+\))?|boolean|bool|jsonb|json|uuid|date|timestamptz|timestamp(?: with(?:out)? time zone)?|text\[\]|bigserial|serial|double precision|real|char(?:acter)?(?: varying)?(?:\(\d+\))?|varchar(?:\(\d+\))?|bytea|inet|xid8)"
kaynak = collections.defaultdict(list)
def norm(t):
    t = t.lower().strip()
    return {'int':'integer','bool':'boolean','timestamptz':'timestamp with time zone','timestamp':'timestamp without time zone',
            'bigserial':'bigint','serial':'integer','varchar':'character varying'}.get(t, t)
for f in dosyalar:
    try: s = open(f, encoding='utf-8', errors='replace').read()
    except Exception: continue
    # yorumları at (satır sayısı korunur)
    s2 = re.sub(r'--[^\n]*', '', s)
    for m in re.finditer(r'alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(?:public\.)?"?(\w+)"?\s+((?:[^;]|\n)*?);', s2, re.I):
        tab = m.group(1).lower()
        for c in re.finditer(r'add\s+column\s+(?:if\s+not\s+exists\s+)?"?(\w+)"?\s+(' + TUR + r')([^,;]*)', m.group(2), re.I):
            satir = s2.count('\n', 0, m.start(2) + c.start()) + 1
            kaynak[(tab, c.group(1).lower())].append((norm(c.group(2)), c.group(3).strip()[:60], f'{f}:{satir}'))
    for m in re.finditer(r'create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?"?(\w+)"?\s*\(', s2, re.I):
        tab = m.group(1).lower(); i = m.end(); d = 1; j = i
        while j < len(s2) and d:
            d += {'(':1, ')':-1}.get(s2[j], 0); j += 1
        govde = s2[i:j-1]
        # üst düzey virgüllerle böl
        parca, d, b = [], 0, 0
        for k, ch in enumerate(govde):
            if ch == '(': d += 1
            elif ch == ')': d -= 1
            elif ch == ',' and d == 0: parca.append((b, govde[b:k])); b = k + 1
        parca.append((b, govde[b:]))
        for (b, p) in parca:
            c = re.match(r'\s*"?(\w+)"?\s+(' + TUR + r')(?!\w)(.*)', p, re.I | re.S)
            if not c or c.group(1).lower() in ('primary','unique','constraint','check','foreign','exclude','like'): continue
            satir = s2.count('\n', 0, i + b) + 1 + (len(p) - len(p.lstrip('\n')) and 0)
            kaynak[(tab, c.group(1).lower())].append((norm(c.group(2)), ' '.join(c.group(3).split())[:60], f'{f}:{satir}'))
q = """select c.relname, a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull, coalesce(pg_get_expr(d.adbin, d.adrelid), '')
 from pg_attribute a join pg_class c on c.oid = a.attrelid left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
 where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped order by 1, a.attnum"""
db_s = [l.split('\t') for l in subprocess.check_output(['psql','-X','-At','-F','\t','-d',db,'-c',q], text=True).splitlines()]
sonuc = collections.Counter(); satirlar = []
for tab, col, tur, nn, vars_ in db_s:
    k = kaynak.get((tab, col), []) or (kaynak.get((tab[5:], col), []) if tab.startswith('eski_') else [])
    turler = sorted({t for t, _, _ in k})
    if not k: durum = 'KAYNAKSIZ'
    elif len(turler) > 1: durum = 'KAYNAK_CELISKILI'
    elif turler[0] == tur or (turler[0].startswith('numeric') and tur.startswith('numeric')) : durum = 'AYNI'
    else: durum = 'FARKLI'
    sonuc[durum] += 1
    satirlar.append({'tablo': tab, 'sutun': col, 'zincir': tur, 'notnull': nn == 't', 'varsayilan': vars_, 'durum': durum,
                     'kaynak': [{'tur': t, 'ek': e, 'yer': y} for t, e, y in k]})
json.dump(satirlar, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
import re as _re
kisit = []
for r in satirlar:
    if r['durum'] == 'AYNI' and r['kaynak']:
        ek = ' '.join(k['ek'].lower() for k in r['kaynak'])
        if (('not null' in ek or 'primary key' in ek) and not r['notnull']) or ('default' in ek and not r['varsayilan']):
            kisit.append(f"{r['tablo']}.{r['sutun']}")
yaz = [f"# Temel şema kaynak ölçümü — taban {db}", f"SÜTUN {len(satirlar)}: " + ' · '.join(f'{k} {v}' for k, v in sorted(sonuc.items())),
       f"KISIT FARKI {len(kisit)}: " + ', '.join(kisit)]
for r in satirlar:
    if r['durum'] in ('FARKLI', 'KAYNAK_CELISKILI'):
        yaz.append(f"{r['durum']} {r['tablo']}.{r['sutun']} zincir {r['zincir']} ← " + '; '.join(f"{k['tur']} ({k['yer']})" for k in r['kaynak']))
ks = collections.defaultdict(list)
for r in satirlar:
    if r['durum'] == 'KAYNAKSIZ': ks[r['tablo']].append(f"{r['sutun']}:{r['zincir']}")
yaz.append(f"KAYNAKSIZ {sum(map(len, ks.values()))} sütun / {len(ks)} tablo (türü tahmin; canlı salt okur çıktısıyla kesinleşir):")
yaz += [f"  {t} ({len(v)}): " + ', '.join(v) for t, v in sorted(ks.items())]
import os
os.makedirs('test/temiz-kurulum/cikti', exist_ok=True)
open('test/temiz-kurulum/cikti/sema-kaynak.txt', 'w').write('\n'.join(yaz) + '\n')
print(dict(sonuc), 'kısıt farkı', len(kisit))

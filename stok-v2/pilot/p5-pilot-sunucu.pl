#!/usr/bin/env perl
# =====================================================================================================================
#  PİLOT P-5 — KORUMALI YEREL PİLOT SUNUCUSU (18 Aralık 2026; plan wplan 248 P-5). G-25 `korumali-sunucu.js` deseninin perl eşleniği
#  (kullanıcı makinesinde node yok; perl + çekirdek modüller yeter).
# =====================================================================================================================
#  NEDEN: istemci (atolye-erp-v1.744.959.html) varsayılan olarak CANLI projeye (mqdgucoomgqcvhvgixbl) bağlanır; pilot ayrı bir
#  adresten açılmalı ve YALNIZ pilot projesine bağlanabilmeli. Kullanıcı kararı: ayrı pilot adresi / çalıştırma yöntemi; yayın ve
#  surum.json değişmez; parola / gizli anahtar istemciye, mesaja, depoya girmez.
#  NE YAPAR:
#   • yalnız 127.0.0.1'de dinler (ağdaki başka cihaz erişemez); ayrı köken (http://127.0.0.1:<port>) = ayrı tarayıcı deposu — yayındaki
#     uygulamanın (erp.newdiamond.com.tr) cihaz verisine, oturumuna, firma seçimine dokunmaz;
#   • YALNIZ sabitlenmiş tek HTML'i verir; SHA-256 başlangıçta VE her istekte denetlenir (tutmazsa başlamaz / 409); başka her yol 404
#     (manifest, sw.js, surum.json, firmalar.json dahil — servis çalışanı kurulmaz, otomatik sürüm geçişi olmaz);
#   • her yanıta İçerik Güvenlik Politikası: tarayıcı YALNIZ pilot projesine (https + wss) ve esm.sh'a (uygulamanın modülleri) bağlanır;
#     canlı proje, G-25 projesi ve başka her adres tarayıcıda engellenir (istek ağa çıkmaz);
#   • "/" giriş sayfası bu kökenin firma seçimini pilot projesine yazar (adres + AÇIK anahtar) ve uygulamaya geçer.
#  PİLOT KİMLİĞİ SABİT: pebqvacukggzgbdpnpab. Canlı ve G-25 kimliği CSP'de / anahtarda görünürse başlamaz.
#  KULLANIM:  PILOT_ANAHTAR=sb_publishable_… perl p5-pilot-sunucu.pl <html> <beklenen-sha256> [port]
#             Gizli anahtar (sb_secret_…, service_role JWT) ve eski biçim JWT REDDEDİLİR. Durdurmak: Ctrl+C.
# =====================================================================================================================
use strict;
use warnings;
use IO::Socket::INET ();
use Digest::SHA ();
use File::Basename ();

my $PILOT_REF = 'pebqvacukggzgbdpnpab';
my @YASAK_REF = ('mqdgucoomgqcvhvgixbl', 'drtmnovafswzcmpacubl');   # canlı, G-25 deneme
my $PILOT_URL = "https://$PILOT_REF.supabase.co";

sub dur { print STDERR "DURDU: $_[0]\n"; exit 2; }
my ($html, $beklenen, $port) = @ARGV;
dur("kullanım: PILOT_ANAHTAR=sb_publishable_… perl p5-pilot-sunucu.pl <html> <sha256> [port]")
  unless defined $html && defined $beklenen && $beklenen =~ /^[0-9a-f]{64}$/;
$port = 8735 unless defined $port && $port =~ /^\d{4,5}$/;
my $anahtar = $ENV{PILOT_ANAHTAR} // '';
$anahtar =~ s/^\s+|\s+$//g;
dur("PILOT_ANAHTAR gizli (secret) anahtar — asla kullanılmaz") if $anahtar =~ /^sb_secret_/i;
dur("PILOT_ANAHTAR yalnız AÇIK (sb_publishable_…) anahtar olabilir") unless $anahtar =~ /^sb_publishable_[A-Za-z0-9_-]{10,}$/;
for my $y (@YASAK_REF) { dur("yasak proje kimliği ($y)") if $PILOT_URL =~ /\Q$y\E/ || $anahtar =~ /\Q$y\E/; }

sub oku {
  open(my $f, '<:raw', $html) or return undef;
  local $/; my $b = <$f>; close $f; return $b;
}
my $ilk = oku(); dur("HTML okunamadı: $html") unless defined $ilk;
my $sha = Digest::SHA::sha256_hex($ilk);
dur("HTML özeti tutmuyor: $sha ≠ $beklenen") unless $sha eq $beklenen;
my $DOSYA = '/' . File::Basename::basename($html);
dur("HTML adı yalnız harf / rakam / . - _ olabilir") unless $DOSYA =~ m{^/[A-Za-z0-9._-]+$};

# CSP — connect-src yalnız pilot + esm.sh. 'unsafe-inline': uygulama tek HTML, betiği gömülü. img: veri / blob + pilot depolaması.
my $CSP = join('; ',
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline' https://esm.sh",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: $PILOT_URL",
  "connect-src $PILOT_URL wss://$PILOT_REF.supabase.co https://esm.sh",
  "worker-src 'none'", "frame-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "manifest-src 'none'");
for my $y (@YASAK_REF) { dur("CSP yasak projeyi içeriyor ($y)") if $CSP =~ /\Q$y\E/; }

# Giriş sayfası: anahtar ve adres JSON olarak gömülür (biçim yukarıda denetlendi: yalnız [A-Za-z0-9_-]).
my $GIRIS = qq{<!doctype html><meta charset="utf-8"><title>Pilot</title><body style="font-family:sans-serif">
<p>Pilot projesine bağlanılıyor ($PILOT_REF)…</p><script>
try {
  localStorage.setItem("firma:secim", JSON.stringify({ kod: "pilot", ad: "PİLOT ($PILOT_REF)", url: "$PILOT_URL", anahtar: "$anahtar" }));
  location.replace("$DOSYA");
} catch (e) { document.body.textContent = "Firma seçimi yazılamadı: " + e; }
</script>};

my $dinle = IO::Socket::INET->new(LocalAddr => '127.0.0.1', LocalPort => $port, Listen => 16, ReuseAddr => 1, Proto => 'tcp')
  or dur("127.0.0.1:$port dinlenemiyor ($!) — port dolu olabilir");
$| = 1;
print "hazır: http://127.0.0.1:$port/ → $DOSYA (sha256 " . substr($beklenen, 0, 12) . "…) · bağlantı izni: $PILOT_URL, esm.sh\n";

sub yanit {
  my ($c, $kod, $tur, $govde) = @_;
  my %ad = (200 => 'OK', 404 => 'Not Found', 405 => 'Method Not Allowed', 409 => 'Conflict', 500 => 'Internal Server Error');
  $govde //= '';
  utf8::encode($govde) if utf8::is_utf8($govde);
  print $c "HTTP/1.1 $kod $ad{$kod}\r\n",
    "Content-Security-Policy: $CSP\r\n", "X-Content-Type-Options: nosniff\r\n", "Referrer-Policy: no-referrer\r\n",
    "Cache-Control: no-store\r\n", ($tur ? "Content-Type: $tur\r\n" : ''), "Content-Length: " . length($govde) . "\r\n",
    "Connection: close\r\n\r\n", $govde;
}
while (my $c = $dinle->accept) {
  binmode $c;
  $c->autoflush(1);
  # Tarayıcı istek göndermeden ön bağlantı açabilir; tek iş parçacıklı sunucu onu beklerse kilitlenir → okuma 5 sn ile sınırlı.
  my $satir = eval {
    local $SIG{ALRM} = sub { die "zaman\n" }; alarm 5;
    my $s = <$c>;
    if (defined $s) { while (my $b = <$c>) { last if $b =~ /^\r?\n$/; } }   # başlıklar okunur, kullanılmaz (yalnız GET)
    alarm 0; $s;
  };
  alarm 0;
  unless (defined $satir) { close $c; next; }
  my ($yontem, $yol) = $satir =~ /^(\S+)\s+(\S+)/;
  $yontem //= ''; $yol //= '/'; $yol =~ s/\?.*//;
  if ($yontem ne 'GET') { yanit($c, 405); }
  elsif ($yol eq '/') { yanit($c, 200, 'text/html; charset=utf-8', $GIRIS); }
  elsif ($yol eq $DOSYA) {
    my $b = oku();
    if (!defined $b) { yanit($c, 500); }
    elsif (Digest::SHA::sha256_hex($b) ne $beklenen) { yanit($c, 409, 'text/plain; charset=utf-8', "HTML özeti değişti — pilot durduruldu"); print STDERR "UYARI: HTML özeti değişti (409)\n"; }
    else { yanit($c, 200, 'text/html; charset=utf-8', $b); }
  }
  else { yanit($c, 404); }
  close $c;
}

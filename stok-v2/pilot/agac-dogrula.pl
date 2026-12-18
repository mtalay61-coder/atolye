#!/usr/bin/env perl
# =====================================================================================================================
#  PİLOT P-2 ÖNCESİ — ÇIKARILMIŞ KLASÖR = SABİT COMMIT Mİ? (SALT OKUR; 18 Aralık 2026, plan wplan 248 P-2)
# =====================================================================================================================
#  KULLANIM:  perl stok-v2/pilot/agac-dogrula.pl <depo> <commit> <klasör>
#     örnek:  perl ~/atolye-pilot-lf/stok-v2/pilot/agac-dogrula.pl ~/atolye-pilot-lf 42d8725b ~/pilot-42d8725b
#
#  NE YAPAR: `git ls-tree -r -z <commit>` ile commit'teki her dosyanın git blob kimliğini alır; klasördeki aynı yoldaki dosyanın
#  blob kimliğini KENDİSİ hesaplar (sha1("blob <bayt>\0" + içerik), ikili okuma — satır sonu dönüşümü YOK). Ayrıca klasörde olup
#  commit'te olmayan dosyaları sayar. Hiçbir dosyayı yazmaz / değiştirmez; veritabanına bağlanmaz.
#
#  NEDEN BU BETİK: Windows'ta (MSYS2 / Git Bash) dosya başına süreç açan denetim çok yavaş; `git hash-object --stdin-paths`
#  ile toplu denetim 3207 dosyanın hepsinde fark verdi (nedeni ölçülmedi — yol çevirisi ya da yerel git ayarı olabilir). Bu betik
#  tek perl süreci + tek git süreci kullanır ve git'in dosya okuma / dönüşüm ayarlarına bağlı DEĞİLDİR.
#
#  ÇIKIŞ: 0 = birebir aynı (fark 0, eksik 0, fazla 0); 1 = fark var; 2 = kullanım / git hatası.
# =====================================================================================================================
use strict;
use warnings;
use Digest::SHA ();
use File::Find ();

my ($depo, $commit, $klasor) = @ARGV;
die "kullanım: perl $0 <depo> <commit> <klasör>\n" unless defined $klasor;
-d $depo   or do { print STDERR "DUR — depo klasörü yok: $depo\n"; exit 2 };
-d $klasor or do { print STDERR "DUR — klasör yok: $klasor\n"; exit 2 };
$klasor =~ s{/+$}{};

my $tam = `git -C "$depo" rev-parse --verify "$commit^{commit}"`;
$? == 0 or do { print STDERR "DUR — commit çözülemedi: $commit\n"; exit 2 };
chomp $tam;

# commit'teki dosyalar: mod tür kimlik \t yol \0  (yol ham bayt; -z ile tırnaklama yok)
open(my $lt, '-|', 'git', '-C', $depo, 'ls-tree', '-r', '-z', '--full-tree', $tam)
  or do { print STDERR "DUR — git ls-tree açılamadı\n"; exit 2 };
binmode $lt;
my (%bek, $tuhaf);
{ local $/ = "\0";
  while (my $s = <$lt>) {
    chop $s;
    my ($ust, $yol) = split /\t/, $s, 2;
    my ($mod, $tur, $kimlik) = split / /, $ust;
    if ($tur ne 'blob' || $mod !~ /^100/) { $tuhaf++; next; }   # alt modül / sembolik bağ: ayrıca sayılır
    $bek{$yol} = $kimlik;
  } }
close $lt or do { print STDERR "DUR — git ls-tree hatası\n"; exit 2 };

my ($ayni, @fark, @eksik, @fazla) = (0);
for my $yol (sort keys %bek) {
  my $p = "$klasor/$yol";
  unless (-f $p) { push @eksik, $yol; next; }
  open(my $fh, '<:raw', $p) or do { push @eksik, "$yol (okunamadı)"; next; };
  local $/; my $icerik = <$fh>; $icerik = '' unless defined $icerik; close $fh;
  my $h = Digest::SHA::sha1_hex('blob ' . length($icerik) . "\0" . $icerik);
  if ($h eq $bek{$yol}) { $ayni++ } else {
    my $cr = () = $icerik =~ /\r\n/g;
    push @fark, sprintf('%s (beklenen %s, bulunan %s, %d bayt, CRLF %d)', $yol, substr($bek{$yol}, 0, 12), substr($h, 0, 12), length $icerik, $cr);
  }
}
File::Find::find({ no_chdir => 1, wanted => sub {
  return unless -f $_;
  (my $g = $File::Find::name) =~ s{^\Q$klasor\E/}{};
  push @fazla, $g unless exists $bek{$g};
} }, $klasor);

printf "commit: %s\nklasör: %s\ncommit'teki dosya: %d · aynı: %d · FARK: %d · EKSİK: %d · FAZLA: %d%s\n",
  $tam, $klasor, scalar(keys %bek), $ayni, scalar(@fark), scalar(@eksik), scalar(@fazla), $tuhaf ? " · blob dışı girdi: $tuhaf" : '';
for (['FARK', \@fark], ['EKSİK', \@eksik], ['FAZLA', \@fazla]) {
  my ($ad, $l) = @$_; next unless @$l;
  print "-- $ad (ilk 15):\n"; print "   $_\n" for @$l[0 .. ($#$l < 14 ? $#$l : 14)];
}
my $temiz = !@fark && !@eksik && !@fazla && !$tuhaf;
print $temiz ? "SONUÇ: BİREBİR AYNI — klasör $commit ile aynı\n" : "SONUÇ: DUR — klasör commit ile aynı DEĞİL; P-2 yapılmaz\n";
exit($temiz ? 0 : 1);

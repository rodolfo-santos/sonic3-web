#!/usr/bin/perl
# Atribuicao heuristica de alvos de chamada a uma zona: o alvo com nome herda a sigla de zona do
# proprio nome; o alvo sem nome herda a do rotulo descritivo mais proximo acima dele no arquivo.
# Somente leitura; nao executa nada do clone.
#
# Usage: perl zone_share.pl <clone_root> <asm_file> <targets_tsv>
use strict;
use warnings;

my ($root, $file, $tsv) = @ARGV;
die "usage: zone_share.pl <clone_root> <asm_file> <targets_tsv>\n" unless defined $tsv;
my $generic_re = qr/^(?:loc|locret|sub|byte|word|dword|off)_[0-9A-Fa-f]+$/;
my $zone_re = qr/(AIZ|HCZ|MGZ|CNZ|FBZ|ICZ|LBZ|MHZ|SOZ|LRZ|SSZ|DEZ|DDZ|HPZ|ALZ|BPZ|DPZ|CGZ|EMZ|Gumball|Pachinko|Slots)/;

my (@ctx_line, @ctx_name);
open(my $fh, '<', "$root/$file") or die "missing $file\n";
my $n = 0;
while (my $l = <$fh>) {
    $n++;
    next unless $l =~ /^([A-Za-z_][A-Za-z0-9_@]*):/;
    next if $1 =~ $generic_re;
    push @ctx_line, $n;
    push @ctx_name, $1;
}
close $fh;

# Rotulo descritivo mais proximo na linha dada ou acima dela (busca binaria).
sub context_of {
    my ($line) = @_;
    return '' if !@ctx_line || $ctx_line[0] > $line;
    my ($lo, $hi) = (0, $#ctx_line);
    while ($lo < $hi) {
        my $mid = int(($lo + $hi + 1) / 2);
        if ($ctx_line[$mid] <= $line) { $lo = $mid } else { $hi = $mid - 1 }
    }
    return $ctx_name[$lo];
}

my (%zone_n, %zone_generic, $total);
open(my $t, '<', $tsv) or die "missing $tsv\n";
<$t>;
while (my $r = <$t>) {
    chomp $r;
    my ($target, $class, undef, undef, $def) = split /\t/, $r;
    my ($df, $dl) = $def =~ /^(.*):(\d+)$/;
    next unless defined $df && $df eq $file;
    $total++;
    my $ctx = $class eq 'generic' ? context_of($dl) : $target;
    my $zone = $ctx =~ $zone_re ? $1 : '(no zone tag)';
    $zone_n{$zone}++;
    $zone_generic{$zone}++ if $class eq 'generic';
}
close $t;
printf "targets_defined_in_%s=%d\n", $file, $total;
printf "%s\t%d\tgeneric=%d\n", $_, $zone_n{$_}, $zone_generic{$_} // 0
    for sort { $zone_n{$b} <=> $zone_n{$a} || $a cmp $b } keys %zone_n;

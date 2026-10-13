#!/usr/bin/perl
# Classificacao heuristica e disjunta dos rotulos de codigo de um arquivo da disassembly,
# pelo mecanismo que leva a execucao ate eles (somente leitura; nao executa nada do clone).
#   called     alvo direto de jsr/bsr (vem do TSV de count_call_targets.pl)
#   jmp_only   alvo de jmp por nome, nunca chamado
#   table      citado num operando de dc (tabela de despacho ou lista de ponteiros)
#   immediate  usado como imediato (#rotulo) ou como origem de lea (ponteiro de codigo)
#   internal   nenhum dos anteriores (alvo de desvio dentro de uma rotina)
# "Rotulo de codigo": o primeiro comando depois do rotulo e uma instrucao, nao uma diretiva de dados.
#
# Usage: perl classify_entry_points.pl <clone_root> <asm_file> <targets_tsv> [refs:<asm>] [probe:<label>]
#   refs:<asm>   arquivo extra cujos operandos de dc tambem contam como tabela (ex.: listas de objetos)
#   probe:<label> imprime a categoria de um rotulo, para conferencia por amostragem
use strict;
use warnings;

my ($root, $file, $tsv, @extra) = @ARGV;
die "usage: classify_entry_points.pl <clone_root> <asm_file> <targets_tsv> [refs:<asm>] [probe:<label>]\n"
    unless defined $tsv;
my @probe     = map { substr($_, 6) } grep { /^probe:/ } @extra;
my @ref_files = map { substr($_, 5) } grep { /^refs:/ } @extra;

my $id = qr/[A-Za-z_][A-Za-z0-9_@]*/;
my $generic_re = qr/^(?:loc|locret|sub|byte|word|dword|off)_[0-9A-Fa-f]+$/;
my %data_dir = map { $_ => 1 }
    qw(dc ds dcb even align cnop binclude include rs rsset rsreset if else endif elseif endm macro org phase dephase save restore padding listing);

my (%is_code, %table, %imm, %jmp);
my $pending;
open(my $fh, '<', "$root/$file") or die "missing $file\n";
while (my $l = <$fh>) {
    (my $s = $l) =~ s/;.*//;
    $s =~ s/\s+$//;
    next if $s eq '';
    my $rest = $s;
    if ($s =~ /^($id):(.*)$/) {
        ($pending, $rest) = ($1, $2);
        next if $rest =~ /^\s*$/;
    } elsif ($s =~ /^\s*\.[A-Za-z0-9_@]+:(.*)$/) {
        $rest = $1;
        next if $rest =~ /^\s*$/;
    }
    next unless $rest =~ /^\s+([A-Za-z_][A-Za-z0-9_]*)(?:\.[a-z])?(?:\s+(.*))?$/;
    my ($m, $ops) = (lc $1, $2 // '');
    if (defined $pending) { $is_code{$pending} = $data_dir{$m} ? 0 : 1; undef $pending; }
    if ($m eq 'dc')  { $table{$_}++ for $ops =~ /($id)/g; next; }
    if ($m eq 'jmp') { $jmp{$1}++ if $ops =~ /^\(?($id)\)?(?:\.[lw]|\(pc\))?$/i; next; }
    $imm{$1}++ while $ops =~ /#($id)/g;
    $imm{$1}++ if $m eq 'lea' && $ops =~ /^\(?($id)\)?(?:\.[lw]|\(pc\))?\s*,/i;
}
close $fh;

for my $rf (@ref_files) {
    open(my $x, '<', "$root/$rf") or die "missing $rf\n";
    while (my $l = <$x>) {
        $l =~ s/;.*//;
        $table{$_}++ for ($l =~ /^\s*(?:$id:)?\s+dc(?:\.[a-z])?\s+(.*)$/i ? $1 : '') =~ /($id)/g;
    }
    close $x;
}

my %called;
open(my $t, '<', $tsv) or die "missing $tsv\n";
<$t>;
while (my $r = <$t>) { my ($target) = split /\t/, $r; $called{$target} = 1; }
close $t;

my (%cat, %n, %g, %o);
for my $lab (grep { $is_code{$_} } keys %is_code) {
    my $c = $called{$lab} ? 'called' : $jmp{$lab} ? 'jmp_only' : $table{$lab} ? 'table' : $imm{$lab} ? 'immediate' : 'internal';
    $cat{$lab} = $c;
    $n{$c}++;
    $g{$c}++ if $lab =~ $generic_re;
    $o{$c}++ if $lab =~ /^Obj_/;
}
printf "file=%s code_labels=%d\n", $file, scalar keys %cat;
for my $c (qw(called jmp_only table immediate internal)) {
    printf "  %-9s total=%d named=%d generic=%d Obj_=%d\n",
        $c, $n{$c} // 0, ($n{$c} // 0) - ($g{$c} // 0), $g{$c} // 0, $o{$c} // 0;
}
printf "  probe %s => %s\n", $_, $cat{$_} // 'not a code label' for @probe;

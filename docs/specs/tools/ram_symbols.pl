#!/usr/bin/perl
# Calcula o endereco absoluto (24 bits) e o tamanho declarado de cada simbolo definido dentro dos
# blocos "phase" de um arquivo de constantes da disassembly (declaracoes sequenciais com a diretiva
# de reserva "ds" em byte, palavra ou palavra longa, atribuicoes com "=" ou ":=" e rotulos com
# dois-pontos). Somente leitura.
#
# Usage: perl ram_symbols.pl <clone_root> <constants_asm>[,<constants_asm>...] <out_tsv>
#   Varios arquivos separados por virgula sao lidos em ordem, com tabela de simbolos comum (ex.: o
#   s3.asm inclui sonic3k.constants.asm e depois s3.constants.asm, que redefine alguns enderecos).
#   "arquivo@$base" le o arquivo inteiro como se comecasse em $base (ex.: lista de reservas incluida
#   depois de um org, como "Lockon S3/LockOn Pointers.asm@$200000").
# Saida: TSV com simbolo, endereco ($ e 6 digitos), tamanho em bytes ("-" quando nao e ds),
# linha da definicao e base do bloco; na saida padrao, um resumo por bloco.
# O TSV contem rotulos da disassembly: fica fora do repositorio (.scratch/specs-work/).
use strict;
use warnings;

my ($root, $file_list, $out) = @ARGV;
die "usage: ram_symbols.pl <clone_root> <constants_asm>[,<constants_asm>...] <out_tsv>\n" unless defined $out;
my @files = split /,/, $file_list;

my %sym;      # simbolo -> valor (inteiro)
my %macros;   # nome da macro em minusculas -> [nome, [parametros], [tamanhos]]
my @rows;     # [simbolo, valor, tamanho, arquivo:linha, base]
my ($loc, $in_phase, $phase_base) = (undef, 0, undef);
my @unresolved;

# Avaliador de expressoes do montador: numeros ($hex, %bin, decimal), simbolos, "*" (posicao
# atual), + - * / & | << >>, parenteses, menos unario e a funcao ramaddr().
sub evaluate {
    my ($expr) = @_;
    my @tok = $expr =~ /\G\s*(\$[0-9A-Fa-f]+|%[01]+|\d+|[A-Za-z_.][A-Za-z0-9_.@]*|<<|>>|[-+*\/&|()~])/gc;
    my $pos = 0;
    my ($parse_or, $parse_and, $parse_shift, $parse_add, $parse_mul, $parse_unary);
    my $peek = sub { $tok[$pos] // '' };
    my $next = sub { $tok[$pos++] };
    $parse_unary = sub {
        my $t = $next->();
        die "unexpected end\n" unless defined $t;
        return -$parse_unary->() if $t eq '-';
        return ~$parse_unary->() if $t eq '~';
        if ($t eq '(') { my $v = $parse_or->(); die "missing )\n" unless ($next->() // '') eq ')'; return $v; }
        if ($t eq '*') { die "no location\n" unless defined $loc; return $loc; }
        return hex(substr($t, 1)) if $t =~ /^\$/;
        return oct('0b' . substr($t, 1)) if $t =~ /^%/;
        return $t + 0 if $t =~ /^\d+$/;
        if ($t eq 'ramaddr' && $peek->() eq '(') { $next->(); my $v = $parse_or->(); $next->(); return $v; }
        die "unknown symbol $t\n" unless exists $sym{$t};
        return $sym{$t};
    };
    $parse_mul = sub {
        my $v = $parse_unary->();
        while ($peek->() =~ /^[*\/]$/) { my $o = $next->(); my $r = $parse_unary->(); $v = $o eq '*' ? $v * $r : int($v / $r); }
        return $v;
    };
    $parse_add = sub {
        my $v = $parse_mul->();
        while ($peek->() =~ /^[-+]$/) { my $o = $next->(); my $r = $parse_mul->(); $v = $o eq '+' ? $v + $r : $v - $r; }
        return $v;
    };
    $parse_shift = sub {
        my $v = $parse_add->();
        while ($peek->() =~ /^(<<|>>)$/) { my $o = $next->(); my $r = $parse_add->(); $v = $o eq '<<' ? $v << $r : $v >> $r; }
        return $v;
    };
    $parse_and = sub {
        my $v = $parse_shift->();
        while ($peek->() eq '&') { $next->(); $v &= $parse_shift->(); }
        return $v;
    };
    $parse_or = sub {
        my $v = $parse_and->();
        while ($peek->() eq '|') { $next->(); $v |= $parse_and->(); }
        return $v;
    };
    my $v = $parse_or->();
    die "trailing tokens in '$expr'\n" if $pos < @tok;
    return $v;
}

sub addr24 { return sprintf('$%06X', $_[0] & 0xFFFFFF); }

my %summary;
for my $spec (@files) {
my ($file, $base) = $spec =~ /^(.*?)(?:@(.+))?$/;
open(my $fh, '<', "$root/$file") or die "missing $file\n";
($loc, $in_phase, $phase_base) = (undef, 0, undef);
if (defined $base) { $loc = evaluate($base); ($in_phase, $phase_base) = (1, $loc); }
my $n = 0;
my $macro;    # macro sendo definida: [nome, [parametros], [expressoes de tamanho em bytes]]
while (my $raw = <$fh>) {
    $n++;
    (my $l = $raw) =~ s/;.*//;
    $l =~ s/\s+$//;
    next if $l eq '';

    # Definicao de macro: guarda so as reservas do corpo (ds), em bytes, em funcao dos parametros.
    if ($l =~ /^([A-Za-z_][A-Za-z0-9_]*):?\s+macro\b\s*(.*)$/i) {
        $macro = [$1, [map { s/^\s+|\s+$//gr } split /,/, $2], []];
        next;
    }
    if (defined $macro) {
        if ($l =~ /^\s*endm\b/i) { $macros{lc $macro->[0]} = $macro; undef $macro; next; }
        if ($l =~ /^\s+ds\.([bwl])\s+(.+)$/i) {
            push @{$macro->[2]}, '(' . $2 . ')*' . { b => 1, w => 2, l => 4 }->{lc $1};
        }
        next;
    }
    next if $l =~ /^\s*(?:if|endif|else|fatal|error|message)\b/i;

    # Chamada de macro que so reserva espaco: [NOME:] MACRO arg, arg...
    if ($in_phase && $l =~ /^(?:([A-Za-z_][A-Za-z0-9_@]*):?)?\s+([A-Za-z_][A-Za-z0-9_]*)\s*(.*)$/
        && exists $macros{lc $2} && @{$macros{lc $2}[2]}) {
        my ($name, $m, @args) = ($1, $macros{lc $2}, map { s/^\s+|\s+$//gr } split /,/, $3);
        my %arg;
        @arg{@{$m->[1]}} = @args;
        my $bytes = 0;
        for my $e (@{$m->[2]}) {
            (my $x = $e) =~ s/\b([A-Za-z_][A-Za-z0-9_]*)\b/exists $arg{$1} ? $arg{$1} : $1/ge;
            my $v = eval { evaluate($x) };
            if (!defined $v) { push @unresolved, "$file:$n: macro $e"; $bytes = undef; last; }
            $bytes += $v;
        }
        next unless defined $bytes;
        if (defined $name) {
            $sym{$name} = $loc;
            push @rows, [$name, $loc, $bytes, "$file:$n", $phase_base];
            $summary{addr24($phase_base)}++;
        }
        $loc += $bytes;
        next;
    }

    if ($l =~ /^\s+phase\s+(.+)$/i) {
        my $v = eval { evaluate($1) };
        if (defined $v) { ($loc, $in_phase, $phase_base) = ($v, 1, $v); }
        else { ($loc, $in_phase, $phase_base) = (undef, 0, undef); push @unresolved, "$file:$n: phase $1"; }
        next;
    }
    if ($l =~ /^\s+dephase\b/i) { ($loc, $in_phase, $phase_base) = (undef, 0, undef) unless defined $base; next; }

    # Atribuicao (dentro ou fora de phase): NOME = expr, NOME := expr, NOME equ expr.
    if ($l =~ /^([A-Za-z_.][A-Za-z0-9_.@]*)\s*(?::?=|\bequ\b)\s*(.+)$/i) {
        my ($name, $expr) = ($1, $2);
        next if $name =~ /^\./;
        my $v = eval { evaluate($expr) };
        if (!defined $v) { push @unresolved, "$file:$n: $name"; next; }
        $sym{$name} = $v;
        if ($in_phase) { push @rows, [$name, $v, '-', "$file:$n", $phase_base]; $summary{addr24($phase_base)}++; }
        next;
    }
    next unless $in_phase;

    # Rotulo com dois-pontos.
    if ($l =~ /^([A-Za-z_][A-Za-z0-9_@]*):\s*$/) {
        $sym{$1} = $loc;
        push @rows, [$1, $loc, '-', "$file:$n", $phase_base];
        $summary{addr24($phase_base)}++;
        next;
    }
    # Reserva com ou sem nome: [NOME] e a diretiva "ds" com sufixo de tamanho e a quantidade.
    if ($l =~ /^([A-Za-z_][A-Za-z0-9_@]*)?:?\s+ds\.([bwl])\s+(.+)$/i) {
        my ($name, $unit, $expr) = ($1, lc $2, $3);
        my $count = eval { evaluate($expr) };
        if (!defined $count) { push @unresolved, "$file:$n: ds $expr"; next; }
        my $width = { b => 1, w => 2, l => 4 }->{$unit};
        if (defined $name) {
            $sym{$name} = $loc;
            push @rows, [$name, $loc, $count * $width, "$file:$n", $phase_base];
            $summary{addr24($phase_base)}++;
        }
        $loc += $count * $width;
        next;
    }
    if ($l =~ /^\s+even\b/i) { $loc += 1 if $loc % 2; next; }
}
close $fh;
}

open(my $o, '>', $out) or die "cannot write $out\n";
print $o join("\t", qw(symbol address size_bytes line phase_base)), "\n";
print $o join("\t", $_->[0], addr24($_->[1]), $_->[2], $_->[3], addr24($_->[4])), "\n" for @rows;
close $o;

printf "files=%s symbols_in_phases=%d unresolved=%d\n", $file_list, scalar @rows, scalar @unresolved;
printf "  phase_base=%s symbols=%d\n", $_, $summary{$_} for sort keys %summary;
printf "  unresolved: %s\n", join(' | ', @unresolved) if @unresolved;
printf "  end_of_last_block=%s\n", addr24($loc) if defined $loc;

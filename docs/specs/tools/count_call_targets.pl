#!/usr/bin/perl
# Inventario de alvos de chamada de sub-rotina numa disassembly 68000 (somente leitura).
# Le arquivos de texto do clone local; nao monta, nao executa nada do clone e nao grava nele.
#
# Usage: perl count_call_targets.pl <clone_root> <root_asm> <mode> <sonic3_complete> <out_tsv>
#   mode "eval": avalia as flags de build conhecidas (FixBugs=0, Sonic3_Complete=<n>,
#                strip_padding=Sonic3_Complete); condicao desconhecida conta os dois ramos.
#   mode "text": conta todos os ramos de todos os blocos condicionais (limite superior).
# Imprime os agregados na saida padrao; grava uma linha por alvo direto em <out_tsv>.
# O TSV contem rotulos da disassembly: fica fora do repositorio (ex.: .scratch/), nunca em docs/.
use strict;
use warnings;

my ($root, $main, $mode, $s3c, $out) = @ARGV;
die "usage: count_call_targets.pl <clone_root> <root_asm> <eval|text> <0|1> <out_tsv>\n"
    unless defined $out && ($mode eq 'eval' || $mode eq 'text');

my %flags = (FixBugs => 0, Sonic3_Complete => $s3c + 0);
$flags{strip_padding} = $flags{Sonic3_Complete};

my $generic_re = qr/^(?:loc|locret|sub|byte|word|dword|off)_[0-9A-Fa-f]+$/;
my $hexsuf_re  = qr/_[0-9A-Fa-f]{4,6}$/;
my $reg_re     = qr/^(?:[ad][0-7]|sp|pc|usp|sr|ccr)$/i;
my $id         = qr/[A-Za-z_][A-Za-z0-9_@]*/;

my (%def, %calls, %first_site, %jmp_targets, %ind_shapes, %unknown_conds, %seen_file);
my ($files_read, $lines_read, $direct_sites, $indirect_sites, $unknown_cond_sites) = (0, 0, 0, 0, 0);

# 1, 0 ou undef (desconhecida) para a expressao de um "if".
sub eval_cond {
    my ($e) = @_;
    $e =~ s/\s+//g;
    return 0 if $e eq '0';
    return 1 if $e eq '1';
    return undef unless $e =~ /^(~~)?([A-Za-z_]\w*)(?:=(\d+))?$/;
    my ($neg, $name, $cmp) = ($1, $2, $3);
    return undef unless exists $flags{$name};
    my $v = $flags{$name};
    my $r = defined $cmp ? ($v == $cmp ? 1 : 0) : ($v ? 1 : 0);
    return $neg ? 1 - $r : $r;
}

# Remove o comentario (";" fora de aspas).
sub strip_comment {
    my ($l) = @_;
    my ($out, $q) = ('', '');
    for my $ch (split //, $l) {
        if ($q) { $q = '' if $ch eq $q; $out .= $ch; next; }
        if ($ch eq '"' || $ch eq "'") { $q = $ch; $out .= $ch; next; }
        last if $ch eq ';';
        $out .= $ch;
    }
    return $out;
}

sub scan {
    my ($rel) = @_;
    return if $seen_file{$rel}++;
    open(my $fh, '<', "$root/$rel") or do { warn "missing include: $rel\n"; return; };
    $files_read++;
    my @stack;    # [pai_ativo, condicoes_conhecidas, algum_ramo_tomado, ativo_agora]
    my ($in_macro, $scope, $n) = (0, '', 0);
    while (my $raw = <$fh>) {
        $n++;
        $lines_read++;
        my $l = strip_comment($raw);
        $l =~ s/\s+$//;
        next if $l eq '';

        my ($active, $unknown) = (1, 0);
        for my $s (@stack) { $active &&= $s->[3]; $unknown ||= !$s->[1]; }

        # Corpo de macro e modelo, nao codigo no lugar: pula.
        if ($l =~ /^$id:?\s+macro\b/i) { $in_macro = 1; next; }
        if ($in_macro) { $in_macro = 0 if $l =~ /^\s*endm\b/i; next; }

        # Montagem condicional.
        if ($l =~ /^\s+if\s+(.+)$/i) {
            my $v = $mode eq 'eval' ? eval_cond($1) : undef;
            $unknown_conds{$1}++ if $mode eq 'eval' && !defined $v && $active;
            my $known = defined $v ? 1 : 0;
            push @stack, [$active, $known, $known && $v ? 1 : 0, $active && ($known ? $v : 1)];
            next;
        }
        if ($l =~ /^\s+elseif\s+(.+)$/i && @stack) {
            my $s = $stack[-1];
            my $v = $mode eq 'eval' ? eval_cond($1) : undef;
            my $take;
            if ($s->[1] && defined $v) { $take = !$s->[2] && $v ? 1 : 0; $s->[2] ||= $take; }
            else { $s->[1] = 0; $take = 1; }
            $s->[3] = $s->[0] && $take;
            next;
        }
        if ($l =~ /^\s+else\s*$/i && @stack) {
            my $s = $stack[-1];
            $s->[3] = $s->[0] && ($s->[1] ? ($s->[2] ? 0 : 1) : 1);
            next;
        }
        if ($l =~ /^\s+endif\s*$/i && @stack) { pop @stack; next; }
        next unless $active;

        # Inclusao de outro arquivo de texto (binarios sao ignorados).
        if ($l =~ /^(?:$id:?)?\s+include\s+"([^"]+)"/i) {
            (my $inc = $1) =~ s#\\#/#g;
            scan($inc) if $inc =~ /\.asm$/i;
            next;
        }

        # Definicao de rotulo global (coluna 0) ou local (".nome", escopo do ultimo global).
        my $rest = $l;
        if ($l =~ /^($id):(.*)$/) {
            $scope = $1;
            $def{$1} //= "$rel:$n";
            $rest = " $2";
        } elsif ($l =~ /^\s*(\.[A-Za-z0-9_@]+):(.*)$/) {
            $def{"$scope$1"} //= "$rel:$n";
            $rest = " $2";
        }

        # Chamada (jsr, bsr) ou salto absoluto (jmp) com operando por nome.
        next unless $rest =~ /^\s+(jsr|bsr(?:\.[sbwl])?|jmp)\s+(\S+)/i;
        my ($op, $arg) = (lc $1, $2);
        my $target;
        if    ($arg =~ /^\(($id)\)\.[lw]$/)                 { $target = $1; }
        elsif ($arg =~ /^($id)\(pc\)$/i)                     { $target = $1; }
        elsif ($arg =~ /^(\.[A-Za-z0-9_@]+)(?:\(pc\))?$/i)   { $target = "$scope$1"; }
        elsif ($arg =~ /^($id)$/ && $arg !~ $reg_re)         { $target = $1; }
        if ($op eq 'jmp') { $jmp_targets{$target}++ if defined $target; next; }
        $unknown_cond_sites++ if $unknown;
        if (defined $target) {
            $direct_sites++;
            $calls{$target}++;
            $first_site{$target} //= "$rel:$n";
        } else {
            $indirect_sites++;
            (my $shape = $arg) =~ s/$id/ID/g;
            $ind_shapes{$shape}++;
        }
    }
    close $fh;
}

sub class_of {
    my ($t) = @_;
    return 'local'     if $t =~ /\./;
    return 'generic'   if $t =~ $generic_re;
    return 'hexsuffix' if $t =~ $hexsuf_re;
    return 'named';
}

scan($main);

my (%by_class, %calls_by_class);
my $undefined = 0;
open(my $o, '>', $out) or die "cannot write $out\n";
print $o join("\t", qw(target class calls first_call_site definition)), "\n";
for my $t (sort { $calls{$b} <=> $calls{$a} || $a cmp $b } keys %calls) {
    my $c = class_of($t);
    $by_class{$c}++;
    $calls_by_class{$c} += $calls{$t};
    $undefined++ unless exists $def{$t};
    print $o join("\t", $t, $c, $calls{$t}, $first_site{$t}, $def{$t} // 'UNDEFINED'), "\n";
}
close $o;

my %jmp_only_class;
$jmp_only_class{class_of($_)}++ for grep { !exists $calls{$_} } keys %jmp_targets;
my @classes = qw(named hexsuffix generic local);

printf "root=%s mode=%s Sonic3_Complete=%d FixBugs=0\n", $main, $mode, $s3c;
printf "files_read=%d lines_read=%d\n", $files_read, $lines_read;
printf "defined_global_labels=%d defined_generic_sub_labels=%d defined_Obj_labels=%d\n",
    scalar(grep { !/\./ } keys %def), scalar(grep { /^sub_[0-9A-Fa-f]+$/ } keys %def), scalar(grep { /^Obj_/ } keys %def);
printf "call_sites_direct=%d call_sites_indirect=%d call_sites_in_unknown_conditionals=%d\n",
    $direct_sites, $indirect_sites, $unknown_cond_sites;
printf "distinct_direct_targets=%d undefined_targets=%d\n", scalar keys %calls, $undefined;
printf "  targets_by_class: %s\n", join(' ', map { "$_=" . ($by_class{$_} // 0) } @classes);
printf "  call_sites_by_class: %s\n", join(' ', map { "$_=" . ($calls_by_class{$_} // 0) } @classes);
printf "  targets_called_once=%d generic_sub_called=%d Obj_called=%d\n",
    scalar(grep { $calls{$_} == 1 } keys %calls), scalar(grep { /^sub_[0-9A-Fa-f]+$/ } keys %calls), scalar(grep { /^Obj_/ } keys %calls);
printf "jmp_only_targets=%d by_class: %s\n", scalar(grep { !exists $calls{$_} } keys %jmp_targets),
    join(' ', map { "$_=" . ($jmp_only_class{$_} // 0) } @classes);
printf "indirect_shapes: %s\n", join(' ', map { "$_=$ind_shapes{$_}" } sort { $ind_shapes{$b} <=> $ind_shapes{$a} || $a cmp $b } keys %ind_shapes);
printf "unknown_conditions_with_both_branches_counted=%d\n", scalar keys %unknown_conds if $mode eq 'eval';

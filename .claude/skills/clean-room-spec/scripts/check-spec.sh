#!/bin/sh
# Pré-checagem de especificação de sala limpa: procura sinais de código ou dados de disassembly
# 68000 num arquivo de texto. É heurística e não substitui tools/ip-check.
# Uso: sh check-spec.sh <file.md> [<file.md> ...]
# Saída: uma linha por achado ("arquivo:linha: motivo: trecho"); código 1 se houver achado,
# 2 em erro de uso, 0 se nada for encontrado.

if [ "$#" -eq 0 ]; then
  echo "usage: check-spec.sh <file> [<file> ...]" >&2
  exit 2
fi

found=0

# report <file> <reason> <grep flags> <pattern>
report() {
  file="$1"
  reason="$2"
  flags="$3"
  pattern="$4"
  matches=$(grep -n $flags -e "$pattern" "$file")
  if [ -n "$matches" ]; then
    found=1
    printf '%s\n' "$matches" | while IFS= read -r line; do
      printf '%s:%s: %s\n' "$file" "${line%%:*}" "$reason: ${line#*:}"
    done
  fi
}

for file in "$@"; do
  if [ ! -f "$file" ]; then
    echo "not a file: $file" >&2
    exit 2
  fi

  # Mnemônicos 68000 com sufixo de tamanho. Nome de instrução em prosa ("DIVS.W", como no manual
  # da Motorola) não é acusado; acusa a forma de listagem (minúsculas) ou mnemônico com operando.
  mnemonics='(move[aqmp]?|add[aiqx]?|sub[aiqx]?|cmp[aim]?|andi?|ori?|eori?|lea|pea|jsr|jmp|bsr|b(ra|eq|ne|cc|cs|pl|mi|ge|gt|le|lt|hi|ls|vc|vs)|db(f|ra|eq|ne|cc|cs)|tst|btst|bset|bclr|bchg|as[lr]|ls[lr]|ro[lr]|rox[lr]|swap|ext|mul[su]|div[su]|clr|neg|negx|not|tas|exg|dc|ds)'
  report "$file" "68000 mnemonic in listing form" "-E" \
    '(^|[^[:alnum:]_])'"$mnemonics"'\.[bwls]([^[:alnum:]_]|$)'
  report "$file" "68000 mnemonic with operand" "-E -i" \
    '(^|[^[:alnum:]_])'"$mnemonics"'\.[bwls][[:space:]]+(#|\$[0-9A-Fa-f]|-?\(([da][0-7]|sp|pc)|[da][0-7]([^[:alnum:]_]|$)|sp([^[:alnum:]_]|$))'

  # Operandos com registrador do 68000: "d0,", "a1)", "(a0)", "-(sp)", "(a0)+".
  report "$file" "68000 register operand" "-E" \
    '(^|[^[:alnum:]_])[da][0-7][[:space:]]*[,)]|\((a[0-7]|sp|pc)\)|-\((sp|a[0-7])\)'

  # Imediato no estilo do montador: #$600, #$FF.
  report "$file" "assembler immediate" "-E" '#\$[0-9A-Fa-f]+'

  # Rótulo genérico gerado por ferramenta (loc_1A2B, sub_12345, byte_ABCD).
  report "$file" "generic disassembly label" "-E" \
    '(^|[^[:alnum:]_])(loc|locret|sub|byte|word|dword|off)_[0-9A-Fa-f]{4,}([^[:alnum:]_]|$)'

  # Sequência longa de números (8 ou mais), típica de tabela de dados copiada.
  report "$file" "long numeric sequence" "-E" \
    '((\$[0-9A-Fa-f]+|0x[0-9A-Fa-f]+|-?[0-9]+)[[:space:]]*,[[:space:]]*){7,}(\$[0-9A-Fa-f]+|0x[0-9A-Fa-f]+|-?[0-9]+)'

  # Bloco de código marcado como assembly.
  report "$file" "assembly code fence" "-E -i" '^[[:space:]]*```[[:space:]]*(asm|assembly|m68k|68k|68000|s)[[:space:]]*$'
done

# "found" é alterado dentro de report, que roda no mesmo shell (o laço com pipe só imprime).
exit "$found"

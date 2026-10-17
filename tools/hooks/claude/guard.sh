#!/bin/sh
# Hook PreToolUse do Claude Code (V2; ADR-0021, decisão 1c; ADR-0010; ADR-0020, regra 4).
# Perfis:
#   implementer  quem implementa (Engenheiro de Plataforma Web, Desenvolvedor de Engine): não edita
#                o oráculo (tests/, tools/, docs/qa/, CI) nem a configuração das checagens; não lê
#                o clone da disassembly nem a ROM; não desliga o hook do git nem os hooks do Claude.
#   rom-only     todos os outros papéis: não leem a ROM, que não pode ir para o transcript.
# Lê o JSON do Claude Code na entrada padrão. Sai com 2 para bloquear (a mensagem em stderr vai
# para o agente) e com 0 para deixar passar. Usa só sh, grep e o plutil do macOS (sem Node no Mac).
# É uma barreira de texto: um comando montado para escapar dela passa; a revisão da Gerente de
# Engenharia, o hook do git e o CI continuam valendo.
set -u

REPO=/Users/rodolfo/sonic3-web
profile=${1:-}
case "$profile" in
  implementer | rom-only) ;;
  *)
    echo "guard: unknown profile '$profile'; blocked" >&2
    exit 2
    ;;
esac

input=$(cat)
field() { printf '%s' "$input" | plutil -extract "$1" raw -o - - 2>/dev/null; }
block() {
  echo "guard ($profile): $1" >&2
  exit 2
}

tool=$(field tool_name) || block "unreadable hook input"
cwd=$(field cwd) || cwd=$REPO
command=$(field tool_input.command) || command=""

# Tudo o que a chamada menciona: caminhos, padrões e o comando.
mentioned=$command
for key in tool_input.file_path tool_input.notebook_path tool_input.path tool_input.pattern tool_input.glob; do
  if value=$(field "$key"); then
    mentioned="$mentioned
$value"
  fi
done

# --- ROM do usuário (os dois perfis) -------------------------------------------------------
# Só hash e metadados, sem pipe nem redirecionamento; o resto da ROM só dentro de container.
ROM_PATTERN='sonic3-rom'
if printf '%s' "$mentioned" | grep -q "$ROM_PATTERN"; then
  if [ "$tool" = Bash ] &&
    printf '%s' "$command" | grep -Eq '^[[:space:]]*(shasum|sha1sum|sha256sum|ls|stat)[[:space:]]' &&
    ! printf '%s' "$command" | grep -Eq '[|;&<>`]|\$\('; then
    exit 0
  fi
  block "the user's ROM never goes into a transcript; read it only inside a container, mounted read-only (ADR-0020, rule 4)"
fi

[ "$profile" = implementer ] || exit 0

# --- sala limpa ------------------------------------------------------------------------------
if printf '%s' "$mentioned" | grep -Eq '\.scratch/clones|skdisasm'; then
  block "implementers do not read the disassembly clone; work from docs/specs/ (ADR-0010)"
fi

# --- hooks não se desligam -------------------------------------------------------------------
if [ "$tool" = Bash ] && printf '%s' "$command" | grep -Eq -- '--no-verify|hooksPath|HUSKY=0'; then
  block "skipping or redirecting the git hook is not allowed (ADR-0021, decision 1c)"
fi

# --- oráculo e configuração das checagens ----------------------------------------------------
# Caminho relativo à raiz do repositório.
PROTECTED_REL='^(tests|tools|docs/qa|\.github)/|^(tsconfig[^/]*\.json|eslint\.config\.js|\.dependency-cruiser\.mjs|playwright\.config\.ts|compose\.yaml|package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.gitignore)$|^\.maestri/roles/'
# Em qualquer lugar: configuração do próprio Claude Code (onde os hooks moram).
PROTECTED_ANY='/\.claude/settings[^/]*\.json$|^\.claude/settings[^/]*\.json$'

is_protected() { # caminho absoluto ou relativo ao cwd
  case "$1" in
    /*) path=$1 ;;
    *) path="$cwd/$1" ;;
  esac
  printf '%s' "$path" | grep -Eq "$PROTECTED_ANY" && return 0
  case "$path" in
    "$REPO"/*) printf '%s' "${path#"$REPO"/}" | grep -Eq "$PROTECTED_REL" ;;
    *) return 1 ;;
  esac
}

case "$tool" in
  Edit | Write | MultiEdit | NotebookEdit)
    target=$(field tool_input.file_path) || target=$(field tool_input.notebook_path) || target=""
    if [ -n "$target" ] && is_protected "$target"; then
      block "this file belongs to the verification engineer (tests, harness, check configuration or hooks); ask for the change, do not edit it (ADR-0021, decision 2)"
    fi
    ;;
  Bash)
    # Comando que escreve e menciona um caminho protegido. Descarta redirecionamentos para /dev/null.
    cleaned=$(printf '%s' "$command" | sed -E 's#[0-9]*>>?[[:space:]]*/dev/null##g; s#[0-9]*>&[0-9]##g')
    if printf '%s' "$cleaned" | grep -Eq '>|(^|[[:space:];|&(`])(tee|rm|mv|cp|touch|truncate|ln|chmod|patch|dd|install|rsync)([[:space:];|&)]|$)|sed[[:space:]]+(-[a-zA-Z]*[[:space:]]+)*-i|perl[[:space:]]+-[a-zA-Z]*i|git[[:space:]]+(apply|checkout|restore|reset|stash|rm|mv)' &&
      printf '%s' "$cleaned" | grep -Eq '(^|[[:space:]"'"'"'/=])(tests|tools|docs/qa|\.github)/|tsconfig[^[:space:]]*\.json|eslint\.config\.js|\.dependency-cruiser\.mjs|playwright\.config\.ts|compose\.yaml|package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.gitignore|\.maestri/roles/|\.claude/settings'; then
      block "this command writes to a file owned by the verification engineer (tests, harness, check configuration or hooks); ask for the change (ADR-0021, decision 2)"
    fi
    ;;
esac

exit 0

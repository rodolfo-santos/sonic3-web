#!/usr/bin/env python3
"""Move a Maestri agent to the next AI CLI when its current one hits a usage limit.

Order: Claude Code -> Codex -> Gemini, then back to the first one whose usage
meter has room again. The swap uses `maestri recruit --replace`, so the terminal
keeps its name, role, ropes and notes; only the process restarts. The new agent
gets a short brief and picks up from the handoff file the old one kept.

Maestri resolves agent names relative to the caller, so run one instance from
each terminal that is connected to the agents it watches (for example the
maestro watches the two managers and the Gerente de Engenharia watches her
recruits).

Usage:
  python3 -I tools/team/agent-failover.py --agents "Gerente de Engenharia" "Gerente de Projeto" --detach
  python3 -I tools/team/agent-failover.py --agents "Gerente de Projeto" --once --dry-run
"""
import argparse
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
STATE_DIR = REPO / ".maestri" / "failover"
HANDOFF_DIR = REPO / ".maestri" / "handoff"
USAGE_STATUS = Path.home() / ".maestri" / "usage" / "providers" / ".status.json"

# Comando de cada CLI; pode ser sobrescrito por --config (ver tools/team/agent-failover.example.json).
DEFAULT_PROVIDERS = [
    {"id": "claude", "label": "Claude Code", "recruit": ["--preset", "Claude Code"], "meter": "claude"},
    {"id": "codex", "label": "Codex", "recruit": ["--preset", "Codex"], "meter": "codex"},
    {"id": "gemini", "label": "Gemini CLI", "recruit": ["--command", "gemini"], "meter": None},
]

# Mensagens de limite do Claude Code, do Codex e do Gemini CLI.
LIMIT_PATTERN = re.compile(
    r"hit your (session |weekly |usage |opus |fable )?limit"
    r"|usage limit reached"
    r"|/rate-limit-options"
    r"|quota exceeded"
    r"|resource_exhausted"
    r"|exhausted your .{0,30}quota",
    re.IGNORECASE,
)

TAIL_LINES = 15
COOLDOWN_SECONDS = 600
BOOT_SECONDS = 30

BRIEF = (
    "You are taking over as '{name}'. The previous AI CLI ({previous}) hit its usage limit, "
    "so this terminal now runs {current} and your chat history is gone. Your role prompt is "
    "AGENTS.md in your current directory: read it first. Then run `maestri list`, read the "
    "handoff file {handoff} if it exists, {repo}/docs/STATUS.md, {repo}/docs/BACKLOG.md, "
    "`git -C {repo} status --short` and `git -C {repo} log --oneline -10`. Project skills live "
    "in {repo}/.claude/skills/<skill>/SKILL.md; open the ones your role names before acting. "
    "Resume the task that was in progress. If it is unclear, ask the teammate who assigned it "
    "with `maestri ask`. Keep the project conventions (docs in Brazilian Portuguese, code in "
    "English, only the Gerente de Engenharia commits). After each step, rewrite the handoff "
    "file with: current task, what is done, next step, open questions."
)


def log(message):
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    line = f"{datetime.now().isoformat(timespec='seconds')} {message}"
    print(line, flush=True)
    with open(STATE_DIR / "failover.log", "a") as handle:
        handle.write(line + "\n")


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def maestri(*args, timeout=60):
    binary = os.environ.get("MAESTRI_CLI") or "maestri"
    result = subprocess.run([binary, *args], capture_output=True, text=True, timeout=timeout)
    return result.returncode, result.stdout + result.stderr


def load_providers(config_path):
    if not config_path:
        return DEFAULT_PROVIDERS
    with open(config_path) as handle:
        return json.load(handle)["providers"]


def provider_has_room(provider):
    """Lê o medidor de uso que o Maestri mantém; sem medidor, assume que há saldo."""
    if not provider.get("meter") or not USAGE_STATUS.exists():
        return True
    try:
        status = json.loads(USAGE_STATUS.read_text())
    except (OSError, json.JSONDecodeError):
        return True
    for entry in status.get("providers", []):
        if entry.get("id") != provider["meter"]:
            continue
        for meter in entry.get("meters", []):
            for window in meter.get("windows", []):
                # Medidores "special" (ex.: cota de um modelo específico) não bloqueiam o CLI todo.
                if window.get("ring") == "special":
                    continue
                if (window.get("usedPercent") or 0) >= 100:
                    return False
    return True


def next_provider(providers, current_id):
    ids = [provider["id"] for provider in providers]
    start = ids.index(current_id) if current_id in ids else -1
    for step in range(1, len(providers)):
        candidate = providers[(start + step) % len(providers)]
        if provider_has_room(candidate):
            return candidate
    return None


def hit_limit(screen):
    lines = [line for line in screen.splitlines() if line.strip()]
    return LIMIT_PATTERN.search("\n".join(lines[-TAIL_LINES:])) is not None


def load_state(state_file):
    if state_file.exists():
        return json.loads(state_file.read_text())
    return {}


def save_state(state_file, state):
    state_file.write_text(json.dumps(state, indent=2, ensure_ascii=False))


def swap(name, current, target, dry_run):
    log(f"{name}: {current['label']} hit its limit, moving to {target['label']}")
    if dry_run:
        return True
    code, output = maestri("recruit", *target["recruit"], "--replace", name, timeout=120)
    if code != 0:
        log(f"{name}: swap failed: {output.strip()[:300]}")
        return False
    time.sleep(BOOT_SECONDS)
    brief = BRIEF.format(
        name=name,
        previous=current["label"],
        current=target["label"],
        handoff=HANDOFF_DIR / f"{slug(name)}.md",
        repo=REPO,
    )
    # O ask bloqueia até o agente terminar o turno, por isso roda solto e só registra a saída.
    with open(STATE_DIR / f"brief-{slug(name)}.log", "a") as output_file:
        subprocess.Popen(
            [os.environ.get("MAESTRI_CLI") or "maestri", "ask", name, brief],
            stdout=output_file,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
    return True


def tick(agents, providers, state_file, dry_run):
    state = load_state(state_file)
    by_id = {provider["id"]: provider for provider in providers}
    for name in agents:
        entry = state.setdefault(name, {"provider": providers[0]["id"], "swapped_at": 0})
        if time.time() - entry["swapped_at"] < COOLDOWN_SECONDS:
            continue
        code, screen = maestri("check", name)
        if code != 0:
            log(f"{name}: check failed: {screen.strip()[:200]}")
            continue
        if not hit_limit(screen):
            continue
        current = by_id.get(entry["provider"], providers[0])
        target = next_provider(providers, current["id"])
        if target is None:
            log(f"{name}: every CLI is out of quota, waiting")
            continue
        if swap(name, current, target, dry_run) and not dry_run:
            entry.update(provider=target["id"], swapped_at=time.time())
    if not dry_run:
        save_state(state_file, state)


def detach():
    """Sai da sessão do terminal que lançou o vigia, para ele sobreviver à troca desse agente."""
    if os.fork():
        sys.exit(0)
    os.setsid()
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    sink = open(STATE_DIR / "failover.out", "a")
    os.dup2(sink.fileno(), sys.stdout.fileno())
    os.dup2(sink.fileno(), sys.stderr.fileno())


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--agents", nargs="+", required=True, help="agent names as `maestri list` shows them")
    parser.add_argument("--assume", nargs="*", default=[], metavar="NAME=PROVIDER",
                        help="current CLI of an agent when it is not Claude Code (claude, codex, gemini)")
    parser.add_argument("--config", help="JSON file with a `providers` list that replaces the defaults")
    parser.add_argument("--interval", type=int, default=60, help="seconds between checks")
    parser.add_argument("--once", action="store_true", help="check once and exit")
    parser.add_argument("--dry-run", action="store_true", help="report what would happen, change nothing")
    parser.add_argument("--detach", action="store_true", help="keep running after the launching terminal restarts")
    args = parser.parse_args()

    providers = load_providers(args.config)
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    HANDOFF_DIR.mkdir(parents=True, exist_ok=True)
    state_file = STATE_DIR / f"state-{slug('-'.join(args.agents))}.json"

    state = load_state(state_file)
    for item in args.assume:
        name, provider_id = item.split("=", 1)
        state[name] = {"provider": provider_id, "swapped_at": 0}
    save_state(state_file, state)

    if args.detach:
        detach()
    log(f"watching {', '.join(args.agents)} (pid {os.getpid()})")
    while True:
        try:
            tick(args.agents, providers, state_file, args.dry_run)
        except Exception as error:  # o vigia não pode morrer por uma falha pontual do CLI
            log(f"tick failed: {error!r}")
        if args.once:
            return
        time.sleep(args.interval)


if __name__ == "__main__":
    main()

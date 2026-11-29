---
allowed-tools: Bash
description: Fetch and reset repos to a clean remote state. Usage: /repo:fetch <org> <repo1> [repo2 ...] [--branch <branch>]
---

Run this bash script exactly as written. Do not explain, do not summarize — just execute it and print its output.

```bash
#!/usr/bin/env bash
set -euo pipefail
source "$HOME/.claude/scripts/repo-lib.bash"

ARGS=($ARGUMENTS)

if [[ ${#ARGS[@]} -lt 2 ]]; then
  echo "Usage: /repo:fetch <org> <repo1> [repo2 ...] [--branch <branch>]"
  exit 1
fi

ORG="${ARGS[0]}"
BRANCH="master"
REPOS=()
NEXT_IS_BRANCH=0

for arg in "${ARGS[@]:1}"; do
  if [[ "$arg" == "--branch" ]]; then
    NEXT_IS_BRANCH=1
  elif [[ "$NEXT_IS_BRANCH" == 1 ]]; then
    BRANCH="$arg"
    NEXT_IS_BRANCH=0
  else
    REPOS+=("$arg")
  fi
done

if [[ -z "$ORG" ]] || [[ ${#REPOS[@]} -eq 0 ]]; then
  echo "Usage: /repo:fetch <org> <repo1> [repo2 ...] [--branch <branch>]"
  exit 1
fi

if ! ORG_PATH=$(resolveOrgPath "$ORG"); then
  echo "ERROR: org '$ORG' not found. Add it to resolveOrgPath in ~/.claude/scripts/repo-lib.bash or check ~/go/src/"
  exit 1
fi

BASE="$HOME/go/src/$ORG_PATH"

printf '%-30s %-15s %s\n' "REPO" "BRANCH" "OUTCOME"
printf '%-30s %-15s %s\n' "----" "------" "-------"

for REPO in "${REPOS[@]}"; do
  REPO_DIR="$BASE/$REPO"
  if [[ ! -d "$REPO_DIR/.git" ]]; then
    printf '%-30s %-15s %s\n' "$REPO" "$BRANCH" "SKIPPED (not found: $REPO_DIR)"
    continue
  fi

  if ! syncRepo "$REPO_DIR" "$BRANCH"; then
    printf '%-30s %-15s %s\n' "$REPO" "$BRANCH" "ERROR: $SYNC_ERR"
    continue
  fi

  if [[ "$SYNC_DIRTY" == 1 ]]; then
    printf '%-30s %-15s %s\n' "$REPO" "$BRANCH" "OK (local changes discarded)"
  else
    printf '%-30s %-15s %s\n' "$REPO" "$BRANCH" "OK"
  fi
done
```

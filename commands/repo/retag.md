---
allowed-tools: Bash
description: Force-retag repos at HEAD of master. Usage: /repo:retag <org> <tag> <repo1> [repo2 ...]
---

Run this bash script exactly as written. Do not explain, do not summarize — just execute it and print its output.

```bash
#!/usr/bin/env bash
set -euo pipefail
source "$HOME/.claude/scripts/repo-lib.bash"

ARGS=($ARGUMENTS)

if [[ ${#ARGS[@]} -lt 3 ]]; then
  echo "Usage: /repo:retag <org> <tag> <repo1> [repo2 ...]"
  exit 1
fi

ORG="${ARGS[0]}"
TAG="${ARGS[1]}"
REPOS=("${ARGS[@]:2}")

if ! ORG_PATH=$(resolveOrgPath "$ORG"); then
  echo "ERROR: org '$ORG' not found. Add it to resolveOrgPath in ~/.claude/scripts/repo-lib.bash or check ~/go/src/"
  exit 1
fi

BASE="$HOME/go/src/$ORG_PATH"

printf '%-30s %s\n' "REPO" "OUTCOME"
printf '%-30s %s\n' "----" "-------"

for REPO in "${REPOS[@]}"; do
  REPO_DIR="$BASE/$REPO"
  if [[ ! -d "$REPO_DIR" ]]; then
    printf '%-30s %s\n' "$REPO" "SKIPPED (dir not found: $REPO_DIR)"
    continue
  fi

  if ! syncRepo "$REPO_DIR" master; then
    printf '%-30s %s\n' "$REPO" "ERROR: $SYNC_ERR"
    continue
  fi

  git tag -fa "$TAG" -m "$TAG"

  if git push origin "$TAG" -f; then
    printf '%-30s %s\n' "$REPO" "Retagged → $TAG"
  else
    printf '%-30s %s\n' "$REPO" "ERROR: push failed"
  fi
done
```

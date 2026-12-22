---
allowed-tools: Bash
description: Fetch, reset, and clean go.bytebuilders.dev backend repos to a clean remote state. Usage: /repo:fetch-backend [branch]
---

Run this bash script exactly as written. Do not explain, do not summarize — just execute it and print its output.

```bash
#!/usr/bin/env bash
set -uo pipefail
source "$HOME/.claude/scripts/repo-lib.bash" || exit 1

BASE="$HOME/go/src/go.bytebuilders.dev"
BRANCH="$ARGUMENTS"
BRANCH="${BRANCH// /}"
[[ -z "$BRANCH" ]] && BRANCH="master"

REPOS=(
  b3 akp-crd-manager catalog-manager installer lib-selfhost audit
  license-proxyserver iam cloud-be authz-model outbox-syncer resource-model
)

printf '%-20s %-10s %s\n' "REPO" "BRANCH" "OUTCOME"
printf '%-20s %-10s %s\n' "----" "------" "-------"

for REPO in "${REPOS[@]}"; do
  REPO_DIR="$BASE/$REPO"
  if [[ ! -d "$REPO_DIR/.git" ]]; then
    printf '%-20s %-10s %s\n' "$REPO" "$BRANCH" "SKIPPED (not found: $REPO_DIR)"
    continue
  fi

  if ! syncRepo "$REPO_DIR" "$BRANCH"; then
    printf '%-20s %-10s %s\n' "$REPO" "$BRANCH" "ERROR: $SYNC_ERR"
    continue
  fi

  if [[ "$SYNC_DIRTY" == 1 ]]; then
    printf '%-20s %-10s %s\n' "$REPO" "$BRANCH" "OK (local changes discarded)"
  else
    printf '%-20s %-10s %s\n' "$REPO" "$BRANCH" "OK"
  fi
done
```

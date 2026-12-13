---
allowed-tools: Bash
description: Retag the latest vX.Y.Z tag at master HEAD and fast-forward release-X.Y to it, for billing/cluster/kubedb/platform UI. Run after /repo:fetch-frontend. Usage: /repo:retag-frontend [tag]
---

Run this bash script exactly as written. Do not explain, do not summarize — just execute it and print its output.

```bash
#!/usr/bin/env bash
set -uo pipefail

ARGS=($ARGUMENTS)
TAG_ARG="${ARGS[0]:-}"
if [[ ${#ARGS[@]} -gt 1 ]]; then
  echo "Usage: /repo:retag-frontend [tag]"
  exit 1
fi

BASE="$HOME/go/src/go.bytebuilders.dev"
REPOS=(billing-ui cluster-ui kubedb-ui platform-ui)

printf '%-14s %-10s %-14s %s\n' "REPO" "TAG" "BRANCH" "OUTCOME"
printf '%-14s %-10s %-14s %s\n' "----" "---" "------" "-------"

for REPO in "${REPOS[@]}"; do
  REPO_DIR="$BASE/$REPO"
  report() { printf '%-14s %-10s %-14s %s\n' "$REPO" "${TAG:--}" "${REL:--}" "$1"; }
  TAG="" REL=""

  if ! cd "$REPO_DIR" 2>/dev/null; then
    report "SKIPPED (not found: $REPO_DIR)"
    continue
  fi

  if [[ "$(git symbolic-ref --short -q HEAD)" != "master" ]] \
    || [[ "$(git rev-parse HEAD)" != "$(git rev-parse origin/master)" ]] \
    || [[ -n "$(git status --porcelain)" ]]; then
    report "ERROR: not clean master == origin/master; run /repo:fetch-frontend first"
    continue
  fi

  if [[ -n "$TAG_ARG" ]]; then
    TAG="$TAG_ARG"
  elif ! TAG=$(git describe --tags --abbrev=0 --match 'v[0-9]*' --exclude '*-*' HEAD 2>/dev/null); then
    report "ERROR: no vX.Y.Z tag reachable from master"
    continue
  fi

  if [[ ! "$TAG" =~ ^v([0-9]+)\.([0-9]+)\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
    report "ERROR: tag $TAG is not vX.Y.Z[-pre]"
    continue
  fi
  REL="release-${BASH_REMATCH[1]}.${BASH_REMATCH[2]}"

  if git rev-parse -q --verify "origin/$REL" >/dev/null \
    && ! git merge-base --is-ancestor "origin/$REL" HEAD; then
    report "ERROR: origin/$REL has commits not in master; refusing to overwrite"
    continue
  fi

  if ! git tag -fa "$TAG" -m "$TAG" >/dev/null; then
    report "ERROR: local tag failed"
    continue
  fi

  if ! git branch -f "$REL" HEAD; then
    report "ERROR: local branch $REL failed"
    continue
  fi

  # Atomic: tag (forced) and release branch (fast-forward only) land together or not at all.
  if git push -q --atomic origin "+refs/tags/$TAG:refs/tags/$TAG" "refs/heads/$REL:refs/heads/$REL"; then
    OUTCOME="OK ($REL == master == $TAG @ $(git rev-parse --short HEAD))"
  else
    OUTCOME="ERROR: push failed"
  fi

  if ! git branch -D -q "$REL"; then
    OUTCOME="$OUTCOME; WARN: delete local $REL failed"
  fi
  report "$OUTCOME"
done
```

#!/usr/bin/env bash
# Sourced by ~/.claude/commands/repo/*.md. Must stay bash 3.2 compatible (macOS /bin/bash): no associative arrays, no GNU-only find flags.

resolveOrgPath() {
  local org="$1"
  case "$org" in
    bytebuilders) echo "go.bytebuilders.dev" ;;
    appscode) echo "go.appscode.dev" ;;
    kubedb) echo "kubedb.dev" ;;
    opscenter) echo "go.opscenter.dev" ;;
    kubeops) echo "kubeops.dev" ;;
    kmodules) echo "kmodules.xyz" ;;
    gomodules) echo "gomodules.xyz" ;;
    *)
      local restoreNocase restoreNull match
      restoreNocase=$(shopt -p nocaseglob)
      restoreNull=$(shopt -p nullglob)
      shopt -s nocaseglob nullglob
      local dirs=("$HOME"/go/src/*"$org"*/)
      eval "$restoreNocase"
      eval "$restoreNull"
      [[ ${#dirs[@]} -gt 0 ]] || return 1
      match="${dirs[0]%/}"
      echo "${match##*/}"
      ;;
  esac
}

syncRepo() {
  local dir="$1" branch="$2" localBranch
  SYNC_DIRTY=0
  SYNC_ERR=""

  if ! cd "$dir"; then
    SYNC_ERR="cd $dir failed"
    return 1
  fi

  if [[ -n "$(git status --porcelain 2>/dev/null)" ]]; then
    SYNC_DIRTY=1
  fi

  if ! git fetch --all --prune --tags -f -q; then
    SYNC_ERR="git fetch failed"
    return 1
  fi

  if ! git checkout -q -f "$branch" 2>/dev/null; then
    SYNC_ERR="checkout $branch failed"
    return 1
  fi

  if ! git reset --hard -q "origin/$branch"; then
    SYNC_ERR="reset to origin/$branch failed"
    return 1
  fi

  if ! git clean -fdq; then
    SYNC_ERR="git clean failed"
    return 1
  fi

  for localBranch in $(git for-each-ref --format='%(refname:short)' refs/heads/); do
    [[ "$localBranch" == "$branch" ]] && continue
    if ! git branch -D -q "$localBranch"; then
      SYNC_ERR="delete branch $localBranch failed"
      return 1
    fi
  done
}

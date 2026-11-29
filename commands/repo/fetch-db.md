---
allowed-tools: Bash
description: Fetch, reset, and clean all kubedb.dev database repos to a clean remote state. Usage: /repo:fetch-db [branch]
---

Run this bash script exactly as written. Do not explain, do not summarize — just execute it and print its output.

```bash
#!/usr/bin/env bash
set -uo pipefail
source "$HOME/.claude/scripts/repo-lib.bash" || exit 1

BASE="$HOME/go/src/kubedb.dev"
BRANCH="$ARGUMENTS"
BRANCH="${BRANCH// /}"
[[ -z "$BRANCH" ]] && BRANCH="master"

REPOS=(
  aerospike cassandra clickhouse db2 documentdb druid elasticsearch hanadb
  hazelcast ignite kafka mariadb memcached milvus mongodb mssqlserver mysql
  neo4j oracle percona-xtradb pgbouncer pgpool postgres proxysql qdrant
  rabbitmq redis singlestore solr weaviate zookeeper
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

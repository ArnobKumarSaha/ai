---
allowed-tools: Bash
description: Find which DB repo commit a KubeDB release ships. Usage: /find-db-tag <db> <release> (e.g. /find-db-tag postgres v2026.1.19)
---

Run this shell script exactly as written with the arguments `$ARGUMENTS`. Do not explain, do not summarize — just execute it and print its output.

```bash
#!/usr/bin/env bash
set -euo pipefail

read -r db release _ <<<"$ARGUMENTS"
if [ -z "${db:-}" ] || [ -z "${release:-}" ]; then
  echo "usage: /find-db-tag <db> <release>   e.g. /find-db-tag postgres v2026.1.19" >&2
  exit 1
fi

base="$HOME/go/src/kubedb.dev"
installer="$base/installer"
provisioner="$base/provisioner"
branch="release-$release"

git -C "$installer" fetch -q origin "+refs/heads/$branch:refs/remotes/origin/$branch"
chart=$(git -C "$installer" show "origin/$branch:charts/kubedb-provisioner/Chart.yaml")
provTag=$(awk '/^appVersion:/ {print $2}' <<<"$chart" | tr -d "\"'")
if [ -z "$provTag" ]; then
  echo "appVersion not found in installer $branch charts/kubedb-provisioner/Chart.yaml" >&2
  exit 1
fi

git -C "$provisioner" fetch -q origin "+refs/tags/$provTag:refs/tags/$provTag"
modLine=$(git -C "$provisioner" show "$provTag:go.mod" | grep -E "^\s*kubedb\.dev/$db\s" || true)
if [ -z "$modLine" ]; then
  echo "kubedb.dev/$db not found in provisioner $provTag go.mod" >&2
  exit 1
fi

modVersion=$(awk '{print $2}' <<<"$modLine")
if [[ "$modVersion" =~ [.-][0-9]{14}-([0-9a-f]{12})$ ]]; then
  ref="commit ${BASH_REMATCH[1]}"
else
  ref="tag $modVersion"
fi

echo "release      : $release"
echo "provisioner  : $provTag (installer $branch kubedb-provisioner appVersion)"
echo "go.mod       : $(xargs <<<"$modLine")"
printf "%-13s: %s\n" "$db" "$ref"
```

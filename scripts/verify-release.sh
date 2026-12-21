#!/usr/bin/env bash
set -euo pipefail
: "${SITE_URL:?缺少发布地址}" "${EXPECTED_SHA:?缺少版本号}" "${EXPECTED_INDEX:?缺少首页摘要}"
for i in {1..24}; do
  query="rev=$EXPECTED_SHA&try=$i"
  revision=$(curl -fsSL --max-time 10 "${SITE_URL%/}/revision.txt?$query" || true)
  if [[ "$revision" == "$EXPECTED_SHA" ]]; then
    digest=$(curl -fsSL --compressed --max-time 10 "${SITE_URL%/}/?$query" | sha256sum | cut -d ' ' -f1) || digest=''
    if [[ "$digest" == "$EXPECTED_INDEX" ]]; then
      echo "已验证线上版本 $revision 和首页摘要 $digest"
      exit 0
    fi
  fi
  sleep 5
done
echo "线上版本或首页摘要未匹配 $EXPECTED_SHA" >&2
exit 1

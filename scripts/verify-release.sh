#!/usr/bin/env bash
set -eu
: "${SITE_URL:?缺少发布地址}" "${EXPECTED_SHA:?缺少版本号}"
for i in {1..24}; do
  revision=$(curl -fsSL --max-time 10 "${SITE_URL%/}/revision.txt?rev=$EXPECTED_SHA&try=$i" || true)
  if [[ "$revision" == "$EXPECTED_SHA" ]]; then
    echo "已验证线上版本 $revision"
    exit 0
  fi
  sleep 5
done
echo "线上版本未匹配 $EXPECTED_SHA" >&2
exit 1

#!/usr/bin/env sh
set -eu
KB="${KIBANA_URL:-http://kibana:5601}"

echo "[kibana-setup] Waiting for Kibana at ${KB} ..."
for i in $(seq 1 90); do
  if curl -fsS "${KB}/api/status" >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

curl -fsS "${KB}/api/status" >/dev/null

echo "[kibana-setup] Ensuring data view sagamart-* (@timestamp) ..."
# Idempotent: skip create if a view with this title already exists (no jq in curl image).
if curl -fsS "${KB}/api/data_views" \
  -H "kbn-xsrf: saga-setup" | grep -Fq '"title":"sagamart-*"'; then
  echo "[kibana-setup] Data view already present."
else
  curl -fsS -X POST "${KB}/api/data_views/data_view" \
    -H "kbn-xsrf: saga-setup" \
    -H "Content-Type: application/json" \
    -d '{"data_view":{"title":"sagamart-*","name":"SagaMart — apps & errors","timeFieldName":"@timestamp"}}'
  echo ""
  echo "[kibana-setup] Data view created."
fi

echo "[kibana-setup] Done."

#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

CLUSTER="${1:-lab}"
NS=bloodbank
IMAGES=(blood-bank-system-server blood-bank-system-client blood-bank-system-db)

docker compose build server client db
k3d image import -c "$CLUSTER" "${IMAGES[@]/%/:latest}"

if ! kubectl get secret bloodbank-secrets -n "$NS" >/dev/null 2>&1; then
  if [[ -f k8s/base/secret.yaml ]]; then
    kubectl apply -f k8s/base/secret.yaml
  else
    echo "Missing secret: copy k8s/base/secret.example.yaml to k8s/base/secret.yaml and fill it in" >&2
    exit 1
  fi
fi

kubectl apply -k k8s/overlays/dev
# Same :latest tag, so the pods have to be restarted to pick up the newly imported images
kubectl rollout restart -n "$NS" deployment/backend deployment/frontend statefulset/postgres
kubectl rollout status -n "$NS" statefulset/postgres --timeout=180s
kubectl rollout status -n "$NS" deployment/backend deployment/frontend --timeout=180s
kubectl get pods -n "$NS"

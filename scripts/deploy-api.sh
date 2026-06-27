#!/usr/bin/env bash
# Deploy PromptOS API to Cloud Run (requires Blaze billing on aiwallet-462b5)
set -euo pipefail

PROJECT=aiwallet-462b5
REGION=us-central1
SERVICE=promptos-api

echo "→ Enabling APIs..."
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com \
  --project="$PROJECT"

if ! gcloud secrets describe promptos-encryption-key --project="$PROJECT" &>/dev/null; then
  echo "→ Creating encryption key secret..."
  openssl rand -hex 32 | gcloud secrets create promptos-encryption-key --project="$PROJECT" --data-file=-
fi

SA="${PROJECT_NUMBER:-$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')}-compute@developer.gserviceaccount.com"

gcloud secrets add-iam-policy-binding promptos-encryption-key \
  --project="$PROJECT" \
  --member="serviceAccount:$SA" \
  --role="roles/secretmanager.secretAccessor" --quiet

gcloud projects add-iam-policy-binding "$PROJECT" \
  --member="serviceAccount:$SA" --role="roles/datastore.user" --quiet
gcloud projects add-iam-policy-binding "$PROJECT" \
  --member="serviceAccount:$SA" --role="roles/firebaseauth.admin" --quiet

echo "→ Deploying to Cloud Run..."
DEPLOY_ARGS=(
  --source .
  --project "$PROJECT"
  --region "$REGION"
  --quiet
  --allow-unauthenticated
  --set-env-vars "GOOGLE_CLOUD_PROJECT=$PROJECT"
  --set-secrets "ENCRYPTION_KEY=promptos-encryption-key:latest"
  --memory 2Gi
  --cpu 2
  --timeout 300
  --port 8080
)

if gcloud secrets describe google-oauth-client-id --project="$PROJECT" &>/dev/null \
  && gcloud secrets describe google-oauth-client-secret --project="$PROJECT" &>/dev/null; then
  DEPLOY_ARGS+=(
    --set-secrets "GOOGLE_OAUTH_CLIENT_ID=google-oauth-client-id:latest,GOOGLE_OAUTH_CLIENT_SECRET=google-oauth-client-secret:latest"
  )
  echo "→ Including Google OAuth secrets"
else
  echo "→ Google OAuth secrets not found (create google-oauth-client-id / google-oauth-client-secret in Secret Manager for Workspace)"
fi

gcloud run deploy "$SERVICE" "${DEPLOY_ARGS[@]}"

echo "→ Redeploying Firebase hosting (API rewrite)..."
cd "$(dirname "$0")/.."
set -a
# shellcheck disable=SC1091
source apps/mobile/.env.production
set +a
pnpm --filter @promptos/mobile build:web
firebase deploy --only firestore:rules,auth,hosting --config firebase.production.json

echo "✓ Done: https://aiwallet-462b5.web.app"

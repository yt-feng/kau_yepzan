#!/usr/bin/env bash
# Called by search-links.yml. No Google credentials or search data are needed.
set -euo pipefail
expected="$(git rev-parse HEAD)"

release_state() {
  gh run list --workflow deploy.yml --commit "$expected" --limit 1 \
    --json status,conclusion --jq 'if length==0 then "missing" elif .[0].status=="completed" then .[0].conclusion else "pending" end'
}

if [[ "$1" = check ]]; then
  # Only resume a bot commit with the expected subject and two exact paths.
  [[ "$(git log -1 --format=%ae)" = '41898282+github-actions[bot]@users.noreply.github.com' ]] || exit 0
  [[ "$(git log -1 --format=%s)" = 'Refresh the selected practice link in the Mandarin directory' ]] || exit 0
  paths="$(git diff --name-only HEAD^ HEAD | LC_ALL=C sort)"
  for lang in en ar; do
    directory="$lang/mandarin/index.html"
    if [[ "$paths" = "$directory"$'\n'scripts/search-links.json ]]; then
      state="$(release_state)"
      if [[ "$state" != success ]]; then
        echo "page=$directory" >> "$GITHUB_OUTPUT"
      fi
      exit 0
    fi
  done
  exit 0
fi

[[ "$1" = publish && "$PAGE" =~ ^(en|ar)/mandarin/index\.html$ ]] || exit 1
# A GITHUB_TOKEN push does not automatically start a push workflow. Reuse
# any current deployment. Never dispatch for an unrelated newer main.
state="$(release_state)"
case "$state" in
  success|pending) ;;
  missing|failure|cancelled|timed_out)
    [[ "$(gh api "repos/$GITHUB_REPOSITORY/commits/main" --jq .sha)" = "$expected" ]] || {
      echo 'The default branch has moved or is unavailable.'
      exit 1
    }
    # If the dispatch response is lost, look up the run before retrying.
    gh workflow run deploy.yml --ref main || echo 'Checking the actual remote outcome.'
    ;;
  *) echo 'Unexpected Pages status.'; exit 1 ;;
esac
for attempt in {1..45}; do
  if state="$(release_state)"; then
    case "$state" in
      success) break ;;
      failure|cancelled|timed_out|missing)
        if (( attempt >= 4 )); then echo 'No active Pages deployment.'; exit 1; fi ;;
    esac
  fi
  sleep 12
done
[[ "$state" = success ]] || exit 1
for attempt in {1..8}; do
  if curl -fsS --max-time 15 "https://tiktalk.ac/${PAGE%index.html}" -o "$RUNNER_TEMP/live.html" && cmp -s "$RUNNER_TEMP/live.html" "$PAGE"; then
    echo 'Live practice directory verified.'
    exit 0
  fi
  sleep 10
done
echo 'Could not verify the live directory.'
exit 1

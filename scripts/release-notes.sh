#!/usr/bin/env bash
set -euo pipefail
VERSION="$(node -p "require('./package.json').version")"
if [[ ! "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  echo "Invalid SemVer in package.json: $VERSION" >&2
  exit 1
fi
TAG="v${VERSION}"
echo "VERSION=${VERSION}" >> "$GITHUB_ENV"
echo "TAG=${TAG}" >> "$GITHUB_ENV"
awk -v ver="$VERSION" '
  $0 ~ "^## \\[" ver "\\]" { capture = 1; next }
  capture && /^## \[/ { exit }
  capture { print }
' CHANGELOG.md > release-notes.md
if [[ ! -s release-notes.md ]] || ! grep -q '[^[:space:]]' release-notes.md; then
  echo "CHANGELOG.md has no non-empty ## [$VERSION] section" >&2
  exit 1
fi
echo "Extracted release notes for $TAG ($(wc -l < release-notes.md | tr -d ' ') lines)"

#!/usr/bin/env bash
# The presentation's pictures as the site gets them: taken in one fixed environment, Microsoft's Playwright image at
# the version app/package.json pins (Ubuntu 24.04, its Chromium, its fonts), named by its digest so that it cannot
# change under the same name. The text is drawn in the script's own font (e2e/fonts, shots.spec.ts); what that font
# lacks (a few symbols) comes from the image's fonts, the same in every run. Used by the « web » jobs of
# .github/workflows/tests.yml and release.yml, after `pnpm install` and `pnpm build:web` on the Linux runner: the
# image runs Playwright from that node_modules, so the host has to be Linux x64 too (on Windows or a Mac, run it from a
# clone inside a Linux machine or container, after `pnpm install` there). The pictures land in app/dist-web/shots.
#
#   app/e2e/linux-shots.sh            the 22 pictures, each taken twice and compared
#   app/e2e/linux-shots.sh --list     the arguments are handed to `playwright test`
set -euo pipefail

# a bump of @playwright/test needs the image of the same version (and its digest: `docker buildx imagetools inspect
# mcr.microsoft.com/playwright:vX.Y.Z-noble`); tools/web_check.test.mjs fails while the two differ
IMAGE="mcr.microsoft.com/playwright:v1.66.0-noble@sha256:34fd38488e4367bb217f88795119f8f07eb2822ee8684d7f24d3430945319bbe"

app="$(cd "$(dirname "$0")/.." && pwd)"
[ -f "$app/dist-web/index.html" ] || { echo "no app/dist-web: run « pnpm build:web » first" >&2; exit 1; }
env=()
[ -z "${DOFIGHT_SHOTS_ONLY:-}" ] || env=(-e "DOFIGHT_SHOTS_ONLY=$DOFIGHT_SHOTS_ONLY")
# the repo is mounted whole: the web build's data comes from ../data
exec docker run --rm --init --ipc=host \
  -v "$(dirname "$app"):/work" -w /work/app ${env[@]+"${env[@]}"} \
  "$IMAGE" node node_modules/@playwright/test/cli.js test "$@"

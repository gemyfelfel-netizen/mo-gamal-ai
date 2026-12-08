#!/bin/sh
# Run from repository root before publishing. Fails if a studio becomes a shell copy.
set -eu
check() { test -f "$1" && grep -q "$2" "$1" || { echo "Studio marker missing: $1 ($2)" >&2; exit 1; }; }
check captions-studio.html 'id="btnAuto"'
check captions-studio.html 'id="btnSrt"'
test "$(wc -c < captions-studio.html)" -lt 200000 || { echo 'Caption editor has shell-sized bytes' >&2; exit 1; }
check thumbnail-studio.html 'Make the background from the idea'
check thumbnail-studio.html 'Cutting the person out of the photo'
check voice-to-video.html 'Listen and split the scenes'
check voice-to-video.html 'Upload the audio'
check photo-studio.html 'PhotoCraft'
check photo-studio.html 'photocraft_canvas'
check motion-studio.html 'id="timeline"'
check motion-studio.html 'id="stage"'
check film-studio.html 'film-studio/'
test -f film-studio/index.html && test -f film-studio/filmcraft_web_bg.wasm || { echo 'FilmCraft app assets missing' >&2; exit 1; }
check video-studio.html 'id="btnImport"'
check video-studio.html 'id="timeline"'
echo 'Studio page checks passed.'

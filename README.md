# TabSync — a SoundSlice-style synced tab/audio player

A minimal clone of SoundSlice's core idea: upload a song, paste its tab/lyrics
as plain text lines, "tap-sync" a timestamp to each line while the audio
plays, then practice with a scrolling synced view, adjustable speed, and
A–B section looping.

This is an MVP, not a feature-complete clone. Real sheet-music rendering
(SoundSlice uses engraved notation) is intentionally out of scope — see
"Where to go next" below.

## Stack

- **server/** — Node + Express REST API. Stores songs ("slices") and their
  timestamped lines as JSON on disk (no native DB dependency, so it runs
  anywhere with zero setup). Audio files are stored in `server/uploads/`.
- **client/** — React + Vite + Tailwind. Three screens: song list, create
  song, and the synced player/editor.

## Running it

Two terminals:

```bash
# 1) API server (port 4000)
cd server
npm install
npm run dev

# 2) Web client (port 5173)
cd client
npm install
npm run dev
```

Open http://localhost:5173.

## How the sync works

Each song ("slice") is just:

```json
{
  "id": "…",
  "title": "Song title",
  "artist": "Artist",
  "audioFilename": "1700000000-song.mp3",
  "lines": [
    { "id": "…", "position": 0, "text": "Intro riff, let ring", "timestamp": null },
    { "id": "…", "position": 1, "text": "e|--0--0--3--|", "timestamp": null }
  ]
}
```

`timestamp` is a float number of seconds into the audio. On the player
screen you flip into **Sync mode**, hit play, and press Space (or click
"Tap") on the beat each new line starts — that writes `audio.currentTime`
into the current line and advances to the next one. Save, and playback mode
then highlights/scrolls to whichever line's timestamp is closest to (but not
after) the current playhead, using `requestAnimationFrame` against
`audio.currentTime`.

Speed control uses `audio.playbackRate` (0.5×–1.5×) — simple and universal,
but it does shift pitch. A pitch-preserving version would swap the native
`<audio>` element for the Web Audio API + a time-stretching library (e.g.
`soundtouchjs`).

Looping just watches `currentTime` each frame and seeks back to the loop
start once it passes the loop end.

## Where to go next

- Real notation rendering: integrate [VexFlow](https://www.vexflow.com/) or
  [OpenSheetMusicDisplay](https://opensheetmusicdisplay.org/) and sync a
  cursor by measure instead of by text line.
- Pitch-preserving slowdown: `soundtouchjs` or the Web Audio API's
  `AudioBufferSourceNode` + a phase vocoder.
- Accounts, sharing links, and permissions (currently everything is public
  and unauthenticated).
- Swap the JSON-file store for SQLite/Postgres once you need concurrent
  writers or search.

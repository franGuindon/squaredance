# Step by Step — Dance Studio

A standalone React app for teaching and composing square dances, folk dances,
reels, and English country dances. It lives in its own directory and does not
change the Bluetooth audio project at the repository root.

## Run

```sh
cd dance-studio
npm install
npm run dev
```

Open the local URL printed by Vite. To create a static production build, run
`npm run build`; the deployable files are written to `dist/`.

Choreographies are stored in the browser's local storage. No account or
backend is needed.

## In the studio

- Start with one of four sample dances, covering all supported styles.
- Add named figures or custom calls, rearrange the sequence, and edit each
  formation independently.
- Drag animated, rigged 3D dancers around the floor, orbit the view, and adjust
  each dancer's name, color, position, and facing.
- Set arm poses, join dancers hand-to-hand, and choose a walk, skip, or
  grapevine leg pattern for each figure.
- In **Custom Motion**, select a keyframe by ID, adjust one dancer's arm,
  elbow, hip swing, outward leg rotation, knee, torso, head, or figure
  position and facing; edits save to the selected keyframe automatically.
  **Add keyframe** creates the next ID using the current poses and positions.
  Use the selector or ID field to revisit saved keyframes. Playback blends the
  saved keyframes in ID order. The position controls include Y;
  **Set Y position to floor** measures the selected pose and places its lowest
  point on the floor.
- Save custom moves in the browser's animation library and insert them as
  figures into any choreography.
- Play or step through the sequence with tempo-based timing, continuous
  footwork, animated travel, and teaching tips. Add/remove dancers, create
  dances, and duplicate your work.

## Character asset

The dancers use Quaternius's Universal Animation Library Standard humanoid
model and its included idle, walking, jogging, and dance animations. The
included model is in `public/models/ual-standard.glb`; the pack's CC0 license
is included alongside it in `public/models/UAL-LICENSE.txt`.

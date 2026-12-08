import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkeleton } from "three/addons/utils/SkeletonUtils.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const STORAGE_KEY = "step-by-step.dances.v1";
const MOVE_STORAGE_KEY = "step-by-step.moves.v1";
const MAX_KEYFRAME_ID = 9999;
const FLOOR_LEVEL = 0;
const STYLES = ["Square dance", "Folk dance", "Reel", "English country"];
const MOTION_DEFAULTS = {
  leftArmLift: 0,
  leftArmSwing: 0,
  leftElbowBend: 0,
  rightArmLift: 0,
  rightArmSwing: 0,
  rightElbowBend: 0,
  leftHandBend: 0,
  rightHandBend: 0,
  leftHipSwing: 0,
  leftKneeBend: 0,
  leftLegOutward: 0,
  rightHipSwing: 0,
  rightKneeBend: 0,
  rightLegOutward: 0,
  leftFootBend: 0,
  rightFootBend: 0,
  torsoLean: 0,
  torsoTwist: 0,
  headTilt: 0,
};
const MOTION_CONTROLS = [
  { group: "Arms", key: "leftArmLift", label: "Left arm lift", min: -120, max: 130, unit: "°" },
  { group: "Arms", key: "leftArmSwing", label: "Left arm reach", min: -90, max: 90, unit: "°" },
  { group: "Arms", key: "leftElbowBend", label: "Left elbow bend", min: -145, max: 145, unit: "°" },
  { group: "Arms", key: "rightArmLift", label: "Right arm lift", min: -120, max: 130, unit: "°" },
  { group: "Arms", key: "rightArmSwing", label: "Right arm reach", min: -90, max: 90, unit: "°" },
  { group: "Arms", key: "rightElbowBend", label: "Right elbow bend", min: -145, max: 145, unit: "°" },
  { group: "Hands", key: "leftHandBend", label: "Left hand bend", min: -90, max: 90, unit: "°" },
  { group: "Hands", key: "rightHandBend", label: "Right hand bend", min: -90, max: 90, unit: "°" },
  { group: "Legs", key: "leftHipSwing", label: "Left hip swing", min: -75, max: 75, unit: "°" },
  { group: "Legs", key: "leftKneeBend", label: "Left knee bend", min: 0, max: 145, unit: "°" },
  { group: "Legs", key: "leftLegOutward", label: "Left leg outward", min: -45, max: 90, unit: "°" },
  { group: "Legs", key: "rightHipSwing", label: "Right hip swing", min: -75, max: 75, unit: "°" },
  { group: "Legs", key: "rightKneeBend", label: "Right knee bend", min: 0, max: 145, unit: "°" },
  { group: "Legs", key: "rightLegOutward", label: "Right leg outward", min: -45, max: 90, unit: "°" },
  { group: "Feet", key: "leftFootBend", label: "Left foot bend", min: -90, max: 90, unit: "°" },
  { group: "Feet", key: "rightFootBend", label: "Right foot bend", min: -90, max: 90, unit: "°" },
  { group: "Body", key: "torsoLean", label: "Torso lean", min: -45, max: 45, unit: "°" },
  { group: "Body", key: "torsoTwist", label: "Torso twist", min: -90, max: 90, unit: "°" },
  { group: "Body", key: "headTilt", label: "Head tilt", min: -35, max: 35, unit: "°" },
];
const FOOT_POINT_OFFSETS = {
  heel: [0, 0.02, 0.09],
  tip: [0, 0.25, -0.03],
};

function clampMotionPose(pose) {
  const clamped = { ...MOTION_DEFAULTS, ...pose };
  for (const control of MOTION_CONTROLS) {
    const value = Number(clamped[control.key]);
    clamped[control.key] = THREE.MathUtils.clamp(
      Number.isFinite(value) ? value : 0,
      control.min,
      control.max,
    );
  }
  return clamped;
}

const Y_POSITION_CONTROL = {
  key: "positionY",
  field: "y",
  label: "Y position",
  min: -1,
  max: 1.5,
  step: 0.001,
  precision: 3,
  unit: "m",
};
const PLACEMENT_CONTROLS = [
  { key: "positionX", field: "x", label: "X position", min: -3.8, max: 3.8, step: 0.1, precision: 1, unit: "m" },
  Y_POSITION_CONTROL,
  { key: "positionZ", field: "z", label: "Z position", min: -2.7, max: 2.7, step: 0.1, precision: 1, unit: "m" },
  { key: "positionFacing", field: "facing", label: "Facing (Y rotation)", min: 0, max: 359, step: 1, precision: 0, unit: "°" },
];
const KEYFRAME_COLORS = ["#dfeadf", "#e7e1f1", "#f5e5d7", "#dce9ef", "#f1e4e4", "#e8ead7"];
const COLORS = ["#e77b67", "#468e81", "#dfa84e", "#8d7bb5", "#5482a5", "#cf8099"];
const APPEARANCES = [
  { skin: "#bd805f", hair: "#33251f", pants: "#35445a", shoes: "#41352f", accent: "#f0d7a2", hairStyle: "short", stature: 1.02 },
  { skin: "#f0c6a5", hair: "#76503b", pants: "#48554a", shoes: "#59463a", accent: "#eee8d8", hairStyle: "long", stature: 0.97 },
  { skin: "#8f5d43", hair: "#201d1b", pants: "#51445d", shoes: "#302825", accent: "#edc16e", hairStyle: "curly", stature: 1.04 },
  { skin: "#e1ad87", hair: "#bd8b52", pants: "#3e5366", shoes: "#5c493c", accent: "#f3eee1", hairStyle: "short", stature: 0.95 },
  { skin: "#d59b76", hair: "#45352d", pants: "#465148", shoes: "#433830", accent: "#f0d7a2", hairStyle: "long", stature: 1.01 },
  { skin: "#f0c9ad", hair: "#4b3029", pants: "#51445d", shoes: "#493b35", accent: "#e9c2c0", hairStyle: "curly", stature: 0.98 },
];
const TIPS = {
  "Square dance": "Square dancing is a conversation: listen for the call, find your partner, then travel together around the set.",
  "Folk dance": "Keep the circle connected with relaxed hands. Small, steady steps make it easy to stay together.",
  Reel: "A reel is all about lively travelling. Keep your eyes up and leave room for dancers passing by.",
  "English country": "Set with a gentle bounce, then make each turn clear and unhurried so your partner can follow.",
};
const FIGURES = {
  "Square dance": [
    ["Circle left", 16, "Join hands and travel counter-clockwise around the set."],
    ["Allemande left", 8, "Turn your corner by the left hand, then return to your place."],
    ["Promenade home", 16, "Walk forward together around the square and home."],
    ["Swing your partner", 16, "Face your partner, take a comfortable ballroom hold, and turn."],
  ],
  "Folk dance": [
    ["Circle right", 16, "Join hands and travel clockwise with small, even steps."],
    ["Into the center", 8, "Take four steps in together, keeping the circle round."],
    ["Back out", 8, "Step back to your places, still holding hands."],
    ["Circle home", 16, "Travel around the ring and return to where you began."],
  ],
  Reel: [
    ["Cast off", 8, "Turn outward and lead the line down around the end."],
    ["Down the line", 8, "Travel down the set with your partner."],
    ["Turn your partner", 8, "Take two hands and turn once around together."],
    ["Up the middle", 8, "Walk back up the middle to your home place."],
  ],
  "English country": [
    ["Set and turn single", 8, "Step to your partner, then turn once in place."],
    ["Lead down the middle", 8, "Take two hands and walk down the set together."],
    ["Fall back", 8, "Release hands and walk backwards to your places."],
    ["Cast off", 8, "Cast around your neighbour and return to the line."],
  ],
};

const makeId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `dance-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function dancerAppearance(dancer) {
  const hash = [...dancer.id].reduce((value, character) => value + character.charCodeAt(0), 0);
  return { ...APPEARANCES[hash % APPEARANCES.length], ...dancer.appearance };
}

function createDancers() {
  return [
    { id: makeId(), name: "Alex", role: "Partner 1", color: COLORS[0], appearance: APPEARANCES[0] },
    { id: makeId(), name: "Sam", role: "Partner 2", color: COLORS[1], appearance: APPEARANCES[1] },
    { id: makeId(), name: "Robin", role: "Partner 3", color: COLORS[2], appearance: APPEARANCES[2] },
    { id: makeId(), name: "Jamie", role: "Partner 4", color: COLORS[3], appearance: APPEARANCES[3] },
  ];
}

function homePlaces(dancers) {
  return dancers.map((dancer, index) => {
    const places = [
      { x: -1.9, z: -1.25, facing: 0 },
      { x: 1.9, z: -1.25, facing: 180 },
      { x: -1.9, z: 1.25, facing: 0 },
      { x: 1.9, z: 1.25, facing: 180 },
    ];
    const place = places[index % places.length];
    const row = Math.floor(index / places.length);
    return {
      id: dancer.id,
      x: place.x + row * 0.65,
      y: 0,
      z: place.z + row * 0.45,
      facing: place.facing,
    };
  });
}

function relaxedPoses(dancers) {
  return dancers.map((dancer) => ({
    id: dancer.id,
    left: "relaxed",
    right: "relaxed",
  }));
}

function figurePose(figure, dancerId) {
  return figure.poses?.find((pose) => pose.id === dancerId) ?? {
    id: dancerId,
    left: "relaxed",
    right: "relaxed",
  };
}

function motionPoseAt(motion, dancerIndex, progress) {
  const keyframes = motion?.keyframes;
  if (!Array.isArray(keyframes) || keyframes.length === 0) return { ...MOTION_DEFAULTS };
  const frames = [...keyframes].sort((a, b) => a.id - b.id);
  const framePosition = THREE.MathUtils.clamp(progress, 0, 1) * (frames.length - 1);
  const beforeIndex = Math.floor(framePosition);
  const afterIndex = Math.ceil(framePosition);
  const before = frames[beforeIndex];
  const after = frames[afterIndex];
  const amount = framePosition - beforeIndex;
  const firstPose = { ...MOTION_DEFAULTS, ...(before.poses?.[dancerIndex] ?? {}) };
  const secondPose = { ...MOTION_DEFAULTS, ...(after.poses?.[dancerIndex] ?? {}) };
  const easedAmount = amount * amount * (3 - 2 * amount);
  return Object.fromEntries(Object.keys(MOTION_DEFAULTS).map((key) => [
    key,
    THREE.MathUtils.lerp(firstPose[key], secondPose[key], easedAmount),
  ]));
}

function motionPositionAt(motion, dancerId, fallback, progress) {
  const frames = [...(motion?.keyframes ?? [])].sort((a, b) => a.id - b.id);
  if (frames.length === 0) return { ...fallback };
  const framePosition = THREE.MathUtils.clamp(progress, 0, 1) * (frames.length - 1);
  const beforeIndex = Math.floor(framePosition);
  const afterIndex = Math.ceil(framePosition);
  const amount = framePosition - beforeIndex;
  const before = frames[beforeIndex];
  const after = frames[afterIndex];
  const getPosition = (frame) => frame.positions?.find((position) => position.id === dancerId)
    ?? fallback;
  const firstPosition = getPosition(before);
  const secondPosition = getPosition(after);
  const easedAmount = amount * amount * (3 - 2 * amount);
  const firstFacing = THREE.MathUtils.degToRad(firstPosition.facing ?? fallback.facing ?? 0);
  const secondFacing = THREE.MathUtils.degToRad(secondPosition.facing ?? fallback.facing ?? 0);
  const facingDelta = Math.atan2(
    Math.sin(secondFacing - firstFacing),
    Math.cos(secondFacing - firstFacing),
  );
  return {
    ...fallback,
    id: dancerId,
    x: THREE.MathUtils.lerp(firstPosition.x ?? fallback.x, secondPosition.x ?? fallback.x, easedAmount),
    y: THREE.MathUtils.lerp(firstPosition.y ?? fallback.y ?? 0, secondPosition.y ?? fallback.y ?? 0, easedAmount),
    z: THREE.MathUtils.lerp(firstPosition.z ?? fallback.z, secondPosition.z ?? fallback.z, easedAmount),
    facing: THREE.MathUtils.euclideanModulo(
      THREE.MathUtils.radToDeg(firstFacing + facingDelta * easedAmount),
      360,
    ),
  };
}

function figurePositionsAt(figure, dancers, progress) {
  return dancers.map((dancer) => {
    const basePosition = figure.positions.find((position) => position.id === dancer.id)
      ?? { id: dancer.id, x: 0, z: 0, facing: 0 };
    const fallback = { ...basePosition, y: basePosition.y ?? 0 };
    return motionPositionAt(figure.motion, dancer.id, fallback, progress);
  });
}

function getYPositionForFloor(positioner, model, floorLevel) {
  const originalY = positioner.position.y;
  positioner.updateWorldMatrix(true, true);
  model.traverse((node) => {
    if (node.isSkinnedMesh) node.skeleton.update();
  });
  const lowestY = new THREE.Box3().setFromObject(model, true).min.y;
  if (!Number.isFinite(lowestY)) return null;
  return originalY + floorLevel - lowestY;
}

function keyframeProgress(motion, keyframeId) {
  const frames = [...(motion?.keyframes ?? [])].sort((a, b) => a.id - b.id);
  const selectedIndex = frames.findIndex((frame) => frame.id === keyframeId);
  if (selectedIndex >= 0) {
    return frames.length > 1 ? selectedIndex / (frames.length - 1) : 0;
  }
  const insertionIndex = frames.findIndex((frame) => frame.id > keyframeId);
  const index = insertionIndex < 0 ? frames.length : insertionIndex;
  const frameCount = frames.length + 1;
  return frameCount > 1 ? index / (frameCount - 1) : 0;
}

function createMotionKeyframe(figure, dancers, keyframeId, selectedDancerIndex, pose, positions) {
  const savedFrame = figure.motion?.keyframes?.find((frame) => frame.id === keyframeId);
  const progress = keyframeProgress(figure.motion, keyframeId);
  const poses = dancers.map((_, dancerIndex) => ({
    ...MOTION_DEFAULTS,
    ...(savedFrame?.poses?.[dancerIndex] ??
      motionPoseAt(figure.motion, dancerIndex, progress)),
  }));
  if (selectedDancerIndex >= 0) {
    poses[selectedDancerIndex] = { ...MOTION_DEFAULTS, ...pose };
  }
  return {
    id: keyframeId,
    title: savedFrame?.title ?? String(keyframeId),
    color: savedFrame?.color ?? KEYFRAME_COLORS[(keyframeId - 1) % KEYFRAME_COLORS.length],
    poses,
    positions: dancers.map((dancer) => {
      const position = positions.find((item) => item.id === dancer.id)
        ?? savedFrame?.positions?.find((item) => item.id === dancer.id)
        ?? figure.positions.find((item) => item.id === dancer.id);
      return position
        ? {
            id: dancer.id,
            x: position.x,
            y: position.y ?? 0,
            z: position.z,
            facing: position.facing,
          }
        : { id: dancer.id, x: 0, y: 0, z: 0, facing: 0 };
    }),
  };
}

function normalizeKeyframes(keyframes) {
  const ordered = [...(Array.isArray(keyframes) ? keyframes : [])]
    .sort((a, b) => (a.id ?? a.time ?? 0) - (b.id ?? b.time ?? 0));
  const usedIds = new Set();
  let nextId = 1;
  return ordered.map((frame) => {
    let id = Number.isInteger(frame.id) && frame.id > 0 ? frame.id : nextId;
    while (usedIds.has(id)) id += 1;
    usedIds.add(id);
    nextId = Math.max(nextId, id + 1);
    const { time: _legacyTime, ...normalizedFrame } = frame;
    return {
      ...normalizedFrame,
      id,
      title: typeof normalizedFrame.title === "string" && !/^Keyframe \d+$/.test(normalizedFrame.title)
        ? normalizedFrame.title
        : String(id),
      color: /^#[0-9a-f]{6}$/i.test(normalizedFrame.color ?? "")
        ? normalizedFrame.color
        : KEYFRAME_COLORS[(id - 1) % KEYFRAME_COLORS.length],
    };
  });
}

function dampAngle(current, target, lambda, delta) {
  const nearest = current + Math.atan2(
    Math.sin(target - current),
    Math.cos(target - current),
  );
  return THREE.MathUtils.damp(current, nearest, lambda, delta);
}

function moveMotionCell(event) {
  const directions = {
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
  };
  const direction = directions[event.key];
  if (!direction) return;
  const currentInput = event.currentTarget;
  const table = currentInput.closest("table");
  if (!table) return;
  const rows = [...table.querySelectorAll("tbody tr")]
    .filter((row) => row.querySelector("input.joint-number:not(:disabled)"));
  const currentRow = currentInput.closest("tr");
  const rowIndex = rows.indexOf(currentRow);
  if (rowIndex < 0) return;
  let nextInput;
  if (direction[0] === 0) {
    const rowInputs = [...currentRow.querySelectorAll("input.joint-number:not(:disabled)")];
    nextInput = rowInputs[rowInputs.indexOf(currentInput) + direction[1]];
  } else {
    const nextRow = rows[rowIndex + direction[0]];
    nextInput = [...(nextRow?.querySelectorAll("input.joint-number:not(:disabled)") ?? [])]
      .find((input) => input.dataset.frameId === currentInput.dataset.frameId);
  }
  if (!nextInput) return;
  event.preventDefault();
  nextInput.focus();
  nextInput.select();
  centerMotionColumn(nextInput);
}

function centerMotionColumn(element) {
  const wrapper = element.closest(".motion-spreadsheet-wrap");
  if (!wrapper) return;
  const column = element.closest("[data-keyframe-id]") ?? element;
  const wrapperRect = wrapper.getBoundingClientRect();
  const columnRect = column.getBoundingClientRect();
  const centerDelta = columnRect.left + columnRect.width / 2 -
    (wrapperRect.left + wrapperRect.width / 2);
  wrapper.scrollTo({
    left: Math.max(0, wrapper.scrollLeft + centerDelta),
    behavior: "smooth",
  });
}

function rotatePlaces(places, angle, faceOffset = 0) {
  const radians = (angle * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return places.map((place) => ({
    ...place,
    x: place.x * cos - place.z * sin,
    z: place.x * sin + place.z * cos,
    facing: (place.facing + faceOffset + 360) % 360,
  }));
}

function makeDance(title, style) {
  const dancers = createDancers();
  const start = homePlaces(dancers);
  const steps = FIGURES[style].map(([name, counts, note], index) => ({
    id: makeId(),
    name,
    counts,
    note,
    gait: "walk",
    poses: relaxedPoses(dancers),
    handholds: [],
    positions: rotatePlaces(start, [45, -90, 90, 0][index], [45, 0, 90, 180][index]),
  }));
  return { id: makeId(), title, style, dancers, figures: steps };
}

function makeStartingDance(title, style) {
  const dancers = createDancers();
  return {
    id: makeId(),
    title,
    style,
    dancers,
    figures: [{
      id: makeId(),
      name: "Starting formation",
      counts: 0,
      note: "Arrange the dancers in their starting places before the music begins.",
      gait: "walk",
      poses: relaxedPoses(dancers),
      handholds: [],
      positions: homePlaces(dancers),
    }],
  };
}

function starterDances() {
  return [
    makeDance("The Friendly Circle", "Square dance"),
    makeDance("Harvest Moon", "Folk dance"),
    makeDance("The Willow Reel", "Reel"),
    makeDance("Oak & Ash", "English country"),
  ];
}

function validDances(value) {
  return Array.isArray(value) && value.length > 0 && value.every((dance) =>
    dance &&
    typeof dance.id === "string" &&
    typeof dance.title === "string" &&
    STYLES.includes(dance.style) &&
    Array.isArray(dance.dancers) &&
    Array.isArray(dance.figures) &&
    dance.figures.length > 0 &&
    dance.figures.every((figure) =>
      typeof figure.id === "string" &&
      typeof figure.name === "string" &&
      Array.isArray(figure.positions) &&
      (figure.motion == null || (
        Array.isArray(figure.motion.keyframes) &&
        figure.motion.keyframes.every((frame) =>
          frame &&
          Number.isFinite(frame.id ?? frame.time) &&
          Array.isArray(frame.poses) &&
          frame.poses.every((pose) => pose && typeof pose === "object") &&
          (frame.positions == null || (
            Array.isArray(frame.positions) &&
            frame.positions.every((position) =>
              position &&
              typeof position.id === "string" &&
              Number.isFinite(position.x) &&
              (position.y == null || Number.isFinite(position.y)) &&
              Number.isFinite(position.z) &&
              Number.isFinite(position.facing)
            )
          ))
        )
      ))
    )
  );
}

function normalizeFigureKeyframes(figure, dancers) {
  return normalizeKeyframes(figure.motion.keyframes).map((frame) => ({
    ...frame,
    poses: frame.poses.map((pose) => {
      const { bounce: _legacyBounce, ...normalizedPose } = pose;
      return normalizedPose;
    }),
    positions: dancers.map((dancer, index) => {
      const base = figure.positions.find((position) => position.id === dancer.id)
        ?? { id: dancer.id, x: 0, y: 0, z: 0, facing: 0 };
      const saved = frame.positions?.find((position) => position.id === dancer.id);
      const legacyBounce = Number(frame.poses[index]?.bounce ?? 0);
      return {
        ...base,
        ...saved,
        id: dancer.id,
        y: saved?.y ?? (base.y ?? 0) + (Number.isFinite(legacyBounce) ? legacyBounce / 100 : 0),
      };
    }),
  }));
}

function loadDances() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === null) return { dances: starterDances(), error: null };
    const parsed = JSON.parse(stored);
    if (validDances(parsed)) {
      return {
        dances: parsed.map((dance) => ({
          ...dance,
          figures: dance.figures.map((figure) => figure.motion
            ? {
                ...figure,
                motion: {
                  ...figure.motion,
                  keyframes: normalizeFigureKeyframes(figure, dance.dancers),
                },
              }
            : figure),
        })),
        error: null,
      };
    }
    throw new Error("Saved choreography has an unexpected format.");
  } catch (error) {
    console.error("Could not load saved choreography:", error);
    return {
      dances: starterDances(),
      error: "Saved choreography could not be read. A fresh sample library is open.",
    };
  }
}

function loadSavedMoves() {
  try {
    const stored = window.localStorage.getItem(MOVE_STORAGE_KEY);
    if (stored === null) return { moves: [], error: null };
    const parsed = JSON.parse(stored);
    if (Array.isArray(parsed) && parsed.every((move) =>
      typeof move?.id === "string" &&
      typeof move.name === "string" &&
      Array.isArray(move.keyframes) &&
      move.keyframes.every((frame) =>
        frame &&
        Number.isFinite(frame.id ?? frame.time) &&
        Array.isArray(frame.poses) &&
        frame.poses.every((pose) => pose && typeof pose === "object") &&
        (frame.positions == null || (
          Array.isArray(frame.positions) &&
          frame.positions.every((position) =>
            position &&
            typeof position.id === "string" &&
            Number.isFinite(position.y)
          )
        ))
      )
    )) {
      return {
        moves: parsed.map((move) => ({ ...move, keyframes: normalizeKeyframes(move.keyframes) })),
        error: null,
      };
    }
    throw new Error("Saved animations have an unexpected format.");
  } catch (error) {
    console.error("Could not load saved animations:", error);
    return {
      moves: [],
      error: "Saved animations could not be read. You can create new ones.",
    };
  }
}

function cloneDance(source, title) {
  const dancerIds = new Map(source.dancers.map((dancer) => [dancer.id, makeId()]));
  return {
    ...source,
    id: makeId(),
    title,
    dancers: source.dancers.map((dancer) => ({ ...dancer, id: dancerIds.get(dancer.id) })),
    figures: source.figures.map((figure) => ({
      ...figure,
      id: makeId(),
      positions: figure.positions.map((position) => ({
        ...position,
        id: dancerIds.get(position.id) ?? makeId(),
      })),
      poses: (figure.poses ?? []).map((pose) => ({
        ...pose,
        id: dancerIds.get(pose.id) ?? makeId(),
      })),
      handholds: (figure.handholds ?? []).map((hold) => ({
        ...hold,
        a: dancerIds.get(hold.a) ?? makeId(),
        b: dancerIds.get(hold.b) ?? makeId(),
      })),
      motion: figure.motion
        ? { keyframes: figure.motion.keyframes.map((frame) => ({
            ...frame,
            poses: frame.poses.map((pose) => ({ ...pose })),
            ...(frame.positions ? {
              positions: frame.positions.map((position) => ({
                ...position,
                id: dancerIds.get(position.id) ?? position.id,
              })),
            } : {}),
          })) }
        : undefined,
    })),
  };
}

function Floor({ dance, figure, selectedId, editorPose, editorPositions, editorProgress, groundRequestId, onGround, onSelect, onMove, isPlaying, animationClock, useBasePose, onFootPointUpdate, footAnchorRegistry }) {
  const groupRegistry = useRef(new Map());
  const dancerById = useMemo(
    () => new Map(dance.dancers.map((dancer) => [dancer.id, dancer])),
    [dance.dancers],
  );
  const dancerIndexById = useMemo(
    () => new Map(dance.dancers.map((dancer, index) => [dancer.id, index])),
    [dance.dancers],
  );
  const handPartners = useMemo(() => {
    const partners = new Map();
    for (const hold of figure.handholds ?? []) {
      partners.set(`${hold.a}:${hold.aHand}`, hold.b);
      partners.set(`${hold.b}:${hold.bHand}`, hold.a);
    }
    return partners;
  }, [figure.handholds]);

  return (
    <Canvas
      shadows
      dpr={[1, 1.8]}
      camera={{ position: [0, 9.5, 9], fov: 36, near: 0.1, far: 100 }}
      fallback={<div className="canvas-fallback">3D view is not available in this browser.</div>}
    >
      <color attach="background" args={["#f2eee5"]} />
      <ambientLight intensity={1.5} />
      <directionalLight
        castShadow
        position={[-4, 9, 5]}
        intensity={2.2}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />
      <hemisphereLight args={["#ffffff", "#d0bd9e", 0.7]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_LEVEL, 0]} receiveShadow>
        <planeGeometry args={[9.4, 7]} />
        <meshStandardMaterial color="#eee8dd" roughness={0.96} />
      </mesh>
      <gridHelper args={[9, 18, "#c8bdad", "#ddd4c6"]} position={[0, 0, 0]} />
      <group position={[-3.55, 0.02, 2.45]}>
        <axesHelper args={[0.8]} />
        <Html position={[0.92, 0, 0]} center className="floor-axis-label"><span className="axis-x">X</span></Html>
        <Html position={[0, 0.92, 0]} center className="floor-axis-label"><span className="axis-y">Y</span></Html>
        <Html position={[0, 0, 0.92]} center className="floor-axis-label"><span className="axis-z">Z</span></Html>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[2.8, 2.83, 80]} />
        <meshBasicMaterial color="#c6a783" transparent opacity={0.7} />
      </mesh>
      {figure.positions.map((place) => {
        const dancer = dancerById.get(place.id);
        if (!dancer) return null;
        const editorPlace = editorPositions.find((position) => position.id === place.id) ?? place;
        return (
          <Dancer
            key={dancer.id}
            dancer={dancer}
            dancerIndex={dancerIndexById.get(dancer.id) ?? 0}
            place={isPlaying ? place : editorPlace}
            selected={selectedId === dancer.id}
            editorPose={editorPose}
            editorProgress={editorProgress}
            groundRequestId={groundRequestId}
            onGround={onGround}
            pose={figurePose(figure, dancer.id)}
            motion={figure.motion}
            animationClock={animationClock}
            handTargets={{
              left: handPartners.get(`${dancer.id}:left`) ?? null,
              right: handPartners.get(`${dancer.id}:right`) ?? null,
            }}
            groupRegistry={groupRegistry}
            gait={figure.gait ?? "walk"}
            isPlaying={isPlaying}
            useBasePose={useBasePose}
            onSelect={onSelect}
            onMove={onMove}
            onFootPointUpdate={onFootPointUpdate}
            footAnchorRegistry={footAnchorRegistry}
          />
        );
      })}
      {(figure.handholds ?? []).map((hold) => (
        <HandholdLink key={`${hold.a}:${hold.aHand}-${hold.b}:${hold.bHand}`}
          hold={hold} groupRegistry={groupRegistry} />
      ))}
      <OrbitControls
        makeDefault
        target={[0, 0.5, 0]}
        minDistance={0}
        maxDistance={36}
        minPolarAngle={0.35}
        maxPolarAngle={1.25}
        enablePan={true}
      />
    </Canvas>
  );
}

function holdAngleToPartner(source, partner, hand) {
  const dx = partner.position.x - source.position.x;
  const dz = partner.position.z - source.position.z;
  const facing = source.rotation.y;
  const localX = dx * Math.cos(facing) - dz * Math.sin(facing);
  const localZ = dx * Math.sin(facing) + dz * Math.cos(facing);
  const side = hand === "left" ? -1 : 1;
  return Math.atan2(-side * localZ, side * localX);
}

function HandholdLink({ hold, groupRegistry }) {
  const mesh = useRef();
  const start = useMemo(() => new THREE.Vector3(), []);
  const end = useMemo(() => new THREE.Vector3(), []);
  const direction = useMemo(() => new THREE.Vector3(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame(() => {
    const first = groupRegistry.current.get(hold.a);
    const second = groupRegistry.current.get(hold.b);
    if (!mesh.current || !first || !second) return;
    mesh.current.visible = true;
    first.updateWorldMatrix(true, true);
    second.updateWorldMatrix(true, true);
    const firstHand = first.getObjectByName(hold.aHand === "left" ? "hand_l" : "hand_r");
    const secondHand = second.getObjectByName(hold.bHand === "left" ? "hand_l" : "hand_r");
    if (!firstHand || !secondHand) {
      mesh.current.visible = false;
      return;
    }
    firstHand.getWorldPosition(start);
    secondHand.getWorldPosition(end);
    direction.subVectors(end, start);
    const distance = direction.length();
    if (distance < 0.02) {
      mesh.current.visible = false;
      return;
    }
    mesh.current.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.current.quaternion.setFromUnitVectors(up, direction.normalize());
    mesh.current.scale.y = distance;
  });

  return (
    <mesh ref={mesh} visible={false} castShadow>
      <cylinderGeometry args={[0.023, 0.023, 1, 8]} />
      <meshStandardMaterial color="#c39861" roughness={0.6} />
    </mesh>
  );
}

function FootPointIndicator({ bodyRig, footName, point, color, onUpdate }) {
  const marker = useRef();
  const lastCoordinateText = useRef("");
  const worldPoint = useMemo(() => new THREE.Vector3(), []);
  const localPoint = useMemo(() => new THREE.Vector3(), []);
  const offset = FOOT_POINT_OFFSETS[point];

  useFrame(() => {
    const parent = marker.current?.parent;
    const foot = bodyRig.current?.getObjectByName(footName);
    if (!parent || !foot) return;
    foot.updateWorldMatrix(true, true);
    foot.localToWorld(worldPoint.set(...offset));
    localPoint.copy(worldPoint);
    parent.worldToLocal(localPoint);
    marker.current.position.copy(localPoint);
    const coordinateText = `${worldPoint.x.toFixed(2)},${worldPoint.y.toFixed(2)},${worldPoint.z.toFixed(2)}`;
    if (coordinateText !== lastCoordinateText.current) {
      lastCoordinateText.current = coordinateText;
      onUpdate({ x: worldPoint.x, y: worldPoint.y, z: worldPoint.z });
    }
  });

  return (
    <group ref={marker} renderOrder={20}>
      <mesh renderOrder={20}>
        <sphereGeometry args={[0.035, 12, 8]} />
        <meshBasicMaterial color={color} depthTest={false} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Dancer({ dancer, dancerIndex, place, selected, editorPose, editorProgress, groundRequestId, onGround, pose, motion: customMotion, animationClock, handTargets, groupRegistry, gait, isPlaying, useBasePose, onSelect, onMove, onFootPointUpdate, footAnchorRegistry }) {
  const group = useRef();
  const bodyRig = useRef();
  const dragging = useRef(false);
  const initialized = useRef(false);
  const activeAction = useRef(null);
  const pendingDispose = useRef(null);
  const handledGroundRequest = useRef(groundRequestId);
  const armOffsets = useRef({
    left: { z: 0, y: 0, elbow: 0 },
    right: { z: 0, y: 0, elbow: 0 },
  });
  const target = useMemo(() => new THREE.Vector3(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const { invalidate } = useThree();
  const { scene, animations } = useGLTF("/models/ual-standard.glb");
  const model = useMemo(() => {
    const cloned = cloneSkeleton(scene);
    cloned.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = true;
      node.material = Array.isArray(node.material)
        ? node.material.map((material) => material.clone())
        : node.material.clone();
    });
    return cloned;
  }, [scene]);
  useEffect(() => {
    const tint = new THREE.Color(dancer.color);
    model.traverse((node) => {
      if (!node.isMesh) return;
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        material.color.copy(tint).lerp(new THREE.Color(
          material.name === "M_Main" ? "#f5cf82" : "#332b42",
        ), material.name === "M_Main" ? 0.3 : 0.35);
        material.roughness = 0.78;
      }
    });
  }, [dancer.color, model]);
  const mixer = useMemo(() => new THREE.AnimationMixer(model), [model]);
  const actions = useMemo(() => {
    return Object.fromEntries(animations.map((clip) => [
      clip.name,
      mixer.clipAction(clip),
    ]));
  }, [animations, mixer]);
  const basePose = useMemo(() => {
    const snapshot = [];
    model.traverse((node) => {
      if (!node.isBone) return;
      snapshot.push({
        node,
        position: node.position.clone(),
        quaternion: node.quaternion.clone(),
        scale: node.scale.clone(),
      });
    });
    return snapshot;
  }, [model]);
  const resetToBasePose = useCallback(() => {
    for (const entry of basePose) {
      entry.node.position.copy(entry.position);
      entry.node.quaternion.copy(entry.quaternion);
      entry.node.scale.copy(entry.scale);
    }
  }, [basePose]);
  const measureFootPoint = useCallback((point, requestedPose, requestedPosition) => {
    const root = group.current;
    const rig = bodyRig.current;
    const foot = rig?.getObjectByName(point === "leftHeel" || point === "leftTip" ? "foot_l" : "foot_r");
    if (!root || !rig || !foot) return null;
    const savedBones = basePose.map((entry) => ({
      node: entry.node,
      position: entry.node.position.clone(),
      quaternion: entry.node.quaternion.clone(),
      scale: entry.node.scale.clone(),
    }));
    const savedPosition = root.position.clone();
    const savedRotation = root.rotation.clone();
    const worldPoint = new THREE.Vector3();
    const localOffset = FOOT_POINT_OFFSETS[point.endsWith("Heel") ? "heel" : "tip"];
    const side = point.startsWith("left") ? "left" : "right";
    try {
      root.position.set(requestedPosition.x, requestedPosition.y ?? 0, requestedPosition.z);
      root.rotation.y = THREE.MathUtils.degToRad(requestedPosition.facing ?? 0);
      resetToBasePose();
      const scriptedPose = clampMotionPose(requestedPose);
      const hip = rig.getObjectByName(`thigh_${side[0]}`);
      const knee = rig.getObjectByName(`calf_${side[0]}`);
      const footBone = rig.getObjectByName(`foot_${side[0]}`);
      const direction = side === "left" ? -1 : 1;
      if (hip) {
        hip.rotation.x += THREE.MathUtils.degToRad(scriptedPose[`${side}HipSwing`]);
        hip.rotation.z += direction * THREE.MathUtils.degToRad(scriptedPose[`${side}LegOutward`]);
      }
      if (knee) knee.rotation.x += THREE.MathUtils.degToRad(scriptedPose[`${side}KneeBend`]);
      if (footBone) footBone.rotation.x += THREE.MathUtils.degToRad(scriptedPose[`${side}FootBend`]);
      root.updateWorldMatrix(true, true);
      foot.localToWorld(worldPoint.set(...localOffset));
      return worldPoint.clone();
    } finally {
      for (const entry of savedBones) {
        entry.node.position.copy(entry.position);
        entry.node.quaternion.copy(entry.quaternion);
        entry.node.scale.copy(entry.scale);
      }
      root.position.copy(savedPosition);
      root.rotation.copy(savedRotation);
      root.updateWorldMatrix(true, true);
    }
  }, [basePose, resetToBasePose]);
  useEffect(() => {
    if (!footAnchorRegistry) return undefined;
    footAnchorRegistry.current.set(dancer.id, measureFootPoint);
    return () => {
      if (footAnchorRegistry.current.get(dancer.id) === measureFootPoint) {
        footAnchorRegistry.current.delete(dancer.id);
      }
    };
  }, [dancer.id, footAnchorRegistry, measureFootPoint]);
  const hasKeyframedPosition = customMotion?.keyframes?.some((frame) =>
    frame.positions?.some((position) => position.id === dancer.id)
  ) ?? false;
  const disposeModel = useCallback(() => {
    for (const action of Object.values(actions)) action.stop();
    mixer.uncacheRoot(model);
    model.traverse((node) => {
      if (!node.isMesh) return;
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        material.dispose();
      }
    });
  }, [actions, mixer, model]);
  const registerGroup = useCallback((node) => {
    group.current = node;
    if (node) groupRegistry.current.set(dancer.id, node);
    else groupRegistry.current.delete(dancer.id);
  }, [dancer.id, groupRegistry]);

  useEffect(() => {
    const pending = pendingDispose.current;
    if (pending?.disposeModel === disposeModel) {
      window.clearTimeout(pending.timer);
      pendingDispose.current = null;
    }
    return () => {
      for (const action of Object.values(actions)) action.stop();
      activeAction.current = null;
      const timer = window.setTimeout(() => {
        disposeModel();
        if (pendingDispose.current?.timer === timer) pendingDispose.current = null;
      }, 0);
      pendingDispose.current = { disposeModel, timer };
    };
  }, [actions, disposeModel]);

  useEffect(() => {
    if (!useBasePose) return;
    for (const action of Object.values(actions)) action.stop();
    activeAction.current = null;
    resetToBasePose();
  }, [actions, resetToBasePose, useBasePose]);

  useFrame((_, delta) => {
    if (!group.current) return;
    if (!initialized.current) {
      group.current.position.set(place.x, place.y ?? 0, place.z);
      group.current.rotation.y = THREE.MathUtils.degToRad(place.facing);
      initialized.current = true;
    }
    const current = group.current;
    const clock = animationClock.current;
    const progress = isPlaying
      ? THREE.MathUtils.clamp((performance.now() - clock.startedAt) / clock.duration, 0, 1)
      : editorProgress;
    if (isPlaying && hasKeyframedPosition) {
      const position = motionPositionAt(customMotion, dancer.id, place, progress);
      current.position.set(position.x, position.y ?? 0, position.z);
      current.rotation.y = THREE.MathUtils.degToRad(position.facing);
    } else if (dragging.current) {
      current.position.set(place.x, place.y ?? 0, place.z);
      current.rotation.y = THREE.MathUtils.degToRad(place.facing);
    } else {
      current.position.set(place.x, place.y ?? 0, place.z);
      current.rotation.y = THREE.MathUtils.degToRad(place.facing);
    }

    const moving = isPlaying;
    const scriptedPose = clampMotionPose(
      selected && !isPlaying
        ? editorPose
        : motionPoseAt(customMotion, dancerIndex, progress),
    );
    if (useBasePose) {
      if (activeAction.current) {
        activeAction.current.stop();
        activeAction.current = null;
      }
      resetToBasePose();
    } else {
      const clipName = !moving
        ? "Idle_Loop"
        : gait === "skip"
          ? "Jog_Fwd_Loop"
          : gait === "grapevine"
            ? "Dance_Loop"
            : "Walk_Loop";
      const nextAction = actions[clipName] ?? actions.Idle_Loop;
      if (nextAction && activeAction.current !== nextAction) {
        if (activeAction.current) activeAction.current.crossFadeTo(nextAction, 0.25, false);
        nextAction.reset().setEffectiveWeight(1).fadeIn(0.25).play();
        activeAction.current = nextAction;
      }
      mixer.update(delta);
    }
    for (const [hand, side, armRef, forearmRef] of [
      ["left", -1, "upperarm_l", "lowerarm_l"],
      ["right", 1, "upperarm_r", "lowerarm_r"],
    ]) {
      const partner = handTargets[hand]
        ? groupRegistry.current.get(handTargets[hand])
        : null;
      const held = Boolean(partner && current);
      const holdAngle = held ? holdAngleToPartner(current, partner, hand) : 0;
      const position = held ? 1.12 : pose[hand] === "raised" ? 2.75 : pose[hand] === "out" ? 1.42 : 0.2;
      const direction = hand === "left" ? -1 : 1;
      const upperArm = bodyRig.current?.getObjectByName(armRef);
      const forearm = bodyRig.current?.getObjectByName(forearmRef);
      const offset = armOffsets.current[hand];
      offset.z = THREE.MathUtils.damp(offset.z, side * position, 9, delta);
      offset.y = dampAngle(offset.y, held ? holdAngle : 0, 9, delta);
      offset.elbow = THREE.MathUtils.damp(
        offset.elbow,
        held ? -side * 0.35 : side * 0.08,
        9,
        delta,
      );
      if (upperArm) {
        upperArm.rotation.z += offset.z - direction * THREE.MathUtils.degToRad(scriptedPose[`${hand}ArmLift`]);
        upperArm.rotation.x -= THREE.MathUtils.degToRad(scriptedPose[`${hand}ArmSwing`]);
        upperArm.rotation.y += offset.y;
      }
      if (forearm) {
        forearm.rotation.z += offset.elbow - direction * THREE.MathUtils.degToRad(scriptedPose[`${hand}ElbowBend`]);
      }
      const handBone = bodyRig.current?.getObjectByName(`hand_${hand === "left" ? "l" : "r"}`);
      if (handBone) handBone.rotation.x += THREE.MathUtils.degToRad(scriptedPose[`${hand}HandBend`]);
    }
    for (const [side, direction, hipName, kneeName] of [
      ["left", -1, "thigh_l", "calf_l"],
      ["right", 1, "thigh_r", "calf_r"],
    ]) {
      const hip = bodyRig.current?.getObjectByName(hipName);
      const knee = bodyRig.current?.getObjectByName(kneeName);
      if (hip) hip.rotation.x += THREE.MathUtils.degToRad(scriptedPose[`${side}HipSwing`]);
      if (hip) hip.rotation.z += direction * THREE.MathUtils.degToRad(scriptedPose[`${side}LegOutward`]);
      if (knee) knee.rotation.x += THREE.MathUtils.degToRad(scriptedPose[`${side}KneeBend`]);
      const foot = bodyRig.current?.getObjectByName(`foot_${side === "left" ? "l" : "r"}`);
      if (foot) foot.rotation.x += THREE.MathUtils.degToRad(scriptedPose[`${side}FootBend`]);
    }
    const spine = bodyRig.current?.getObjectByName("spine_01");
    const head = bodyRig.current?.getObjectByName("Head");
    if (spine) {
      spine.rotation.x += THREE.MathUtils.degToRad(scriptedPose.torsoLean);
      spine.rotation.y += THREE.MathUtils.degToRad(scriptedPose.torsoTwist);
    }
    if (head) head.rotation.x += THREE.MathUtils.degToRad(scriptedPose.headTilt);
    if (handledGroundRequest.current !== groundRequestId) {
      handledGroundRequest.current = groundRequestId;
      if (selected && !isPlaying && bodyRig.current) {
        onGround(dancer.id, getYPositionForFloor(group.current, bodyRig.current, FLOOR_LEVEL));
      }
    }
    if (dragging.current) invalidate();
  });

  const moveOnFloor = (event) => {
    if (!dragging.current) return;
    event.ray.intersectPlane(plane, target);
    onMove(dancer.id, {
      x: THREE.MathUtils.clamp(target.x, -3.8, 3.8),
      z: THREE.MathUtils.clamp(target.z, -2.7, 2.7),
    });
  };
  const pointerProps = {
    onPointerOver: (event) => {
      event.stopPropagation();
      document.body.style.cursor = "grab";
    },
    onPointerOut: () => { document.body.style.cursor = "auto"; },
    onPointerDown: (event) => {
      event.stopPropagation();
      dragging.current = true;
      event.target.setPointerCapture?.(event.pointerId);
      onSelect(dancer.id);
      document.body.style.cursor = "grabbing";
    },
    onPointerMove: moveOnFloor,
    onPointerUp: (event) => {
      event.stopPropagation();
      dragging.current = false;
      event.target.releasePointerCapture?.(event.pointerId);
      document.body.style.cursor = "auto";
    },
  };

  return (
    <group ref={registerGroup}>
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]} receiveShadow={false}>
          <ringGeometry args={[0.5, 0.55, 40]} />
          <meshBasicMaterial color="#31493e" />
        </mesh>
      )}
      <group {...pointerProps}>
        <group
          ref={bodyRig}
          scale={dancerAppearance(dancer).stature}
          onClick={(event) => {
            event.stopPropagation();
            onSelect(dancer.id);
          }}
        >
          <primitive object={model} />
          {selected && (
            <>
              <FootPointIndicator bodyRig={bodyRig} footName="foot_l" point="heel" color="#bd5b55"
                onUpdate={(point) => onFootPointUpdate("leftHeel", point)} />
              <FootPointIndicator bodyRig={bodyRig} footName="foot_l" point="tip" color="#d88960"
                onUpdate={(point) => onFootPointUpdate("leftTip", point)} />
              <FootPointIndicator bodyRig={bodyRig} footName="foot_r" point="heel" color="#4d709f"
                onUpdate={(point) => onFootPointUpdate("rightHeel", point)} />
              <FootPointIndicator bodyRig={bodyRig} footName="foot_r" point="tip" color="#6d9ac3"
                onUpdate={(point) => onFootPointUpdate("rightTip", point)} />
            </>
          )}
        </group>
      </group>
    </group>
  );
}

function App() {
  const initial = useMemo(loadDances, []);
  const savedMovesInitial = useMemo(loadSavedMoves, []);
  const [dances, setDances] = useState(initial.dances);
  const [savedMoves, setSavedMoves] = useState(savedMovesInitial.moves);
  const [danceId, setDanceId] = useState(initial.dances[0].id);
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedDancerId, setSelectedDancerId] = useState(null);
  const [filter, setFilter] = useState("all");
  const [isPlaying, setIsPlaying] = useState(false);
  const [useBasePose, setUseBasePose] = useState(true);
  const [groundRequestId, setGroundRequestId] = useState(0);
  const [tempo, setTempo] = useState(120);
  const [partnerId, setPartnerId] = useState("");
  const [linkHand, setLinkHand] = useState("right");
  const [partnerHand, setPartnerHand] = useState("left");
  const [saveStatus, setSaveStatus] = useState("Saved on this device");
  const [toast, setToast] = useState(initial.error ?? savedMovesInitial.error ?? "");
  const [figureName, setFigureName] = useState("");
  const [figurePreset, setFigurePreset] = useState(0);
  const [figureCounts, setFigureCounts] = useState(8);
  const [figureNote, setFigureNote] = useState("");
  const [selectedKeyframeId, setSelectedKeyframeId] = useState(1);
  const [draftPose, setDraftPose] = useState({ ...MOTION_DEFAULTS });
  const [draftPositions, setDraftPositions] = useState([]);
  const [controlInputDrafts, setControlInputDrafts] = useState({});
  const [previewControl, setPreviewControl] = useState({ type: "motion", key: "leftArmLift" });
  const [footPoints, setFootPoints] = useState({});
  const [newMoveName, setNewMoveName] = useState("");
  const [selectedMoveId, setSelectedMoveId] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newStyle, setNewStyle] = useState(STYLES[0]);
  const figureDialog = useRef(null);
  const danceDialog = useRef(null);
  const toastTimer = useRef(null);
  const animationClock = useRef({ startedAt: 0, duration: 1 });
  const footAnchorRegistry = useRef(new Map());

  const dance = dances.find((item) => item.id === danceId) ?? dances[0];
  const activeFigure = dance.figures[Math.min(stepIndex, dance.figures.length - 1)];
  const selectedDancer = dance.dancers.find((item) => item.id === selectedDancerId);
  const selectedDancerIndex = dance.dancers.findIndex((item) => item.id === selectedDancerId);
  const selectedPlacement = draftPositions.find((position) => position.id === selectedDancerId)
    ?? activeFigure.positions.find((position) => position.id === selectedDancerId);
  const dancerIdsKey = dance.dancers.map((dancer) => dancer.id).join("\0");
  const keyframeIds = (activeFigure.motion?.keyframes ?? [])
    .map((frame) => frame.id)
    .sort((a, b) => a - b);
  const insertedKeyframeId = selectedKeyframeId + 1;
  const canInsertKeyframe = insertedKeyframeId <= MAX_KEYFRAME_ID &&
    !keyframeIds.some((id) => id >= MAX_KEYFRAME_ID);
  const keyframeSelectorIds = [...new Set([...keyframeIds, selectedKeyframeId])]
    .sort((a, b) => a - b);
  const selectedKeyframeIndex = keyframeSelectorIds.indexOf(selectedKeyframeId);
  const editorProgress = keyframeProgress(activeFigure.motion, selectedKeyframeId);
  const motionEditorKeyframes = keyframeSelectorIds.map((id) => {
    const frame = activeFigure.motion?.keyframes?.find((item) => item.id === id);
    const progress = keyframeProgress(activeFigure.motion, id);
    const fallbackPositions = figurePositionsAt(activeFigure, dance.dancers, progress);
    return {
      id,
      title: frame?.title ?? String(id),
      color: frame?.color ?? KEYFRAME_COLORS[(id - 1) % KEYFRAME_COLORS.length],
      pose: {
        ...MOTION_DEFAULTS,
        ...(frame?.poses?.[selectedDancerIndex]
          ?? motionPoseAt(activeFigure.motion, selectedDancerIndex, progress)),
      },
      position: frame?.positions?.find((item) => item.id === selectedDancerId)
        ?? fallbackPositions.find((item) => item.id === selectedDancerId)
        ?? { id: selectedDancerId, x: 0, y: 0, z: 0, facing: 0 },
    };
  });
  const previewFrame = motionEditorKeyframes.find((frame) => frame.id === selectedKeyframeId);
  const previewMotion = MOTION_CONTROLS.find((control) => control.key === previewControl.key);
  const previewPlacement = PLACEMENT_CONTROLS.find((control) => control.key === previewControl.key);
  const previewValue = previewControl.type === "motion"
    ? previewFrame?.pose[previewControl.key] ?? 0
    : previewFrame?.position?.[previewPlacement?.field] ?? 0;
  const otherDancers = dance.dancers.filter((item) => item.id !== selectedDancerId);
  const selectedPartner = otherDancers.find((item) => item.id === partnerId) ?? otherDancers[0];
  const selectedMove = savedMoves.find((move) => move.id === selectedMoveId);
  const activeHandholds = activeFigure.handholds ?? [];
  const selectedHandsLinked = selectedPartner && activeHandholds.some((hold) =>
    (hold.a === selectedDancerId && hold.aHand === linkHand &&
      hold.b === selectedPartner.id && hold.bHand === partnerHand) ||
    (hold.a === selectedPartner.id && hold.aHand === partnerHand &&
      hold.b === selectedDancerId && hold.bHand === linkHand)
  );

  const updateDance = useCallback((updater) => {
    setDances((current) => current.map((item) => {
      if (item.id !== danceId) return item;
      return typeof updater === "function" ? updater(item) : { ...item, ...updater };
    }));
  }, [danceId]);

  const announce = useCallback((message) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3200);
  }, []);

  const updateFootPoint = useCallback((key, point) => {
    setFootPoints((current) => {
      const previous = current[key];
      if (previous &&
        previous.x.toFixed(2) === point.x.toFixed(2) &&
        previous.y.toFixed(2) === point.y.toFixed(2) &&
        previous.z.toFixed(2) === point.z.toFixed(2)) {
        return current;
      }
      return { ...current, [key]: point };
    });
  }, []);

  const persistKeyframe = useCallback((keyframeId, pose, positions) => {
    if (selectedDancerIndex < 0) return;
    updateDance((current) => {
      const figureIndex = current.figures.findIndex((figure) => figure.id === activeFigure.id);
      if (figureIndex < 0) return current;
      const figure = current.figures[figureIndex];
      const keyframe = createMotionKeyframe(
        figure,
        current.dancers,
        keyframeId,
        selectedDancerIndex,
        pose,
        positions,
      );
      const keyframes = (figure.motion?.keyframes ?? [])
        .filter((frame) => frame.id !== keyframeId)
        .concat(keyframe)
        .sort((a, b) => a.id - b.id);
      return {
        ...current,
        figures: current.figures.map((item, index) => index === figureIndex
          ? { ...item, motion: { keyframes } }
          : item),
      };
    });
  }, [activeFigure.id, selectedDancerIndex, updateDance]);

  const persistCurrentKeyframe = useCallback((pose, positions) => {
    persistKeyframe(selectedKeyframeId, pose, positions);
  }, [persistKeyframe, selectedKeyframeId]);

  useEffect(() => {
    setSaveStatus("Saving…");
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dances));
      setSaveStatus("Saved on this device");
    } catch (error) {
      console.error("Could not save choreography:", error);
      setSaveStatus("Save failed");
    }
  }, [dances]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MOVE_STORAGE_KEY, JSON.stringify(savedMoves));
    } catch (error) {
      console.error("Could not save animation library:", error);
      setSaveStatus("Save failed");
    }
  }, [savedMoves]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);
  useEffect(() => setIsPlaying(false), [danceId]);
  useEffect(() => {
    setSelectedKeyframeId(1);
    setDraftPose({ ...MOTION_DEFAULTS });
    setControlInputDrafts({});
  }, [activeFigure.id]);
  useEffect(() => setControlInputDrafts({}), [selectedDancerId]);
  useEffect(() => {
    const keyframe = activeFigure.motion?.keyframes?.find((frame) => frame.id === selectedKeyframeId);
    const progress = keyframeProgress(activeFigure.motion, selectedKeyframeId);
    setDraftPose({
      ...MOTION_DEFAULTS,
      ...(keyframe?.poses?.[selectedDancerIndex]
        ?? motionPoseAt(activeFigure.motion, selectedDancerIndex, progress)),
    });
  }, [activeFigure.id, activeFigure.motion, selectedDancerIndex, selectedKeyframeId]);
  useEffect(() => {
    setDraftPositions(figurePositionsAt(
      activeFigure,
      dance.dancers,
      keyframeProgress(activeFigure.motion, selectedKeyframeId),
    ));
  }, [activeFigure.id, activeFigure.motion, selectedKeyframeId, dancerIdsKey]);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const duration = Math.max(0.1, (activeFigure.counts || 4) * 60 / tempo) * 1000;
    const timer = window.setTimeout(() => {
      setStepIndex((current) => {
        if (current >= dance.figures.length - 1) {
          setIsPlaying(false);
          return 0;
        }
        return current + 1;
      });
    }, duration);
    return () => window.clearTimeout(timer);
  }, [activeFigure.counts, dance.figures.length, isPlaying, stepIndex, tempo]);

  useEffect(() => {
    const clock = animationClock.current;
    if (!isPlaying) return undefined;
    const duration = Math.max(0.1, (activeFigure.counts || 4) * 60 / tempo) * 1000;
    clock.startedAt = performance.now();
    clock.duration = duration;
    return undefined;
  }, [activeFigure.counts, activeFigure.id, activeFigure.motion, isPlaying, selectedKeyframeId, tempo]);

  const updateCurrentPlacement = useCallback((dancerId, changes) => {
    const positionIndex = draftPositions.findIndex((position) => position.id === dancerId);
    let nextPositions = draftPositions;
    if (positionIndex >= 0) {
      nextPositions = draftPositions.map((position, index) =>
        index === positionIndex ? { ...position, ...changes } : position
      );
    } else {
      const fallback = activeFigure.positions.find((position) => position.id === dancerId);
      if (fallback) nextPositions = [...draftPositions, { ...fallback, ...changes }];
    }
    setDraftPositions(nextPositions);
    persistCurrentKeyframe(draftPose, nextPositions);
  }, [activeFigure.positions, draftPose, draftPositions, persistCurrentKeyframe]);

  const changeDance = (nextId) => {
    setDanceId(nextId);
    setStepIndex(0);
    setSelectedDancerId(null);
  };

  const deleteChoreography = (id) => {
    if (dances.length <= 1) {
      announce("Keep at least one choreography in the library.");
      return;
    }
    const target = dances.find((item) => item.id === id);
    if (!target || !window.confirm(`Delete “${target.title}”? This cannot be undone.`)) return;
    const deletedIndex = dances.findIndex((item) => item.id === id);
    const remaining = dances.filter((item) => item.id !== id);
    setDances(remaining);
    if (id === danceId) {
      const replacement = remaining[Math.min(deletedIndex, remaining.length - 1)];
      setDanceId(replacement.id);
      setStepIndex(0);
      setSelectedDancerId(null);
    }
    announce(`Deleted “${target.title}”.`);
  };

  const openNewDance = () => {
    setNewTitle("");
    setNewStyle(STYLES[0]);
    danceDialog.current?.showModal();
  };

  const createChoreography = (event) => {
    event.preventDefault();
    const nextDance = makeStartingDance(newTitle.trim(), newStyle);
    setDances((current) => [...current, nextDance]);
    setDanceId(nextDance.id);
    setStepIndex(0);
    setSelectedDancerId(null);
    danceDialog.current?.close();
    setFilter("all");
    announce("Your new choreography is ready.");
  };

  const duplicateDance = () => {
    const copy = cloneDance(dance, `${dance.title} (copy)`);
    setDances((current) => [...current, copy]);
    setDanceId(copy.id);
    setStepIndex(0);
    setSelectedDancerId(null);
    announce("Choreography duplicated.");
  };

  const openFigureDialog = () => {
    const presets = FIGURES[dance.style];
    setFigurePreset(0);
    setFigureName(presets[0][0]);
    setFigureCounts(presets[0][1]);
    setFigureNote(presets[0][2]);
    figureDialog.current?.showModal();
  };

  const selectPreset = (value) => {
    const index = Number(value);
    setFigurePreset(index);
    if (index >= 0 && FIGURES[dance.style][index]) {
      const [name, counts, note] = FIGURES[dance.style][index];
      setFigureName(name);
      setFigureCounts(counts);
      setFigureNote(note);
    } else {
      setFigureName("");
      setFigureCounts(8);
      setFigureNote("");
    }
  };

  const addFigure = (event) => {
    event.preventDefault();
    const nextFigure = {
      id: makeId(),
      name: figureName.trim(),
      counts: Number(figureCounts),
      note: figureNote.trim(),
      gait: activeFigure.gait ?? "walk",
      poses: (activeFigure.poses ?? relaxedPoses(dance.dancers))
        .map((pose) => ({ ...pose })),
      handholds: (activeFigure.handholds ?? [])
        .map((hold) => ({ ...hold })),
      positions: (draftPositions.length ? draftPositions : activeFigure.positions)
        .map((position) => ({ ...position })),
      motion: activeFigure.motion
        ? { keyframes: activeFigure.motion.keyframes.map((frame) => ({
            ...frame,
            poses: frame.poses.map((pose) => ({ ...pose })),
            ...(frame.positions ? {
              positions: frame.positions.map((position) => ({ ...position })),
            } : {}),
          })) }
        : undefined,
    };
    updateDance((current) => ({
      ...current,
      figures: [...current.figures.slice(0, stepIndex + 1), nextFigure],
    }));
    setStepIndex(stepIndex + 1);
    figureDialog.current?.close();
    setIsPlaying(false);
    announce(`${nextFigure.name} added to the sequence.`);
  };

  const addMotionKeyframe = () => {
    if (!canInsertKeyframe) return;
    const currentFrame = createMotionKeyframe(
      activeFigure,
      dance.dancers,
      selectedKeyframeId,
      selectedDancerIndex,
      draftPose,
      draftPositions,
    );
    const nextFrame = {
      ...currentFrame,
      id: insertedKeyframeId,
      title: String(insertedKeyframeId),
      color: KEYFRAME_COLORS[(insertedKeyframeId - 1) % KEYFRAME_COLORS.length],
    };
    updateDance((current) => {
      const figureIndex = current.figures.findIndex((figure) => figure.id === activeFigure.id);
      if (figureIndex < 0) return current;
      const figure = current.figures[figureIndex];
      const keyframes = (figure.motion?.keyframes ?? [])
        .filter((frame) => frame.id !== selectedKeyframeId)
        .map((frame) => frame.id >= insertedKeyframeId
          ? { ...frame, id: frame.id + 1 }
          : frame)
        .concat(currentFrame, nextFrame)
        .sort((a, b) => a.id - b.id);
      return {
        ...current,
        figures: current.figures.map((item, index) => index === figureIndex
          ? { ...item, motion: { keyframes } }
          : item),
      };
    });
    setSelectedKeyframeId(insertedKeyframeId);
    if (selectedDancerIndex >= 0) {
      setDraftPose({ ...currentFrame.poses[selectedDancerIndex] });
    }
    setDraftPositions(currentFrame.positions);
  };

  const selectKeyframe = (keyframeId) => {
    const keyframe = activeFigure.motion?.keyframes?.find((frame) => frame.id === keyframeId);
    const progress = keyframeProgress(activeFigure.motion, keyframeId);
    setSelectedKeyframeId(keyframeId);
    setDraftPose({
      ...MOTION_DEFAULTS,
      ...(keyframe?.poses?.[selectedDancerIndex]
        ?? motionPoseAt(activeFigure.motion, selectedDancerIndex, progress)),
    });
    setDraftPositions(figurePositionsAt(
      activeFigure,
      dance.dancers,
      progress,
    ));
    requestAnimationFrame(() => {
      const wrapper = document.querySelector(".motion-spreadsheet-wrap");
      const column = [...(wrapper?.querySelectorAll("[data-keyframe-id]") ?? [])]
        .find((element) => element.dataset.keyframeId === String(keyframeId));
      if (column) centerMotionColumn(column);
    });
  };

  const updateKeyframeMetadata = (keyframeId, field, value) => {
    updateDance((current) => ({
      ...current,
      figures: current.figures.map((figure, index) => index === stepIndex
        ? {
            ...figure,
            motion: {
              ...(figure.motion ?? {}),
              keyframes: (figure.motion?.keyframes ?? []).map((frame) =>
                frame.id === keyframeId ? { ...frame, [field]: value } : frame
              ),
            },
          }
        : figure),
    }));
  };

  const removeMotionKeyframe = (keyframeId) => updateDance((current) => ({
    ...current,
    figures: current.figures.map((figure, index) => {
      if (index !== stepIndex) return figure;
      const keyframes = (figure.motion?.keyframes ?? []).filter((frame) => frame.id !== keyframeId);
      return { ...figure, motion: { keyframes } };
    }),
  }));

  const groundSelectedModel = (dancerId, requestedY) => {
    if (dancerId !== selectedDancerId) return;
    if (!Number.isFinite(requestedY)) {
      announce("Could not measure the model's lowest point.");
      return;
    }
    const roundedY = Number(requestedY.toFixed(Y_POSITION_CONTROL.precision));
    const y = THREE.MathUtils.clamp(
      roundedY,
      Y_POSITION_CONTROL.min,
      Y_POSITION_CONTROL.max,
    );
    updateCurrentPlacement(dancerId, { y });
    setControlInputDrafts((current) => {
      const next = { ...current };
      delete next[Y_POSITION_CONTROL.key];
      return next;
    });
    if (Math.abs(y - requestedY) > 0.0005) {
      announce("The required Y position is outside the available range; the value was clamped.");
      return;
    }
    announce(`Y position set to ${y.toFixed(Y_POSITION_CONTROL.precision)} m so the model rests on the floor.`);
  };

  const updateMotionControlAtKeyframe = (control, keyframeId, value) => {
    if (selectedDancerIndex < 0) return;
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) return;
    const nextValue = THREE.MathUtils.clamp(numericValue, control.min, control.max);
    updateDance((current) => {
      const figureIndex = current.figures.findIndex((figure) => figure.id === activeFigure.id);
      if (figureIndex < 0) return current;
      const figure = current.figures[figureIndex];
      const existingFrame = figure.motion?.keyframes?.find((frame) => frame.id === keyframeId);
      const progress = keyframeProgress(figure.motion, keyframeId);
      const currentPose = {
        ...MOTION_DEFAULTS,
        ...(existingFrame?.poses?.[selectedDancerIndex]
          ?? motionPoseAt(figure.motion, selectedDancerIndex, progress)),
      };
      const nextPose = { ...currentPose, [control.key]: nextValue };
      const positions = existingFrame?.positions
        ?? figurePositionsAt(figure, current.dancers, progress);
      const keyframe = createMotionKeyframe(
        figure,
        current.dancers,
        keyframeId,
        selectedDancerIndex,
        nextPose,
        positions,
      );
      const keyframes = (figure.motion?.keyframes ?? [])
        .filter((frame) => frame.id !== keyframeId)
        .concat(keyframe)
        .sort((a, b) => a.id - b.id);
      return {
        ...current,
        figures: current.figures.map((item, index) => index === figureIndex
          ? { ...item, motion: { keyframes } }
          : item),
      };
    });
    if (keyframeId === selectedKeyframeId) {
      const nextPose = { ...draftPose, [control.key]: nextValue };
      setDraftPose(nextPose);
    }
  };

  const updateDancerPositionAtKeyframe = (keyframeId, nextPosition) => {
    if (selectedDancerIndex < 0 || !selectedDancerId) return;
    updateDance((current) => {
      const figureIndex = current.figures.findIndex((figure) => figure.id === activeFigure.id);
      if (figureIndex < 0) return current;
      const figure = current.figures[figureIndex];
      const existingFrame = figure.motion?.keyframes?.find((frame) => frame.id === keyframeId);
      const progress = keyframeProgress(figure.motion, keyframeId);
      const currentPose = {
        ...MOTION_DEFAULTS,
        ...(existingFrame?.poses?.[selectedDancerIndex]
          ?? motionPoseAt(figure.motion, selectedDancerIndex, progress)),
      };
      const positions = (existingFrame?.positions
        ?? figurePositionsAt(figure, current.dancers, progress))
        .map((position) => position.id === selectedDancerId
          ? { ...position, ...nextPosition, id: selectedDancerId }
          : position);
      const keyframe = createMotionKeyframe(
        figure,
        current.dancers,
        keyframeId,
        selectedDancerIndex,
        currentPose,
        positions,
      );
      const keyframes = (figure.motion?.keyframes ?? [])
        .filter((frame) => frame.id !== keyframeId)
        .concat(keyframe)
        .sort((a, b) => a.id - b.id);
      return {
        ...current,
        figures: current.figures.map((item, index) => index === figureIndex
          ? { ...item, motion: { keyframes } }
          : item),
      };
    });
  };

  const anchorSelectedFootToPrevious = (point) => {
    if (selectedDancerIndex < 0 || !selectedDancerId || isPlaying) return;
    const frames = [...(activeFigure.motion?.keyframes ?? [])].sort((a, b) => a.id - b.id);
    const previousFrame = [...frames].reverse().find((frame) => frame.id < selectedKeyframeId);
    if (!previousFrame) {
      announce("Select a keyframe after the first one to anchor a foot point.");
      return;
    }
    const measureFootPoint = footAnchorRegistry.current.get(selectedDancerId);
    if (!measureFootPoint) {
      announce("The selected dancer is not ready to measure yet.");
      return;
    }
    const getFrameValues = (frame) => {
      const progress = keyframeProgress(activeFigure.motion, frame.id);
      return {
        pose: {
          ...MOTION_DEFAULTS,
          ...(frame.poses?.[selectedDancerIndex]
            ?? motionPoseAt(activeFigure.motion, selectedDancerIndex, progress)),
        },
        position: frame.positions?.find((item) => item.id === selectedDancerId)
          ?? figurePositionsAt(activeFigure, dance.dancers, progress)
            .find((item) => item.id === selectedDancerId)
          ?? { id: selectedDancerId, x: 0, y: 0, z: 0, facing: 0 },
      };
    };
    const currentValues = getFrameValues(
      frames.find((frame) => frame.id === selectedKeyframeId) ?? {
        id: selectedKeyframeId,
        poses: [draftPose],
        positions: draftPositions,
      },
    );
    const previousValues = getFrameValues(previousFrame);
    const currentPoint = measureFootPoint(point, currentValues.pose, currentValues.position);
    const previousPoint = measureFootPoint(point, previousValues.pose, previousValues.position);
    if (!currentPoint || !previousPoint) {
      announce("Could not measure the selected foot point.");
      return;
    }
    const nextPosition = {
      x: THREE.MathUtils.clamp(
        Number((currentValues.position.x + previousPoint.x - currentPoint.x).toFixed(1)),
        -3.8,
        3.8,
      ),
      y: THREE.MathUtils.clamp(
        Number((currentValues.position.y + previousPoint.y - currentPoint.y).toFixed(3)),
        Y_POSITION_CONTROL.min,
        Y_POSITION_CONTROL.max,
      ),
      z: THREE.MathUtils.clamp(
        Number((currentValues.position.z + previousPoint.z - currentPoint.z).toFixed(1)),
        -2.7,
        2.7,
      ),
      facing: currentValues.position.facing ?? 0,
    };
    updateDancerPositionAtKeyframe(selectedKeyframeId, nextPosition);
    setDraftPositions((current) => current.map((position) =>
      position.id === selectedDancerId ? { ...position, ...nextPosition } : position
    ));
    announce(`${point.replace(/([A-Z])/g, " $1").toLowerCase()} anchored to keyframe ${previousFrame.id}.`);
  };

  const alignSelectedFootToPreviousMotion = (point) => {
    if (selectedDancerIndex < 0 || !selectedDancerId || isPlaying) return;
    if (stepIndex <= 0) {
      announce("This is the first motion in the sequence.");
      return;
    }
    const measureFootPoint = footAnchorRegistry.current.get(selectedDancerId);
    const previousFigure = dance.figures[stepIndex - 1];
    if (!measureFootPoint || !previousFigure) {
      announce("The selected dancer is not ready to measure yet.");
      return;
    }
    const previousPosition = figurePositionsAt(previousFigure, dance.dancers, 1)
      .find((position) => position.id === selectedDancerId)
      ?? { id: selectedDancerId, x: 0, y: 0, z: 0, facing: 0 };
    const previousPose = motionPoseAt(previousFigure.motion, selectedDancerIndex, 1);
    const currentKeyframes = activeFigure.motion?.keyframes ?? [];
    const firstFrame = currentKeyframes[0];
    const currentPosition = firstFrame?.positions?.find((position) => position.id === selectedDancerId)
      ?? activeFigure.positions.find((position) => position.id === selectedDancerId)
      ?? { id: selectedDancerId, x: 0, y: 0, z: 0, facing: 0 };
    const currentPose = firstFrame?.poses?.[selectedDancerIndex]
      ?? motionPoseAt(activeFigure.motion, selectedDancerIndex, 0);
    const previousPoint = measureFootPoint(point, previousPose, previousPosition);
    const currentPoint = measureFootPoint(point, currentPose, currentPosition);
    if (!previousPoint || !currentPoint) {
      announce("Could not measure the selected foot point.");
      return;
    }
    const delta = {
      x: previousPoint.x - currentPoint.x,
      y: previousPoint.y - currentPoint.y,
      z: previousPoint.z - currentPoint.z,
    };
    updateDance((current) => ({
      ...current,
      figures: current.figures.map((figure, index) => {
        if (index !== stepIndex) return figure;
        const shiftPosition = (position) => position.id === selectedDancerId
          ? {
              ...position,
              x: THREE.MathUtils.clamp(position.x + delta.x, -3.8, 3.8),
              y: THREE.MathUtils.clamp((position.y ?? 0) + delta.y, Y_POSITION_CONTROL.min, Y_POSITION_CONTROL.max),
              z: THREE.MathUtils.clamp(position.z + delta.z, -2.7, 2.7),
            }
          : position;
        return {
          ...figure,
          positions: figure.positions.map(shiftPosition),
          ...(figure.motion ? {
            motion: {
              ...figure.motion,
              keyframes: figure.motion.keyframes.map((frame) => ({
                ...frame,
                positions: (frame.positions ?? figure.positions).map(shiftPosition),
              })),
            },
          } : {}),
        };
      }),
    }));
    setDraftPositions((current) => current.map(shiftPosition => shiftPosition.id === selectedDancerId
      ? {
          ...shiftPosition,
          x: THREE.MathUtils.clamp(shiftPosition.x + delta.x, -3.8, 3.8),
          y: THREE.MathUtils.clamp((shiftPosition.y ?? 0) + delta.y, Y_POSITION_CONTROL.min, Y_POSITION_CONTROL.max),
          z: THREE.MathUtils.clamp(shiftPosition.z + delta.z, -2.7, 2.7),
        }
      : shiftPosition));
    announce(`${point.replace(/([A-Z])/g, " $1").toLowerCase()} aligned to the previous motion.`);
  };

  const updatePlacementAtKeyframe = (control, keyframeId, value) => {
    if (selectedDancerIndex < 0 || !selectedDancerId) return;
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) return;
    const nextValue = THREE.MathUtils.clamp(
      Number(numericValue.toFixed(control.precision)),
      control.min,
      control.max,
    );
    updateDance((current) => {
      const figureIndex = current.figures.findIndex((figure) => figure.id === activeFigure.id);
      if (figureIndex < 0) return current;
      const figure = current.figures[figureIndex];
      const existingFrame = figure.motion?.keyframes?.find((frame) => frame.id === keyframeId);
      const progress = keyframeProgress(figure.motion, keyframeId);
      const currentPose = {
        ...MOTION_DEFAULTS,
        ...(existingFrame?.poses?.[selectedDancerIndex]
          ?? motionPoseAt(figure.motion, selectedDancerIndex, progress)),
      };
      const positions = (existingFrame?.positions
        ?? figurePositionsAt(figure, current.dancers, progress))
        .map((position) => position.id === selectedDancerId
          ? { ...position, [control.field]: nextValue }
          : position);
      const keyframe = createMotionKeyframe(
        figure,
        current.dancers,
        keyframeId,
        selectedDancerIndex,
        currentPose,
        positions,
      );
      const keyframes = (figure.motion?.keyframes ?? [])
        .filter((frame) => frame.id !== keyframeId)
        .concat(keyframe)
        .sort((a, b) => a.id - b.id);
      return {
        ...current,
        figures: current.figures.map((item, index) => index === figureIndex
          ? { ...item, motion: { keyframes } }
          : item),
      };
    });
  };

  const updatePreviewControl = (value) => {
    const control = previewControl.type === "motion" ? previewMotion : previewPlacement;
    if (!control) return;
    if (previewControl.type === "motion") {
      updateMotionControlAtKeyframe(control, selectedKeyframeId, value);
    } else {
      updatePlacementAtKeyframe(control, selectedKeyframeId, value);
    }
  };

  const commitMotionControlInput = (control, keyframeId) => {
    const inputKey = `${keyframeId}:${control.key}`;
    const rawValue = controlInputDrafts[inputKey];
    if (rawValue === undefined) return;
    const parsedValue = Number(rawValue);
    if (rawValue.trim() !== "" && Number.isFinite(parsedValue)) {
      const precision = control.precision ?? 0;
      updateMotionControlAtKeyframe(control, keyframeId, THREE.MathUtils.clamp(
        Number(parsedValue.toFixed(precision)),
        control.min,
        control.max,
      ));
    }
    setControlInputDrafts((current) => {
      const next = { ...current };
      delete next[inputKey];
      return next;
    });
  };

  const commitPlacementInputAtKeyframe = (control, keyframeId) => {
    const inputKey = `${keyframeId}:${control.key}`;
    const rawValue = controlInputDrafts[inputKey];
    if (rawValue === undefined) return;
    const parsedValue = Number(rawValue);
    if (rawValue.trim() !== "" && Number.isFinite(parsedValue)) {
      updatePlacementAtKeyframe(control, keyframeId, parsedValue);
    }
    setControlInputDrafts((current) => {
      const next = { ...current };
      delete next[inputKey];
      return next;
    });
  };

  const saveAnimation = () => {
    const name = newMoveName.trim();
    if (!name) {
      announce("Give this animation a name before saving it.");
      return;
    }
    const keyframes = activeFigure.motion?.keyframes ?? [];
    if (keyframes.length === 0) {
      announce("Add at least one keyframe before saving an animation.");
      return;
    }
    const firstFrame = keyframes[0];
    const firstFramePositions = figurePositionsAt(
      activeFigure,
      dance.dancers,
      keyframeProgress(activeFigure.motion, firstFrame.id),
    );
    const firstPositions = dance.dancers.map((dancer, index) =>
      firstFrame.positions?.find((position) => position.id === dancer.id)
      ?? firstFramePositions[index]
      ?? { id: dancer.id, x: 0, y: 0, z: 0, facing: 0 }
    );
    const move = {
      id: makeId(),
      name,
      counts: activeFigure.counts || 8,
      note: activeFigure.note ?? "",
      gait: activeFigure.gait ?? "walk",
      positionMode: "offset",
      keyframes: keyframes.map((frame) => ({
        id: frame.id,
        title: frame.title,
        color: frame.color,
        poses: dance.dancers.map((_, index) => {
          const { bounce: _legacyBounce, ...pose } = frame.poses[index] ?? {};
          return { ...MOTION_DEFAULTS, ...pose };
        }),
        positions: dance.dancers.map((dancer, index) => {
          const firstPosition = firstPositions[index];
          const framePosition = frame.positions?.find((position) => position.id === dancer.id)
            ?? firstPosition;
          const firstFacing = firstPosition.facing ?? 0;
          const frameFacing = framePosition.facing ?? firstFacing;
          return {
            id: dancer.id,
            x: (framePosition.x ?? 0) - (firstPosition.x ?? 0),
            y: (framePosition.y ?? 0) - (firstPosition.y ?? 0),
            z: (framePosition.z ?? 0) - (firstPosition.z ?? 0),
            facing: THREE.MathUtils.euclideanModulo(
              frameFacing - firstFacing + 180,
              360,
            ) - 180,
          };
        }),
      })),
    };
    setSavedMoves((current) => [...current, move]);
    setSelectedMoveId(move.id);
    setNewMoveName("");
    announce(`“${move.name}” saved to your animation library.`);
  };

  const updateMotionCounts = (value) => {
    const counts = THREE.MathUtils.clamp(Math.trunc(Number(value) || 1), 1, 128);
    if (selectedMoveId) {
      setSavedMoves((current) => current.map((move) =>
        move.id === selectedMoveId ? { ...move, counts } : move
      ));
      return;
    }
    updateDance((current) => ({
      ...current,
      figures: current.figures.map((figure, index) =>
        index === stepIndex ? { ...figure, counts } : figure
      ),
    }));
  };

  const insertSavedMove = () => {
    const move = savedMoves.find((item) => item.id === selectedMoveId);
    if (!move) return;
    if (move.keyframes.length === 0) {
      announce("This saved animation has no keyframes to insert.");
      return;
    }
    const basePositions = figurePositionsAt(activeFigure, dance.dancers, 1);
    const firstFrame = move.keyframes[0];
    const nextFigure = {
      id: makeId(),
      name: move.name,
      counts: move.counts,
      note: move.note,
      gait: move.gait,
      poses: (activeFigure.poses ?? relaxedPoses(dance.dancers)).map((pose) => ({ ...pose })),
      handholds: (activeFigure.handholds ?? []).map((hold) => ({ ...hold })),
      positions: (draftPositions.length ? draftPositions : activeFigure.positions)
        .map((position) => ({ ...position })),
      motion: {
        keyframes: move.keyframes.map((frame) => ({
          id: frame.id,
          title: frame.title,
          color: frame.color,
          poses: dance.dancers.map((_, index) => {
            const { bounce: _legacyBounce, ...pose } = frame.poses[index] ?? {};
            return { ...MOTION_DEFAULTS, ...pose };
          }),
          positions: dance.dancers.map((dancer, index) => {
            const base = basePositions.find((position) => position.id === dancer.id)
              ?? { id: dancer.id, x: 0, y: 0, z: 0, facing: 0 };
            const storedPosition = frame.positions?.find((position) => position.id === dancer.id);
            const firstStoredPosition = firstFrame.positions?.find((position) => position.id === dancer.id);
            const legacyBounce = Number(frame.poses[index]?.bounce ?? 0);
            if (move.positionMode === "offset" && storedPosition) {
              return {
                ...base,
                x: (base.x ?? 0) + (storedPosition.x ?? 0),
                y: (base.y ?? 0) + (storedPosition.y ?? 0),
                z: (base.z ?? 0) + (storedPosition.z ?? 0),
                facing: THREE.MathUtils.euclideanModulo(
                  (base.facing ?? 0) + (storedPosition.facing ?? 0),
                  360,
                ),
              };
            }
            return {
              ...base,
              y: Number.isFinite(storedPosition?.y)
                ? (base.y ?? 0) + storedPosition.y - (Number.isFinite(firstStoredPosition?.y) ? firstStoredPosition.y : storedPosition.y)
                : (base.y ?? 0) + (Number.isFinite(legacyBounce) ? legacyBounce / 100 : 0),
            };
          }),
        })),
      },
    };
    updateDance((current) => ({
      ...current,
      figures: [...current.figures.slice(0, stepIndex + 1), nextFigure],
    }));
    setStepIndex(stepIndex + 1);
    setIsPlaying(false);
    announce(`“${move.name}” added to the dance sequence.`);
  };

  const deleteSavedMove = () => {
    if (!selectedMoveId) return;
    setSavedMoves((current) => current.filter((move) => move.id !== selectedMoveId));
    setSelectedMoveId("");
    announce("Animation removed from your library.");
  };

  const addDancer = () => {
    const id = makeId();
    const newPosition = {
      id,
      x: Math.min(3.2, (dance.dancers.length - 3) * 0.42),
      y: 0,
      z: 0,
      facing: 0,
    };
    const nextDancer = {
      id,
      name: `Dancer ${dance.dancers.length + 1}`,
      role: "Dancer",
      color: COLORS[dance.dancers.length % COLORS.length],
      appearance: APPEARANCES[dance.dancers.length % APPEARANCES.length],
    };
    updateDance((current) => ({
      ...current,
      dancers: [...current.dancers, nextDancer],
      figures: current.figures.map((figure) => ({
        ...figure,
        poses: [
          ...(figure.poses ?? relaxedPoses(current.dancers)),
          { id, left: "relaxed", right: "relaxed" },
        ],
        positions: [...figure.positions, newPosition],
        motion: figure.motion
          ? { keyframes: figure.motion.keyframes.map((frame) => ({
              ...frame,
              poses: [...frame.poses, { ...MOTION_DEFAULTS }],
              positions: [
                ...(frame.positions ?? figure.positions).map((position) => ({ ...position })),
                { ...newPosition },
              ],
            })) }
          : undefined,
      })),
    }));
    setSelectedDancerId(id);
    announce("Dancer added to every formation.");
  };

  const removeDancer = () => {
    if (!selectedDancer || dance.dancers.length <= 2) {
      announce("Keep at least two dancers in a choreography.");
      return;
    }
    const removedDancerIndex = dance.dancers.findIndex((dancer) => dancer.id === selectedDancerId);
    updateDance((current) => ({
      ...current,
      dancers: current.dancers.filter((dancer) => dancer.id !== selectedDancerId),
      figures: current.figures.map((figure) => ({
        ...figure,
        poses: (figure.poses ?? []).filter((pose) => pose.id !== selectedDancerId),
        handholds: (figure.handholds ?? []).filter((hold) =>
          hold.a !== selectedDancerId && hold.b !== selectedDancerId
        ),
        positions: figure.positions.filter((position) => position.id !== selectedDancerId),
        motion: figure.motion
          ? { keyframes: figure.motion.keyframes.map((frame) => ({
              ...frame,
              poses: frame.poses.filter((_, index) => index !== removedDancerIndex),
              ...(frame.positions ? {
                positions: frame.positions.filter((position, index) =>
                  position.id ? position.id !== selectedDancerId : index !== removedDancerIndex
                ),
              } : {}),
            })) }
          : undefined,
      })),
    }));
    setSelectedDancerId(null);
    announce(`${selectedDancer.name} removed from the choreography.`);
  };

  const updateDancer = (key, value) => updateDance((current) => ({
    ...current,
    dancers: current.dancers.map((dancer) =>
      dancer.id === selectedDancerId ? { ...dancer, [key]: value } : dancer
    ),
  }));

  const toggleHandhold = () => {
    const partner = selectedPartner;
    if (!selectedDancer || !partner || partner.id === selectedDancer.id) return;
    const link = {
      a: selectedDancer.id,
      aHand: linkHand,
      b: partner.id,
      bHand: partnerHand,
    };
    updateDance((current) => ({
      ...current,
      figures: current.figures.map((figure, index) => {
        if (index !== stepIndex) return figure;
        const existing = figure.handholds ?? [];
        const isSameHold = (hold) =>
          (hold.a === link.a && hold.aHand === link.aHand &&
            hold.b === link.b && hold.bHand === link.bHand) ||
          (hold.a === link.b && hold.aHand === link.bHand &&
            hold.b === link.a && hold.bHand === link.aHand);
        if (existing.some(isSameHold)) {
          return { ...figure, handholds: existing.filter((hold) => !isSameHold(hold)) };
        }
        const usesEitherHand = (hold, dancerId, hand) =>
          (hold.a === dancerId && hold.aHand === hand) ||
          (hold.b === dancerId && hold.bHand === hand);
        const available = existing.filter((hold) =>
          !usesEitherHand(hold, link.a, link.aHand) &&
          !usesEitherHand(hold, link.b, link.bHand)
        );
        return { ...figure, handholds: [...available, link] };
      }),
    }));
    announce(selectedHandsLinked ? "Hands released." : "Dancers are holding hands.");
  };

  const releaseHandhold = (released) => updateDance((current) => ({
    ...current,
    figures: current.figures.map((figure, index) => {
      if (index !== stepIndex) return figure;
      return {
        ...figure,
        handholds: (figure.handholds ?? []).filter((hold) =>
          !(
            (hold.a === released.a && hold.aHand === released.aHand &&
              hold.b === released.b && hold.bHand === released.bHand) ||
            (hold.a === released.b && hold.aHand === released.bHand &&
              hold.b === released.a && hold.bHand === released.aHand)
          )
        ),
      };
    }),
  }));

  const setGait = (value) => updateDance((current) => ({
    ...current,
    figures: current.figures.map((figure, index) =>
      index === stepIndex ? { ...figure, gait: value } : figure
    ),
  }));

  const moveFigure = (index, direction) => {
    const destination = index + direction;
    if (destination < 0 || destination >= dance.figures.length) return;
    updateDance((current) => {
      const figures = [...current.figures];
      [figures[index], figures[destination]] = [figures[destination], figures[index]];
      return { ...current, figures };
    });
    setStepIndex(destination);
    setIsPlaying(false);
  };

  const removeFigure = (index) => {
    if (dance.figures.length <= 1) {
      announce("A choreography needs at least one formation.");
      return;
    }
    updateDance((current) => ({
      ...current,
      figures: current.figures.filter((_, figureIndex) => figureIndex !== index),
    }));
    setStepIndex(Math.min(index, dance.figures.length - 2));
    setIsPlaying(false);
  };

  const resetFormation = () => {
    const places = homePlaces(dance.dancers);
    setDraftPositions(places);
    updateDance((current) => ({
      ...current,
      figures: current.figures.map((figure, index) => index === stepIndex
        ? { ...figure, positions: places }
        : figure),
    }));
    announce("Formation reset to home places.");
  };

  const filteredDances = dances.filter((item) => filter === "all" || item.style === filter);
  const visibleFigureIndex = Math.min(stepIndex, dance.figures.length - 1);

  return (
    <div className="studio">
      <header className="studio-header">
        <a className="wordmark" href="/" aria-label="Dance Studio home">
          <span className="wordmark-icon" aria-hidden="true">✳</span>
          <span>step<span className="wordmark-light">by</span>step</span>
        </a>
        <nav className="header-nav" aria-label="Main navigation">
          <a className="active" href="/">Studio</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <div className={`save-state ${saveStatus === "Save failed" ? "save-error" : ""}`}>
          <span className="save-dot"></span><span>{saveStatus}</span>
        </div>
      </header>

      <main>
        <section className="page-heading">
          <div>
            <p className="eyebrow">YOUR DANCE WORKSHOP</p>
            <h1>Make a little <em>magic.</em></h1>
            <p className="page-intro">Arrange your dancers, learn a figure, then string the whole dance together.</p>
          </div>
          <button className="button button-dark" type="button" onClick={openNewDance}>
            <span aria-hidden="true">＋</span> New choreography
          </button>
        </section>

        <div className="workbench">
          <aside className="library panel">
            <div className="panel-top">
              <div><p className="eyebrow">THE LIBRARY</p><h2>Choreographies</h2></div>
              <span className="count-pill">{String(dances.length).padStart(2, "0")}</span>
            </div>
            <label className="sr-only" htmlFor="style-filter">Filter by dance style</label>
            <select id="style-filter" className="style-filter" value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="all">Every dance style</option>
              {STYLES.map((style) => <option key={style}>{style}</option>)}
            </select>
            <div className="dance-list" aria-label="Saved choreographies">
              {filteredDances.map((item) => (
                <div
                  key={item.id}
                  className={`dance-card ${item.id === dance.id ? "selected" : ""}`}
                >
                  <button className="dance-card-select" type="button"
                    onClick={() => changeDance(item.id)}
                    aria-current={item.id === dance.id ? "true" : undefined}>
                    <span className={`dance-mark mark-${STYLES.indexOf(item.style)}`} aria-hidden="true">
                      {["✳", "❋", "✦", "❈"][STYLES.indexOf(item.style)]}
                    </span>
                    <span className="dance-card-copy">
                      <span className="dance-card-title">{item.title}</span>
                      <span className="dance-card-subtitle">{item.style} <span>·</span> {item.figures.length} figures</span>
                    </span>
                    <span className="dance-card-arrow" aria-hidden="true">↗</span>
                  </button>
                  <button className="dance-card-delete" type="button"
                    aria-label={`Delete ${item.title}`} title="Delete choreography"
                    onClick={() => deleteChoreography(item.id)}>×</button>
                </div>
              ))}
              {filteredDances.length === 0 && <p className="empty-library">No dances in this style yet.</p>}
            </div>
            <div className="library-note"><span className="note-icon" aria-hidden="true">✳</span><p>Your work is saved in this browser, ready whenever you return.</p></div>
          </aside>

          <section className="editor panel" aria-label="Choreography editor">
            <div className="editor-heading">
              <div className="title-fields">
                <label className="sr-only" htmlFor="dance-title">Choreography name</label>
                <input id="dance-title" className="dance-title" value={dance.title} maxLength={60}
                  onChange={(event) => updateDance({ title: event.target.value })} />
                <div className="meta-line">
                  <label className="sr-only" htmlFor="dance-style">Dance style</label>
                  <select id="dance-style" className="style-select" value={dance.style}
                    onChange={(event) => updateDance({ style: event.target.value })}>
                    {STYLES.map((style) => <option key={style}>{style}</option>)}
                  </select>
                  <span className="meta-dot">·</span><span>{dance.dancers.length} dancers</span>
                </div>
              </div>
              <button className="icon-button" type="button" aria-label="Duplicate choreography" title="Duplicate choreography" onClick={duplicateDance}>▢</button>
            </div>

            <div className="floor-toolbar">
              <div className="floor-toolbar-label">
                <span className="live-pill"><span></span> LIVE FLOOR</span>
                <span className="floor-hint">Drag a doll to move · drag empty floor to orbit</span>
              </div>
              <div className="floor-actions">
                <button className="text-button" type="button" onClick={addDancer}>＋ Add dancer</button>
                <button className="text-button" type="button" onClick={resetFormation}>Reset <span aria-hidden="true">↺</span></button>
              </div>
            </div>
            <div className="floor-wrap">
              <Floor dance={dance} figure={activeFigure} selectedId={selectedDancerId}
                onSelect={setSelectedDancerId} onMove={updateCurrentPlacement} isPlaying={isPlaying}
                animationClock={animationClock} editorPose={draftPose} editorPositions={draftPositions}
                editorProgress={editorProgress} groundRequestId={groundRequestId}
                onGround={groundSelectedModel} useBasePose={useBasePose}
                onFootPointUpdate={updateFootPoint}
                footAnchorRegistry={footAnchorRegistry} />
              <div className="floor-compass" aria-hidden="true"><span>↑</span><small>N</small></div>
              <div className="floor-caption"><span>3D DANCE FLOOR</span><span>SCROLL TO ZOOM</span></div>
            </div>
            <div className="foot-point-readout" aria-label="Selected dancer foot coordinates">
              {[
                ["leftHeel", "Left heel", "#bd5b55"],
                ["leftTip", "Left tip", "#d88960"],
                ["rightHeel", "Right heel", "#4d709f"],
                ["rightTip", "Right tip", "#6d9ac3"],
              ].map(([key, label, color]) => {
                const point = footPoints[key];
                return (
                  <div className="foot-point-readout-item" key={key}>
                    <span className="foot-point-swatch" style={{ backgroundColor: color }} />
                    <span>{label}</span>
                    <strong>{point
                      ? `X ${point.x.toFixed(2)} · Y ${point.y.toFixed(2)} · Z ${point.z.toFixed(2)}`
                      : "Waiting for preview"}</strong>
                  </div>
                );
              })}
            </div>
            <div className="dancer-chips" aria-label="Select a dancer">
              {dance.dancers.map((dancer, index) => (
                <button type="button" key={dancer.id}
                  className={`dancer-chip ${selectedDancerId === dancer.id ? "selected" : ""}`}
                  onClick={() => setSelectedDancerId(dancer.id)}>
                  <span style={{ "--dancer-color": dancer.color }}>{String(index + 1).padStart(2, "0")}</span>
                  {dancer.name}
                </button>
              ))}
            </div>

            <div className="timeline-heading">
              <div><p className="eyebrow">THE SEQUENCE</p><h2>Build your dance</h2></div>
              <button className="button button-outline" type="button" onClick={openFigureDialog}>
                <span aria-hidden="true">＋</span> Add a figure
              </button>
            </div>
            <ol className="figure-list" aria-label="Choreography sequence">
              {dance.figures.map((figure, index) => (
                <li key={figure.id} className={`figure-row ${index === visibleFigureIndex ? "active" : ""}`}>
                  <button className="figure-select" type="button" onClick={() => { setStepIndex(index); setIsPlaying(false); }}>
                    <span className="figure-number">{String(index + 1).padStart(2, "0")}</span>
                    <span className="figure-copy">
                      <span className="figure-name">{figure.name}</span>
                      <span className="figure-meta">{figure.counts ? `${figure.counts} counts` : "Starting formation"} · {figure.gait ?? "walk"}{figure.note ? ` · ${figure.note}` : ""}</span>
                    </span>
                    <span className="figure-chevron" aria-hidden="true">→</span>
                  </button>
                  <div className="figure-tools">
                    <button type="button" aria-label={`Move ${figure.name} up`} title="Move up" disabled={index === 0} onClick={() => moveFigure(index, -1)}>↑</button>
                    <button type="button" aria-label={`Move ${figure.name} down`} title="Move down" disabled={index === dance.figures.length - 1} onClick={() => moveFigure(index, 1)}>↓</button>
                    <button type="button" aria-label={`Remove ${figure.name}`} title="Remove figure" disabled={dance.figures.length === 1} onClick={() => removeFigure(index)}>×</button>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <aside className="inspector panel">
            <div className="panel-top inspector-title">
              <div><p className="eyebrow">ON THE FLOOR</p><h2>Dancer details</h2></div>
              {selectedDancer && <span className="selected-swatch" style={{ backgroundColor: selectedDancer.color }} aria-hidden="true"></span>}
            </div>
            {selectedDancer ? (
              <div className="dancer-fields">
                <label htmlFor="dancer-name">Dancer name</label>
                <input id="dancer-name" value={selectedDancer.name} maxLength={30}
                  onChange={(event) => updateDancer("name", event.target.value)} />
                <label htmlFor="dancer-role">Role or place</label>
                <input id="dancer-role" value={selectedDancer.role} maxLength={30}
                  onChange={(event) => updateDancer("role", event.target.value)} />
                <label htmlFor="dancer-color">Doll color</label>
                <div className="color-control">
                  <input id="dancer-color" type="color" value={selectedDancer.color}
                    onChange={(event) => updateDancer("color", event.target.value)} />
                  <span>{selectedDancer.color.toUpperCase()}</span>
                </div>
                <div className="movement-section handhold-section">
                  <p className="eyebrow">HANDHOLDS</p>
                  <label htmlFor="link-partner">Join hands with</label>
                  <select id="link-partner" value={selectedPartner?.id ?? ""}
                    onChange={(event) => setPartnerId(event.target.value)} disabled={!otherDancers.length}>
                    {otherDancers.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                  </select>
                  <div className="hand-side-grid">
                    <label htmlFor="link-hand">This hand</label>
                    <select id="link-hand" value={linkHand} onChange={(event) => setLinkHand(event.target.value)}>
                      <option value="left">Left</option><option value="right">Right</option>
                    </select>
                    <label htmlFor="partner-hand">Their hand</label>
                    <select id="partner-hand" value={partnerHand} onChange={(event) => setPartnerHand(event.target.value)}>
                      <option value="left">Left</option><option value="right">Right</option>
                    </select>
                  </div>
                  <button className="link-hands-button" type="button" disabled={!selectedPartner}
                    onClick={toggleHandhold}>
                    {selectedHandsLinked ? "Release these hands" : "＋ Join hands"}
                  </button>
                  {activeHandholds.filter((hold) =>
                    hold.a === selectedDancerId || hold.b === selectedDancerId
                  ).map((hold) => {
                    const isFirst = hold.a === selectedDancerId;
                    const otherId = isFirst ? hold.b : hold.a;
                    const person = dance.dancers.find((item) => item.id === otherId);
                    return (
                      <div className="handhold-chip" key={`${hold.a}-${hold.aHand}-${hold.b}-${hold.bHand}`}>
                        <span>{isFirst ? hold.aHand : hold.bHand} ↔ {person?.name ?? "Dancer"}’s {isFirst ? hold.bHand : hold.aHand}</span>
                        <button type="button" aria-label={`Release hands with ${person?.name ?? "dancer"}`}
                          onClick={() => releaseHandhold(hold)}>×</button>
                      </div>
                    );
                  })}
                </div>
                <button className="remove-dancer" type="button" onClick={removeDancer}>Remove this dancer</button>
              </div>
            ) : (
              <p className="empty-selection">Choose a doll on the floor, or pick a dancer below it, to edit their details.</p>
            )}
            <div className="inspector-divider"></div>
            <details className="movement-section keyframe-editor" open>
              <summary className="keyframe-summary">
                <span><span className="eyebrow">CUSTOM MOTION</span><strong>Fine-tune animation</strong></span>
                <span className="keyframe-count">
                  {activeFigure.motion?.keyframes?.length ?? 0} frame{activeFigure.motion?.keyframes?.length === 1 ? "" : "s"}
                </span>
              </summary>
              <p className="movement-help">Edit a dancer’s pose and position in the grid. Changing a cell selects that keyframe for preview and saves it automatically; the dashed column adds the next keyframe after the selected one.</p>
              <div className="keyframe-selector">
                <label htmlFor="keyframe-selector">Select keyframe <strong>ID {selectedKeyframeId}</strong></label>
                <input id="keyframe-selector" className="range-input" type="range"
                  aria-label="Select keyframe by ID"
                  min="0" max={keyframeSelectorIds.length - 1} step="1"
                  value={selectedKeyframeIndex} disabled={isPlaying}
                  onChange={(event) => selectKeyframe(keyframeSelectorIds[Number(event.target.value)])} />
              </div>
              {selectedPlacement && (
                <section className="joint-control-group placement-control-group">
                  <h3>Figure position</h3>
                  <p className="movement-help">Position values are editable in the keyframe grid below.</p>
                  <button className="keyframe-set-button" type="button"
                    disabled={!selectedDancer || isPlaying}
                    onClick={() => setGroundRequestId((current) => current + 1)}>
                    Set Y position to floor
                  </button>
                  <div className="foot-anchor-buttons">
                    {[
                      ["leftHeel", "Keep left heel in place"],
                      ["rightHeel", "Keep right heel in place"],
                      ["leftTip", "Keep left tip in place"],
                      ["rightTip", "Keep right tip in place"],
                    ].map(([point, label]) => (
                      <button className="keyframe-set-button" type="button" key={point}
                        disabled={!selectedDancer || isPlaying || selectedKeyframeId <= Math.min(...keyframeSelectorIds)}
                        onClick={() => anchorSelectedFootToPrevious(point)}>
                        {label}
                      </button>
                    ))}
                  </div>
                  {stepIndex > 0 && (
                    <>
                      <h3>Align to previous motion</h3>
                      <p className="movement-help">Shift this motion so the selected foot starts where it ended in the previous motion.</p>
                      <div className="foot-anchor-buttons">
                        {[
                          ["leftHeel", "Align left heel"],
                          ["rightHeel", "Align right heel"],
                          ["leftTip", "Align left toe"],
                          ["rightTip", "Align right toe"],
                        ].map(([point, label]) => (
                          <button className="keyframe-set-button" type="button" key={`sequence-${point}`}
                            disabled={!selectedDancer || isPlaying}
                            onClick={() => alignSelectedFootToPreviousMotion(point)}>
                            {label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </section>
              )}
              <label className="motion-dancer-selector" htmlFor="motion-dancer-selector">
                Editing dancer
                <select id="motion-dancer-selector" value={selectedDancerId ?? ""}
                  onChange={(event) => setSelectedDancerId(event.target.value || null)}>
                  <option value="">Choose a dancer…</option>
                  {dance.dancers.map((dancer) => (
                    <option key={dancer.id} value={dancer.id}>{dancer.name}</option>
                  ))}
                </select>
              </label>
              <div className="motion-preview-control">
                <label htmlFor="motion-preview-slider">
                  Quick preview: {previewMotion?.label ?? previewPlacement?.label ?? "Control"}
                  <span>{previewValue}{previewMotion?.unit ?? previewPlacement?.unit ?? ""}</span>
                </label>
                <input id="motion-preview-slider" className="range-input" type="range"
                  min={previewMotion?.min ?? previewPlacement?.min}
                  max={previewMotion?.max ?? previewPlacement?.max}
                  step={previewMotion?.step ?? previewPlacement?.step ?? 1}
                  value={previewValue}
                  disabled={!selectedDancer || isPlaying}
                  onChange={(event) => updatePreviewControl(event.target.value)} />
              </div>
              <div className="motion-spreadsheet-wrap">
                <table className="motion-spreadsheet">
                  <thead>
                    <tr>
                      <th className="motion-label-cell" scope="col">Control</th>
                      {motionEditorKeyframes.map((frame) => (
                        <th key={frame.id}
                          className={`motion-keyframe-column-cell ${selectedKeyframeId === frame.id ? "selected-keyframe-column" : ""}`}
                          data-keyframe-id={frame.id}
                          scope="col"
                          style={{ "--keyframe-color": frame.color }}
                          onClick={() => selectKeyframe(frame.id)}>
                          <div className="motion-keyframe-header-wrap">
                            <input className="motion-keyframe-title" type="text" maxLength={24}
                              aria-label={`Title for keyframe ${frame.id}`}
                              value={frame.title}
                              disabled={isPlaying}
                              onFocus={() => selectKeyframe(frame.id)}
                              onChange={(event) => updateKeyframeMetadata(frame.id, "title", event.target.value)} />
                            <input className="motion-keyframe-color" type="color"
                              aria-label={`Color for keyframe ${frame.id}`}
                              value={frame.color}
                              disabled={isPlaying}
                              onChange={(event) => updateKeyframeMetadata(frame.id, "color", event.target.value)} />
                            <button
                              className={selectedKeyframeId === frame.id ? "motion-keyframe-header current" : "motion-keyframe-header"}
                              type="button"
                              disabled={isPlaying}
                              onClick={() => selectKeyframe(frame.id)}
                            >
                              #{frame.id}
                            </button>
                            {activeFigure.motion?.keyframes?.some((item) => item.id === frame.id) && (
                              <button className="motion-keyframe-remove" type="button"
                                aria-label={`Remove keyframe ${frame.id}`} disabled={isPlaying}
                                onClick={() => removeMotionKeyframe(frame.id)}>
                                ×
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                      <th scope="col">
                        <button className="motion-keyframe-header add" type="button"
                          disabled={isPlaying || !canInsertKeyframe}
                          onClick={addMotionKeyframe}>
                          ＋ #{insertedKeyframeId}
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { heading: "Figure position", controls: PLACEMENT_CONTROLS, type: "position" },
                      ...["Arms", "Hands", "Legs", "Feet", "Body"].map((group) => ({
                        heading: group,
                        controls: MOTION_CONTROLS.filter((control) => control.group === group),
                        type: "motion",
                      })),
                    ].flatMap((section) => [
                      <tr className="motion-group-row" key={`${section.heading}-heading`}>
                        <th className="motion-label-cell" scope="colgroup">{section.heading}</th>
                        {motionEditorKeyframes.map((frame) => (
                          <th
                            key={frame.id}
                            className={`motion-keyframe-column-cell ${selectedKeyframeId === frame.id ? "selected-keyframe-column" : ""}`}
                            style={{ "--keyframe-color": frame.color }}
                            aria-hidden="true"
                          />
                        ))}
                        <th aria-hidden="true" />
                      </tr>,
                      ...section.controls.map((control) => (
                        <tr key={control.key}>
                          <th className="motion-label-cell" scope="row">
                            {control.label} <small>{control.unit}</small>
                          </th>
                          {motionEditorKeyframes.map((frame) => {
                            const inputKey = `${frame.id}:${control.key}`;
                            const value = section.type === "motion"
                              ? frame.pose[control.key] ?? 0
                              : frame.position?.[control.field] ?? 0;
                            const displayedValue = controlInputDrafts[inputKey] ?? String(
                              control.precision === undefined
                                ? Math.round(value)
                                : Number(value.toFixed(control.precision))
                            );
                            return (
                              <td key={frame.id}
                                className={`motion-keyframe-column-cell ${selectedKeyframeId === frame.id ? "selected-keyframe-column" : ""}`}
                                data-keyframe-id={frame.id}
                                style={{ "--keyframe-color": frame.color }}>
                                <div className="motion-cell">
                                  <input className="joint-number" type="text" inputMode="decimal"
                                    aria-label={`${control.label}, keyframe ${frame.id} (${control.unit})`}
                                    data-frame-id={frame.id}
                                    onKeyDown={moveMotionCell}
                                    value={displayedValue}
                                    disabled={!selectedDancer || isPlaying}
                                    onFocus={() => {
                                      setPreviewControl({ type: section.type, key: control.key });
                                      selectKeyframe(frame.id);
                                    }}
                                    onChange={(event) => {
                                      const rawValue = event.target.value;
                                      if (rawValue !== "" && !/^-?\d*\.?\d*$/.test(rawValue)) return;
                                      setControlInputDrafts((current) => ({ ...current, [inputKey]: rawValue }));
                                      selectKeyframe(frame.id);
                                      const parsedValue = Number(rawValue);
                                      if (rawValue.trim() !== "" && Number.isFinite(parsedValue)) {
                                        const precision = control.precision ?? 0;
                                        const nextValue = Number(THREE.MathUtils.clamp(
                                          Number(parsedValue.toFixed(precision)),
                                          control.min,
                                          control.max,
                                        ).toFixed(precision));
                                        if (section.type === "motion") {
                                          updateMotionControlAtKeyframe(control, frame.id, nextValue);
                                        } else {
                                          updatePlacementAtKeyframe(control, frame.id, nextValue);
                                        }
                                      }
                                    }}
                                    onBlur={() => section.type === "motion"
                                      ? commitMotionControlInput(control, frame.id)
                                      : commitPlacementInputAtKeyframe(control, frame.id)} />
                                </div>
                              </td>
                            );
                          })}
                          <td className="motion-new-cell" aria-label={`Add ${control.label} to the next keyframe`}>
                            —
                          </td>
                        </tr>
                      )),
                    ])}
                  </tbody>
                </table>
              </div>
              <button className="keyframe-set-button" type="button"
                disabled={isPlaying || !canInsertKeyframe}
                onClick={addMotionKeyframe}>
                ＋ Add keyframe #{insertedKeyframeId}
              </button>
              <div className="animation-library">
                <p className="eyebrow">SAVED ANIMATION LIBRARY</p>
                <input aria-label="Animation name" value={newMoveName} maxLength={48}
                  placeholder="Name this move"
                  onChange={(event) => setNewMoveName(event.target.value)} />
                <label className="motion-counts-control" htmlFor="motion-counts">
                  Motion length
                  <span><input id="motion-counts" type="number" min="1" max="128"
                    value={(selectedMove?.counts ?? activeFigure.counts) || 8}
                    onChange={(event) => updateMotionCounts(event.target.value)} /> counts</span>
                </label>
                <button className="link-hands-button" type="button"
                  disabled={!activeFigure.motion?.keyframes?.length}
                  onClick={saveAnimation}>Save current motion</button>
                <select aria-label="Choose a saved animation" value={selectedMoveId}
                  onChange={(event) => setSelectedMoveId(event.target.value)}>
                  <option value="">Choose a saved move…</option>
                  {savedMoves.map((move) => (
                    <option key={move.id} value={move.id}>{move.name} · {move.counts} counts</option>
                  ))}
                </select>
                <div className="saved-move-actions">
                  <button className="link-hands-button" type="button" disabled={!selectedMoveId}
                    onClick={insertSavedMove}>Add to dance sequence</button>
                  <button className="keyframe-remove" type="button" aria-label="Delete saved animation"
                    title="Delete saved animation" disabled={!selectedMoveId}
                    onClick={deleteSavedMove}>×</button>
                </div>
                <p className="movement-help">Saved moves stay in this browser and can be added as figures to any dance.</p>
              </div>
            </details>
            <div className="inspector-divider"></div>
            <div className="movement-section footwork-section">
              <p className="eyebrow">FOOTWORK</p>
              <label className="animation-mode-toggle">
                <input type="checkbox" checked={useBasePose}
                  onChange={(event) => setUseBasePose(event.target.checked)} />
                Use base pose instead of animation loops
              </label>
              <p className="movement-help">Base pose resets the bones each frame before fine-tune offsets are applied.</p>
              <label htmlFor="figure-gait">Leg pattern for this figure</label>
              <select id="figure-gait" value={activeFigure.gait ?? "walk"} onChange={(event) => setGait(event.target.value)}>
                <option value="walk">Walk</option>
                <option value="skip">Skip</option>
                <option value="grapevine">Grapevine</option>
              </select>
              <p className="movement-help">
                {activeFigure.gait === "grapevine"
                  ? "Step sideways, cross one foot in front, step sideways, then close."
                  : activeFigure.gait === "skip"
                    ? "Use a light, bouncing skip as dancers travel to the next formation."
                    : "Alternate steps with a relaxed arm swing while moving between places."}
              </p>
            </div>
            <div className="inspector-divider"></div>
            <div className="teach-card">
              <p className="eyebrow">A TEACHING TIP</p>
              <p>{activeFigure.note || TIPS[dance.style]}</p>
            </div>
            <div className="inspector-divider"></div>
            <div className="playback">
              <div className="playback-label"><span className="eyebrow">WALK IT THROUGH</span><span>{String(visibleFigureIndex + 1).padStart(2, "0")} / {String(dance.figures.length).padStart(2, "0")}</span></div>
              <div className="playback-buttons">
                <button className="round-button" type="button" aria-label="Previous figure"
                  onClick={() => { setStepIndex((index) => Math.max(0, index - 1)); setIsPlaying(false); }}>←</button>
                <button className="play-button" type="button" aria-label={isPlaying ? "Pause choreography" : "Play choreography"}
                  onClick={() => setIsPlaying((playing) => !playing)}>{isPlaying ? "Ⅱ" : "▶"}</button>
                <button className="round-button" type="button" aria-label="Next figure"
                  onClick={() => { setStepIndex((index) => (index + 1) % dance.figures.length); setIsPlaying(false); }}>→</button>
              </div>
              <div className="tempo-control">
                <label htmlFor="tempo">Tempo <span>{tempo} BPM</span></label>
                <input id="tempo" type="range" min="60" max="180" step="4" value={tempo}
                  onChange={(event) => setTempo(Number(event.target.value))} />
              </div>
              <p className="current-instruction"><strong>{activeFigure.name}</strong><br />{activeFigure.counts ? `${activeFigure.counts} counts` : "Get ready to dance"}</p>
            </div>
          </aside>
        </div>
        <footer id="how-it-works" className="studio-footer">
          <span>Made for curious feet and happy sets.</span>
          <span>Dance, learn, repeat <span aria-hidden="true">✳</span></span>
        </footer>
      </main>
      {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}

      <dialog className="studio-dialog" ref={danceDialog}>
        <form onSubmit={createChoreography}>
          <button className="dialog-close" type="button" aria-label="Close" onClick={() => danceDialog.current?.close()}>×</button>
          <p className="eyebrow">A FRESH PAGE</p>
          <h2>Start a new dance</h2>
          <label htmlFor="new-dance-title">Give it a name</label>
          <input id="new-dance-title" value={newTitle} onChange={(event) => setNewTitle(event.target.value)}
            maxLength={60} placeholder="A dance to remember" required autoFocus />
          <label htmlFor="new-dance-style">Choose a dance style</label>
          <select id="new-dance-style" value={newStyle} onChange={(event) => setNewStyle(event.target.value)}>
            {STYLES.map((style) => <option key={style}>{style}</option>)}
          </select>
          <div className="dialog-actions">
            <button className="button button-outline" type="button" onClick={() => danceDialog.current?.close()}>Cancel</button>
            <button className="button button-dark" type="submit">Create dance</button>
          </div>
        </form>
      </dialog>

      <dialog className="studio-dialog" ref={figureDialog}>
        <form onSubmit={addFigure}>
          <button className="dialog-close" type="button" aria-label="Close" onClick={() => figureDialog.current?.close()}>×</button>
          <p className="eyebrow">ADD TO THE SEQUENCE</p>
          <h2>What happens next?</h2>
          <label htmlFor="figure-preset">Start with a named figure</label>
          <select id="figure-preset" value={figurePreset} onChange={(event) => selectPreset(event.target.value)}>
            {FIGURES[dance.style].map(([name], index) => <option key={`${name}-${index}`} value={index}>{name}</option>)}
            <option value={-1}>Write my own figure…</option>
          </select>
          <label htmlFor="figure-name">Figure name</label>
          <input id="figure-name" value={figureName} onChange={(event) => setFigureName(event.target.value)}
            maxLength={48} required />
          <label htmlFor="figure-count">Music counts</label>
          <select id="figure-count" value={figureCounts} onChange={(event) => setFigureCounts(Number(event.target.value))}>
            {[4, 8, 12, 16].map((count) => <option key={count} value={count}>{count} counts</option>)}
          </select>
          <label htmlFor="figure-note">Teaching note <span>(optional)</span></label>
          <textarea id="figure-note" rows="3" maxLength={180} value={figureNote}
            onChange={(event) => setFigureNote(event.target.value)} placeholder="A helpful reminder for your dancers"></textarea>
          <div className="dialog-actions">
            <button className="button button-outline" type="button" onClick={() => figureDialog.current?.close()}>Cancel</button>
            <button className="button button-dark" type="submit">Add figure</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

export default App;

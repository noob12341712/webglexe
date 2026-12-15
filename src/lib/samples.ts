import type { Scene } from "./fern";

const copper: Scene["solids"][0]["c"] = [0.88, 0.48, 0.24];
const cream: Scene["solids"][0]["c"] = [0.93, 0.89, 0.8];
const ink: Scene["solids"][0]["c"] = [0.22, 0.18, 0.14];
const moss: Scene["solids"][0]["c"] = [0.55, 0.62, 0.38];

export const samples: { id: string; blurb: string; file: string; scene: Scene }[] = [
  {
    id: "kiln",
    file: "kiln-yard.exe",
    blurb: "Still life. Three forms on a slab.",
    scene: {
      title: "Kiln Yard",
      clear: [0.07, 0.06, 0.05],
      camera: [4.2, 2.4, 6.2],
      look: [0, 0.4, 0],
      solids: [
        { kind: "box", p: [0, -0.55, 0], s: [6, 0.12, 6], c: ink, spin: 0 },
        { kind: "box", p: [-1.1, 0.35, 0.2], s: [0.9, 0.9, 0.9], c: copper, spin: 0.6 },
        { kind: "box", p: [0.7, 0.55, -0.4], s: [0.7, 1.3, 0.7], c: cream, spin: -0.35 },
        { kind: "sphere", p: [1.5, 0.45, 1.1], s: [0.55, 0.55, 0.55], c: moss, spin: 0.9 },
      ],
    },
  },
  {
    id: "lane",
    file: "copper-lane.exe",
    blurb: "A short colonnade.",
    scene: {
      title: "Copper Lane",
      clear: [0.09, 0.1, 0.12],
      camera: [0.2, 1.6, 7.5],
      look: [0, 0.8, -1],
      solids: [
        { kind: "box", p: [0, -0.05, -2], s: [4.2, 0.08, 10], c: [0.16, 0.15, 0.14], spin: 0 },
        ...[-3, -1, 1, 3].flatMap((z, i) => [
          {
            kind: "box" as const,
            p: [-1.3, 0.9, z] as [number, number, number],
            s: [0.28, 1.8, 0.28] as [number, number, number],
            c: i % 2 ? copper : cream,
            spin: 0,
          },
          {
            kind: "box" as const,
            p: [1.3, 0.9, z] as [number, number, number],
            s: [0.28, 1.8, 0.28] as [number, number, number],
            c: i % 2 ? cream : copper,
            spin: 0,
          },
        ]),
        { kind: "sphere", p: [0, 1.1, -1], s: [0.42, 0.42, 0.42], c: moss, spin: 1.1 },
      ],
    },
  },
  {
    id: "unity",
    file: "courtyard.exe",
    blurb: "Playable Unity-style courtyard. Walk and collect both gems.",
    scene: {
      title: "Courtyard",
      clear: [0.08, 0.09, 0.11],
      camera: [0, 2, 6],
      look: [0, 0.4, 0],
      play: { spawn: [0, 0.45, 3.2], yaw: 0 },
      solids: [
        { kind: "box", name: "Floor", p: [0, -0.1, 0], s: [10, 0.2, 10], c: ink, spin: 0 },
        { kind: "box", name: "Crate", p: [-1.5, 0.5, 0], s: [1, 1, 1], c: copper, spin: 0 },
        { kind: "box", name: "Pillar", p: [1.6, 1, -1], s: [0.5, 2, 0.5], c: cream, spin: 0 },
        { kind: "sphere", name: "Gem", p: [0, 0.45, -2], s: [0.4, 0.4, 0.4], c: moss, spin: 1.2, collect: true },
        { kind: "sphere", name: "GemB", p: [2.2, 0.4, 1.4], s: [0.35, 0.35, 0.35], c: [0.45, 0.55, 0.62], spin: -1.1, collect: true },
      ],
    },
  },
];

/** Synthetic Unity player header so the inspector can be tried without a real game. */
export function fakeUnityPlayer(): Uint8Array {
  const note =
    "MZ" +
    "\0".repeat(64) +
    "UnityPlayer.dll UnityEngine 2021.3.16f1 GameAssembly.dll Il2Cpp globalgamemanagers level0 scene Courtyard";
  return new TextEncoder().encode(note);
}

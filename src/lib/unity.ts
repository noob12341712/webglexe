import type { Scene, Solid, Vec3 } from "./fern";

export type UnityBuild = {
  version: string | null;
  backend: "Mono" | "IL2CPP" | "Unknown";
  player: boolean;
  hints: string[];
};

const VERSION = /(?:Unity )?(20\d{2}|5)\.\d+\.\d+(?:[a-z]\d+|\.\d+)?/g;

export function scanUnity(bytes: Uint8Array): UnityBuild | null {
  const text = latin1(bytes);
  const player =
    text.includes("UnityPlayer") ||
    text.includes("UnityEngine") ||
    text.includes("globalgamemanagers") ||
    text.includes("GameAssembly");
  if (!player && !text.includes("m_Name:") && !text.includes("!u!")) return null;
  const versions = text.match(VERSION);
  const backend: UnityBuild["backend"] = text.includes("GameAssembly") || text.includes("Il2Cpp")
    ? "IL2CPP"
    : text.includes("mono") || text.includes("mscorlib")
      ? "Mono"
      : "Unknown";
  const hints = uniqueStrings(text)
    .filter((s) => /level|scene|map|world|menu/i.test(s) && s.length < 48)
    .slice(0, 8);
  return {
    version: versions?.[0]?.replace(/^Unity /, "") ?? null,
    backend,
    player,
    hints,
  };
}

function latin1(bytes: Uint8Array) {
  let s = "";
  const n = Math.min(bytes.length, 2_000_000);
  for (let i = 0; i < n; i++) s += String.fromCharCode(bytes[i]);
  return s;
}

function uniqueStrings(text: string) {
  const found: string[] = [];
  const re = /[\x20-\x7e]{4,48}/g;
  const seen = new Set<string>();
  for (const m of text.matchAll(re)) {
    const s = m[0];
    if (seen.has(s)) continue;
    seen.add(s);
    found.push(s);
    if (found.length > 4000) break;
  }
  return found;
}

type Go = { name: string; pos: Vec3; scale: Vec3; kind: "box" | "sphere"; play: boolean };

/** Unity YAML scenes and prefabs (`--- !u!` documents). */
export function parseUnityYaml(text: string, fileName: string): Scene | null {
  if (!text.includes("!u!") && !text.includes("m_LocalPosition")) return null;
  const docs = text.split(/^---/m).filter((d) => d.includes("!u!"));
  const names = new Map<string, { name: string; play: boolean }>();
  const transforms: { go: string; pos: Vec3; scale: Vec3 }[] = [];
  const shapes = new Map<string, "box" | "sphere">();

  for (const doc of docs) {
    const id = doc.match(/!u!\d+\s+&(\d+)/);
    const anchor = id?.[1];
    if (!anchor) continue;
    if (/GameObject:/.test(doc)) {
      const name = doc.match(/m_Name:\s*(.+)/)?.[1]?.trim() ?? "Object";
      const tag = doc.match(/m_TagString:\s*(.+)/)?.[1]?.trim() ?? "";
      names.set(anchor, { name, play: /player/i.test(name) || tag === "Player" });
    }
    if (/Transform:/.test(doc)) {
      const go = doc.match(/m_GameObject:\s*\{fileID:\s*(\d+)/)?.[1];
      const pos = vec(doc, "m_LocalPosition") ?? [0, 0, 0];
      const scale = vec(doc, "m_LocalScale") ?? [1, 1, 1];
      if (go) transforms.push({ go, pos, scale });
    }
    const goRef = doc.match(/m_GameObject:\s*\{fileID:\s*(\d+)/)?.[1];
    if (goRef && /SphereCollider:/.test(doc)) shapes.set(goRef, "sphere");
    if (goRef && /BoxCollider:/.test(doc)) shapes.set(goRef, shapes.get(goRef) ?? "box");
  }

  const solids: Solid[] = [];
  let spawn: Vec3 | null = null;
  for (const t of transforms) {
    const meta = names.get(t.go);
    if (!meta) continue;
    if (meta.play) {
      spawn = t.pos;
      continue;
    }
    if (/camera|light|volume/i.test(meta.name)) continue;
    const kind = shapes.get(t.go) ?? (/sphere|orb|ball/i.test(meta.name) ? "sphere" : "box");
    const collect = /coin|gem|orb|pickup|collect/i.test(meta.name);
    solids.push({
      kind,
      name: meta.name,
      p: t.pos,
      s: t.scale.map((n) => Math.max(0.05, Math.abs(n))) as Vec3,
      c: colorFor(meta.name),
      spin: collect ? 1 : 0,
      collect,
    });
  }
  if (!solids.length && !spawn) return null;
  const title = fileName.replace(/\.(unity|prefab|txt)$/i, "") || "Unity scene";
  return {
    title,
    clear: [0.08, 0.09, 0.11],
    camera: spawn ? [spawn[0] + 4, spawn[1] + 3, spawn[2] + 6] : [4, 3, 6],
    look: spawn ?? [0, 0.5, 0],
    solids,
    play: spawn ? { spawn, yaw: 0 } : undefined,
  };
}

function vec(doc: string, key: string): Vec3 | null {
  const m = doc.match(new RegExp(key + ":\\s*\\{x:\\s*([-\\d.]+),\\s*y:\\s*([-\\d.]+),\\s*z:\\s*([-\\d.]+)"));
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function colorFor(name: string): Vec3 {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 33 + name.charCodeAt(i)) >>> 0;
  const palette: Vec3[] = [
    [0.88, 0.48, 0.24],
    [0.93, 0.89, 0.8],
    [0.22, 0.18, 0.14],
    [0.55, 0.62, 0.38],
    [0.45, 0.55, 0.62],
  ];
  return palette[h % palette.length];
}

export const UNITY_SAMPLE = `--- !u!1 &100
GameObject:
  m_Name: Player
  m_TagString: Player
--- !u!4 &101
Transform:
  m_GameObject: {fileID: 100}
  m_LocalPosition: {x: 0, y: 0.4, z: 4}
  m_LocalScale: {x: 1, y: 1, z: 1}
--- !u!1 &200
GameObject:
  m_Name: Floor
--- !u!4 &201
Transform:
  m_GameObject: {fileID: 200}
  m_LocalPosition: {x: 0, y: 0, z: 0}
  m_LocalScale: {x: 10, y: 0.2, z: 10}
--- !u!65 &202
BoxCollider:
  m_GameObject: {fileID: 200}
--- !u!1 &300
GameObject:
  m_Name: Crate
--- !u!4 &301
Transform:
  m_GameObject: {fileID: 300}
  m_LocalPosition: {x: -1.5, y: 0.6, z: 0}
  m_LocalScale: {x: 1, y: 1, z: 1}
--- !u!65 &302
BoxCollider:
  m_GameObject: {fileID: 300}
--- !u!1 &400
GameObject:
  m_Name: Pillar
--- !u!4 &401
Transform:
  m_GameObject: {fileID: 400}
  m_LocalPosition: {x: 1.6, y: 1, z: -1}
  m_LocalScale: {x: 0.5, y: 2, z: 0.5}
--- !u!65 &402
BoxCollider:
  m_GameObject: {fileID: 400}
--- !u!1 &500
GameObject:
  m_Name: Gem
--- !u!4 &501
Transform:
  m_GameObject: {fileID: 500}
  m_LocalPosition: {x: 0, y: 0.45, z: -2}
  m_LocalScale: {x: 0.4, y: 0.4, z: 0.4}
--- !u!135 &502
SphereCollider:
  m_GameObject: {fileID: 500}
--- !u!1 &600
GameObject:
  m_Name: GemB
--- !u!4 &601
Transform:
  m_GameObject: {fileID: 600}
  m_LocalPosition: {x: 2.2, y: 0.4, z: 1.4}
  m_LocalScale: {x: 0.35, y: 0.35, z: 0.35}
--- !u!135 &602
SphereCollider:
  m_GameObject: {fileID: 600}
`;

export type Vec3 = [number, number, number];

export type Solid = {
  kind: "box" | "sphere";
  name?: string;
  p: Vec3;
  s: Vec3;
  c: Vec3;
  spin: number;
  collect?: boolean;
};

export type Scene = {
  title: string;
  clear: Vec3;
  camera: Vec3;
  look: Vec3;
  solids: Solid[];
  /** Third-person tank controls: A turns left, D turns right, W walks forward. */
  play?: { spawn: Vec3; yaw?: number };
};

const MAGIC = "FERN1";

export function encodeScene(scene: Scene): Uint8Array {
  const json = new TextEncoder().encode(JSON.stringify(scene));
  const out = new Uint8Array(MAGIC.length + json.length);
  out.set(new TextEncoder().encode(MAGIC), 0);
  out.set(json, MAGIC.length);
  return out;
}

export function decodeScene(bytes: Uint8Array): Scene | null {
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  const at = text.indexOf(MAGIC);
  if (at < 0) return null;
  const start = at + MAGIC.length;
  if (text[start] !== "{") return null;
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        try {
          const scene = JSON.parse(text.slice(start, i + 1)) as Scene;
          if (!scene || !Array.isArray(scene.solids) || typeof scene.title !== "string") return null;
          return scene;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function u16(n: number) {
  return [n & 255, (n >> 8) & 255];
}
function u32(n: number) {
  return [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255];
}

/** Minimal PE32 whose .fern section holds the scene. Windows will not run it; Kiln will. */
export function packExe(scene: Scene): Uint8Array {
  const payload = encodeScene(scene);
  const raw = 0x200;
  const buf = new Uint8Array(raw + payload.length);
  const w = (off: number, bytes: number[]) => bytes.forEach((b, i) => (buf[off + i] = b));

  buf[0] = 0x4d;
  buf[1] = 0x5a;
  w(0x3c, u32(0x80));
  buf.set(new TextEncoder().encode("This program cannot be run in DOS mode.\r\r\n$"), 0x40);

  w(0x80, [0x50, 0x45, 0, 0]);
  w(0x84, [0x4c, 0x01]);
  w(0x86, u16(1));
  w(0x94, u16(0xe0));
  w(0x96, u16(0x0102));

  const opt = 0x98;
  w(opt, u16(0x10b));
  w(opt + 16, u32(0x1000));
  w(opt + 28, u32(0x1000));
  w(opt + 32, u32(0x400000));
  w(opt + 36, u32(0x1000));
  w(opt + 40, u32(0x200));
  w(opt + 44, u16(6));
  w(opt + 48, u16(6));
  w(opt + 56, u32(0x2000));
  w(opt + 60, u32(0x200));
  w(opt + 68, u16(3));
  const stack = 0x100000;
  w(opt + 72, u32(stack));
  w(opt + 76, u32(0x1000));
  w(opt + 80, u32(stack));
  w(opt + 84, u32(0x1000));
  w(opt + 92, u32(16));

  const sec = opt + 0xe0;
  w(sec, [0x2e, 0x66, 0x65, 0x72, 0x6e, 0, 0, 0]);
  w(sec + 8, u32(payload.length));
  w(sec + 12, u32(0x1000));
  w(sec + 16, u32(payload.length));
  w(sec + 20, u32(raw));
  w(sec + 36, u32(0x40000040));

  buf.set(payload, raw);
  return buf;
}

export function downloadBytes(filename: string, bytes: Uint8Array) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

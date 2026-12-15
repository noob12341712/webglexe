import { decodeScene, type Scene } from "./fern";
import { scanUnity, type UnityBuild } from "./unity";

export type ImportDll = { dll: string; symbols: string[] };

export type PeReport = {
  fileName: string;
  bytes: number;
  machine: string;
  bits: 32 | 64 | null;
  subsystem: string;
  sections: { name: string; virtualSize: number; rawSize: number }[];
  imports: ImportDll[];
  fern: Scene | null;
  unity: UnityBuild | null;
  verdict: string;
};

function u16(b: Uint8Array, o: number) {
  return b[o] | (b[o + 1] << 8);
}
function u32(b: Uint8Array, o: number) {
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
}

function cstr(b: Uint8Array, o: number, max = 260) {
  let s = "";
  for (let i = 0; i < max && o + i < b.length; i++) {
    const c = b[o + i];
    if (!c) break;
    s += String.fromCharCode(c);
  }
  return s;
}

type Section = { name: string; va: number; virtualSize: number; raw: number; rawSize: number };

function rvaToOff(sections: Section[], rva: number) {
  for (const s of sections) {
    const span = Math.max(s.virtualSize, s.rawSize);
    if (rva >= s.va && rva < s.va + span) return s.raw + (rva - s.va);
  }
  return -1;
}

const MACHINES: Record<number, string> = {
  0x14c: "x86",
  0x8664: "x64",
  0xaa64: "ARM64",
  0x1c0: "ARM",
};

const SUBSYS: Record<number, string> = {
  1: "Native",
  2: "Windows GUI",
  3: "Windows console",
  9: "Windows CE",
};

function readImports(b: Uint8Array, sections: Section[], dirRva: number, dirSize: number, pe32plus: boolean): ImportDll[] {
  if (!dirRva || !dirSize) return [];
  const base = rvaToOff(sections, dirRva);
  if (base < 0) return [];
  const out: ImportDll[] = [];
  for (let i = 0; i < 64; i++) {
    const desc = base + i * 20;
    if (desc + 20 > b.length) break;
    const oft = u32(b, desc);
    const nameRva = u32(b, desc + 12);
    const ft = u32(b, desc + 16);
    if (!nameRva && !ft) break;
    const nameOff = rvaToOff(sections, nameRva);
    const dll = nameOff >= 0 ? cstr(b, nameOff) : "(unknown)";
    const thunkRva = oft || ft;
    const thunkOff = rvaToOff(sections, thunkRva);
    const symbols: string[] = [];
    if (thunkOff >= 0) {
      const step = pe32plus ? 8 : 4;
      for (let t = 0; t < 48; t++) {
        const p = thunkOff + t * step;
        if (p + step > b.length) break;
        const lo = u32(b, p);
        const hi = pe32plus ? u32(b, p + 4) : 0;
        if (!lo && !hi) break;
        const ordinalFlag = pe32plus ? hi & 0x80000000 : lo & 0x80000000;
        if (ordinalFlag) {
          symbols.push(`#${lo & 0xffff}`);
          continue;
        }
        const hintOff = rvaToOff(sections, lo);
        symbols.push(hintOff >= 0 ? cstr(b, hintOff + 2) : "?");
      }
    }
    out.push({ dll, symbols });
  }
  return out;
}

function verdict(report: Omit<PeReport, "verdict">) {
  if (report.fern) {
    return report.fern.play
      ? "Fern payload with a playable character. Kiln is running it as WebGL."
      : "Fern payload found. Kiln translated it into a WebGL scene.";
  }
  if (report.unity?.player) {
    const ver = report.unity.version ? ` Unity ${report.unity.version}` : "";
    return `Unity player detected (${report.unity.backend}${ver}). Kiln does not rewrite IL2CPP or Mono machine code. Drop the project's .unity scene, or a Fern-packed player, to run it in WebGL.`;
  }
  const dlls = report.imports.map((d) => d.dll.toLowerCase());
  const gfx = dlls.some((d) => /d3d|opengl|gdi32|ddraw/.test(d));
  if (gfx) {
    return "This binary imports a Windows graphics stack. Kiln does not rewrite x86. Fern payloads and Unity YAML scenes become WebGL.";
  }
  if (report.machine === "x86" || report.machine === "x64") {
    return "Valid Windows PE, no Fern section. Machine code was not executed.";
  }
  return "Not a Fern program. Kiln runs Fern scenes and Unity YAML scenes.";
}

export function inspectPe(fileName: string, bytes: Uint8Array): PeReport {
  const fern = decodeScene(bytes);
  const unity = scanUnity(bytes);
  const fail = (message: string): PeReport => ({
    fileName,
    bytes: bytes.length,
    machine: "—",
    bits: null,
    subsystem: "—",
    sections: [],
    imports: [],
    fern,
    unity,
    verdict: fern || unity?.player
      ? verdict({ fileName, bytes: bytes.length, machine: "—", bits: null, subsystem: "—", sections: [], imports: [], fern, unity })
      : message,
  });

  if (bytes.length < 0x100 || bytes[0] !== 0x4d || bytes[1] !== 0x5a) {
    return fail(fern ? "" : "Not a Windows executable (missing MZ).");
  }
  const lfanew = u32(bytes, 0x3c);
  if (lfanew <= 0 || lfanew + 24 > bytes.length || u32(bytes, lfanew) !== 0x00004550) {
    return fail(fern ? "" : "MZ file, but the PE header is missing or truncated.");
  }
  const machine = MACHINES[u16(bytes, lfanew + 4)] ?? `0x${u16(bytes, lfanew + 4).toString(16)}`;
  const nsec = u16(bytes, lfanew + 6);
  const optSize = u16(bytes, lfanew + 20);
  const opt = lfanew + 24;
  if (opt + 2 > bytes.length) return fail("Optional header truncated.");
  const magic = u16(bytes, opt);
  const pe32plus = magic === 0x20b;
  const bits: 32 | 64 | null = magic === 0x10b ? 32 : pe32plus ? 64 : null;
  const subOff = pe32plus ? 68 : 68;
  const subsystem = SUBSYS[u16(bytes, opt + subOff)] ?? `subsystem ${u16(bytes, opt + subOff)}`;
  const secTable = opt + optSize;
  const sections: Section[] = [];
  for (let i = 0; i < nsec && secTable + (i + 1) * 40 <= bytes.length; i++) {
    const s = secTable + i * 40;
    const name = cstr(bytes, s, 8);
    sections.push({
      name,
      virtualSize: u32(bytes, s + 8),
      va: u32(bytes, s + 12),
      rawSize: u32(bytes, s + 16),
      raw: u32(bytes, s + 20),
    });
  }
  const dd = pe32plus ? opt + 112 : opt + 96;
  const importRva = dd + 8 <= bytes.length ? u32(bytes, dd + 8) : 0;
  const importSize = dd + 12 <= bytes.length ? u32(bytes, dd + 12) : 0;
  const imports = bits ? readImports(bytes, sections, importRva, importSize, pe32plus) : [];
  const partial = {
    fileName,
    bytes: bytes.length,
    machine,
    bits,
    subsystem,
    sections: sections.map((s) => ({ name: s.name, virtualSize: s.virtualSize, rawSize: s.rawSize })),
    imports,
    fern,
    unity,
  };
  return { ...partial, verdict: verdict(partial) };
}

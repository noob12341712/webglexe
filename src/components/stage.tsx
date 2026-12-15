import { useEffect, useRef } from "react";
import type { Scene, Solid, Vec3 } from "@/lib/fern";

type Props = { scene: Scene };

type Probe = {
  getYaw: () => number;
  getSpeed: () => number;
  setKeys: (codes: string[]) => void;
};

declare global {
  interface Window {
    __controlsTest?: Probe;
  }
}

export function Stage({ scene }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const collected = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
    if (!gl) return;

    const program = programOf(gl, VS, FS);
    const box = meshBox(gl);
    const sphere = meshSphere(gl, 12, 8);
    const keys = new Set<string>();
    const onDown = (e: KeyboardEvent) => keys.add(e.code);
    const onUp = (e: KeyboardEvent) => keys.delete(e.code);
    const onBlur = () => keys.clear();
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);

    const play = scene.play;
    let yaw = play?.yaw ?? 0;
    let speed = 0;
    const pos: Vec3 = play ? [...play.spawn] : [0, 0, 0];
    const taken = new Set<number>();
    collected.current = 0;

    const probe: Probe = {
      getYaw: () => yaw,
      getSpeed: () => speed,
      setKeys: (codes) => {
        keys.clear();
        for (const c of codes) keys.add(c);
      },
    };
    if (play) window.__controlsTest = probe;

    let raf = 0;
    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      resize(canvas);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(scene.clear[0], scene.clear[1], scene.clear[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(program);

      let cam = scene.camera;
      let look = scene.look;
      if (play) {
        let steer = 0;
        if (keys.has("KeyA") || keys.has("ArrowLeft")) steer += 1;
        if (keys.has("KeyD") || keys.has("ArrowRight")) steer -= 1;
        const throttle = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
        yaw += steer * 1.7 * dt;
        speed = throttle * 2.4;
        const fx = -Math.sin(yaw);
        const fz = -Math.cos(yaw);
        pos[0] += fx * speed * dt;
        pos[2] += fz * speed * dt;
        cam = [pos[0] - fx * 4.2, pos[1] + 2.1, pos[2] - fz * 4.2];
        look = [pos[0], pos[1] + 0.4, pos[2]];
        for (let i = 0; i < scene.solids.length; i++) {
          const s = scene.solids[i];
          if (!s.collect || taken.has(i)) continue;
          const dx = s.p[0] - pos[0];
          const dz = s.p[2] - pos[2];
          if (dx * dx + dz * dz < 0.55) {
            taken.add(i);
            collected.current = taken.size;
          }
        }
      }

      const aspect = canvas.width / Math.max(1, canvas.height);
      const proj = perspective(50, aspect, 0.08, 80);
      const view = lookAt(cam, look, [0, 1, 0]);
      gl.uniformMatrix4fv(gl.getUniformLocation(program, "uProj"), false, proj);
      gl.uniformMatrix4fv(gl.getUniformLocation(program, "uView"), false, view);
      gl.uniform3f(gl.getUniformLocation(program, "uLight"), 0.45, 0.85, 0.35);

      const t = now / 1000;
      for (let i = 0; i < scene.solids.length; i++) {
        if (taken.has(i)) continue;
        drawSolid(gl, program, scene.solids[i], t, scene.solids[i].kind === "sphere" ? sphere : box);
      }
      if (play) {
        drawSolid(
          gl,
          program,
          { kind: "box", p: pos, s: [0.45, 0.7, 0.45], c: [0.93, 0.55, 0.28], spin: 0 },
          t,
          box,
          yaw,
        );
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
      if (window.__controlsTest === probe) delete window.__controlsTest;
      gl.deleteProgram(program);
    };
  }, [scene]);

  const total = scene.solids.filter((s) => s.collect).length;
  return (
    <div className="relative min-h-[280px] overflow-hidden rounded-xl border border-border bg-bg">
      <canvas ref={canvasRef} className="block h-[420px] w-full max-sm:h-[300px]" />
      {scene.play && (
        <p className="pointer-events-none absolute bottom-3 left-3 right-3 text-sm text-fg">
          W forward, S back, A turn left, D turn right
          {total > 0 ? ` · gems ${total}` : ""}
        </p>
      )}
    </div>
  );
}

const VS = `
attribute vec3 aPos;
attribute vec3 aNrm;
uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
varying vec3 vN;
void main() {
  vN = mat3(uModel) * aNrm;
  gl_Position = uProj * uView * uModel * vec4(aPos, 1.0);
}`;

const FS = `
precision mediump float;
varying vec3 vN;
uniform vec3 uColor;
uniform vec3 uLight;
void main() {
  float d = max(dot(normalize(vN), normalize(uLight)), 0.0);
  gl_FragColor = vec4(uColor * (0.28 + 0.72 * d), 1.0);
}`;

function programOf(gl: WebGLRenderingContext, vs: string, fs: string) {
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  return p;
}

function meshBox(gl: WebGLRenderingContext) {
  const p = [0, 1, 2, 0, 2, 3];
  const faces: number[][] = [
    [0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1],
    [0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0],
    [0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0],
    [1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 0],
    [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1],
  ];
  const normals = [
    [0, 0, 1],
    [0, 0, -1],
    [-1, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
  ];
  const pos: number[] = [];
  const nrm: number[] = [];
  faces.forEach((f, i) => {
    const corners: number[][] = [];
    for (let k = 0; k < 4; k++) corners.push(f.slice(k * 3, k * 3 + 3).map((v) => v - 0.5));
    for (const idx of p) {
      pos.push(...corners[idx]);
      nrm.push(...normals[i]);
    }
  });
  return bind(gl, new Float32Array(pos), new Float32Array(nrm));
}

function meshSphere(gl: WebGLRenderingContext, seg: number, rings: number) {
  const pos: number[] = [];
  const nrm: number[] = [];
  for (let y = 0; y < rings; y++) {
    const v0 = y / rings;
    const v1 = (y + 1) / rings;
    const p0 = Math.PI * v0;
    const p1 = Math.PI * v1;
    for (let x = 0; x < seg; x++) {
      const u0 = (x / seg) * Math.PI * 2;
      const u1 = ((x + 1) / seg) * Math.PI * 2;
      const q = [
        sph(u0, p0),
        sph(u1, p0),
        sph(u1, p1),
        sph(u0, p1),
      ];
      for (const idx of [0, 1, 2, 0, 2, 3]) {
        pos.push(...q[idx]);
        nrm.push(...q[idx]);
      }
    }
  }
  return bind(gl, new Float32Array(pos), new Float32Array(nrm));
}

function sph(u: number, p: number): [number, number, number] {
  return [Math.sin(p) * Math.cos(u), Math.cos(p), Math.sin(p) * Math.sin(u)];
}

function bind(gl: WebGLRenderingContext, pos: Float32Array, nrm: Float32Array) {
  const pb = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, pb);
  gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
  const nb = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, nb);
  gl.bufferData(gl.ARRAY_BUFFER, nrm, gl.STATIC_DRAW);
  return { pos: pb, nrm: nb, count: pos.length / 3 };
}

function drawSolid(
  gl: WebGLRenderingContext,
  program: WebGLProgram,
  solid: Solid,
  t: number,
  mesh: { pos: WebGLBuffer; nrm: WebGLBuffer; count: number },
  yaw = 0,
) {
  const spin = solid.spin ? t * solid.spin : 0;
  const model = mul(translate(solid.p), mul(rotY(spin + yaw), scale(solid.s)));
  gl.uniformMatrix4fv(gl.getUniformLocation(program, "uModel"), false, model);
  gl.uniform3fv(gl.getUniformLocation(program, "uColor"), solid.c);
  const locP = gl.getAttribLocation(program, "aPos");
  const locN = gl.getAttribLocation(program, "aNrm");
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos);
  gl.enableVertexAttribArray(locP);
  gl.vertexAttribPointer(locP, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nrm);
  gl.enableVertexAttribArray(locN);
  gl.vertexAttribPointer(locN, 3, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
}

function resize(canvas: HTMLCanvasElement) {
  const w = Math.max(1, Math.floor(canvas.clientWidth * devicePixelRatio));
  const h = Math.max(1, Math.floor(canvas.clientHeight * devicePixelRatio));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

function perspective(fov: number, aspect: number, near: number, far: number) {
  const f = 1 / Math.tan((fov * Math.PI) / 360);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function lookAt(eye: Vec3, center: Vec3, up: Vec3) {
  const z = norm(sub(eye, center));
  const x = norm(cross(up, z));
  const y = cross(z, x);
  return new Float32Array([
    x[0], x[1], x[2], 0,
    y[0], y[1], y[2], 0,
    z[0], z[1], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
  ]);
}

function translate(p: Vec3) {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p[0], p[1], p[2], 1]);
}
function scale(s: Vec3) {
  return new Float32Array([s[0], 0, 0, 0, 0, s[1], 0, 0, 0, 0, s[2], 0, 0, 0, 0, 1]);
}
function rotY(a: number) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
}
function mul(a: Float32Array, b: Float32Array) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return o;
}
function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function dot(a: Vec3, b: Vec3) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function norm(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

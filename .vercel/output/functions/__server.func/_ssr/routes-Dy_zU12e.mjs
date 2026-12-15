import { i as __toESM } from "../_runtime.mjs";
import { K as require_react, b as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-Dy_zU12e.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function Stage({ scene }) {
	const canvasRef = (0, import_react.useRef)(null);
	const collected = (0, import_react.useRef)(0);
	(0, import_react.useEffect)(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const gl = canvas.getContext("webgl", {
			antialias: true,
			alpha: false
		});
		if (!gl) return;
		const program = programOf(gl, VS, FS);
		const box = meshBox(gl);
		const sphere = meshSphere(gl, 12, 8);
		const keys = /* @__PURE__ */ new Set();
		const onDown = (e) => keys.add(e.code);
		const onUp = (e) => keys.delete(e.code);
		const onBlur = () => keys.clear();
		window.addEventListener("keydown", onDown);
		window.addEventListener("keyup", onUp);
		window.addEventListener("blur", onBlur);
		const play = scene.play;
		let yaw = play?.yaw ?? 0;
		let speed = 0;
		const pos = play ? [...play.spawn] : [
			0,
			0,
			0
		];
		const taken = /* @__PURE__ */ new Set();
		collected.current = 0;
		const probe = {
			getYaw: () => yaw,
			getSpeed: () => speed,
			setKeys: (codes) => {
				keys.clear();
				for (const c of codes) keys.add(c);
			}
		};
		if (play) window.__controlsTest = probe;
		let raf = 0;
		let last = performance.now();
		const draw = (now) => {
			const dt = Math.min(.05, (now - last) / 1e3);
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
				cam = [
					pos[0] - fx * 4.2,
					pos[1] + 2.1,
					pos[2] - fz * 4.2
				];
				look = [
					pos[0],
					pos[1] + .4,
					pos[2]
				];
				for (let i = 0; i < scene.solids.length; i++) {
					const s = scene.solids[i];
					if (!s.collect || taken.has(i)) continue;
					const dx = s.p[0] - pos[0];
					const dz = s.p[2] - pos[2];
					if (dx * dx + dz * dz < .55) {
						taken.add(i);
						collected.current = taken.size;
					}
				}
			}
			const proj = perspective(50, canvas.width / Math.max(1, canvas.height), .08, 80);
			const view = lookAt(cam, look, [
				0,
				1,
				0
			]);
			gl.uniformMatrix4fv(gl.getUniformLocation(program, "uProj"), false, proj);
			gl.uniformMatrix4fv(gl.getUniformLocation(program, "uView"), false, view);
			gl.uniform3f(gl.getUniformLocation(program, "uLight"), .45, .85, .35);
			const t = now / 1e3;
			for (let i = 0; i < scene.solids.length; i++) {
				if (taken.has(i)) continue;
				drawSolid(gl, program, scene.solids[i], t, scene.solids[i].kind === "sphere" ? sphere : box);
			}
			if (play) drawSolid(gl, program, {
				kind: "box",
				p: pos,
				s: [
					.45,
					.7,
					.45
				],
				c: [
					.93,
					.55,
					.28
				],
				spin: 0
			}, t, box, yaw);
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
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "relative min-h-[280px] overflow-hidden rounded-xl border border-border bg-bg",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("canvas", {
			ref: canvasRef,
			className: "block h-[420px] w-full max-sm:h-[300px]"
		}), scene.play && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "pointer-events-none absolute bottom-3 left-3 right-3 text-sm text-fg",
			children: ["W forward, S back, A turn left, D turn right", total > 0 ? ` · gems ${total}` : ""]
		})]
	});
}
var VS = `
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
var FS = `
precision mediump float;
varying vec3 vN;
uniform vec3 uColor;
uniform vec3 uLight;
void main() {
  float d = max(dot(normalize(vN), normalize(uLight)), 0.0);
  gl_FragColor = vec4(uColor * (0.28 + 0.72 * d), 1.0);
}`;
function programOf(gl, vs, fs) {
	const compile = (type, src) => {
		const s = gl.createShader(type);
		gl.shaderSource(s, src);
		gl.compileShader(s);
		return s;
	};
	const p = gl.createProgram();
	gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
	gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
	gl.linkProgram(p);
	return p;
}
function meshBox(gl) {
	const p = [
		0,
		1,
		2,
		0,
		2,
		3
	];
	const faces = [
		[
			0,
			0,
			1,
			1,
			0,
			1,
			1,
			1,
			1,
			0,
			1,
			1
		],
		[
			0,
			0,
			0,
			0,
			1,
			0,
			1,
			1,
			0,
			1,
			0,
			0
		],
		[
			0,
			0,
			0,
			0,
			0,
			1,
			0,
			1,
			1,
			0,
			1,
			0
		],
		[
			1,
			0,
			1,
			1,
			0,
			0,
			1,
			1,
			0,
			1,
			1,
			1
		],
		[
			0,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			0,
			0,
			1,
			0
		],
		[
			0,
			0,
			0,
			1,
			0,
			0,
			1,
			0,
			1,
			0,
			0,
			1
		]
	];
	const normals = [
		[
			0,
			0,
			1
		],
		[
			0,
			0,
			-1
		],
		[
			-1,
			0,
			0
		],
		[
			1,
			0,
			0
		],
		[
			0,
			1,
			0
		],
		[
			0,
			-1,
			0
		]
	];
	const pos = [];
	const nrm = [];
	faces.forEach((f, i) => {
		const corners = [];
		for (let k = 0; k < 4; k++) corners.push(f.slice(k * 3, k * 3 + 3).map((v) => v - .5));
		for (const idx of p) {
			pos.push(...corners[idx]);
			nrm.push(...normals[i]);
		}
	});
	return bind(gl, new Float32Array(pos), new Float32Array(nrm));
}
function meshSphere(gl, seg, rings) {
	const pos = [];
	const nrm = [];
	for (let y = 0; y < rings; y++) {
		const v0 = y / rings;
		const v1 = (y + 1) / rings;
		const p0 = Math.PI * v0;
		const p1 = Math.PI * v1;
		for (let x = 0; x < seg; x++) {
			const u0 = x / seg * Math.PI * 2;
			const u1 = (x + 1) / seg * Math.PI * 2;
			const q = [
				sph(u0, p0),
				sph(u1, p0),
				sph(u1, p1),
				sph(u0, p1)
			];
			for (const idx of [
				0,
				1,
				2,
				0,
				2,
				3
			]) {
				pos.push(...q[idx]);
				nrm.push(...q[idx]);
			}
		}
	}
	return bind(gl, new Float32Array(pos), new Float32Array(nrm));
}
function sph(u, p) {
	return [
		Math.sin(p) * Math.cos(u),
		Math.cos(p),
		Math.sin(p) * Math.sin(u)
	];
}
function bind(gl, pos, nrm) {
	const pb = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, pb);
	gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
	const nb = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, nb);
	gl.bufferData(gl.ARRAY_BUFFER, nrm, gl.STATIC_DRAW);
	return {
		pos: pb,
		nrm: nb,
		count: pos.length / 3
	};
}
function drawSolid(gl, program, solid, t, mesh, yaw = 0) {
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
function resize(canvas) {
	const w = Math.max(1, Math.floor(canvas.clientWidth * devicePixelRatio));
	const h = Math.max(1, Math.floor(canvas.clientHeight * devicePixelRatio));
	if (canvas.width !== w || canvas.height !== h) {
		canvas.width = w;
		canvas.height = h;
	}
}
function perspective(fov, aspect, near, far) {
	const f = 1 / Math.tan(fov * Math.PI / 360);
	const nf = 1 / (near - far);
	return new Float32Array([
		f / aspect,
		0,
		0,
		0,
		0,
		f,
		0,
		0,
		0,
		0,
		(far + near) * nf,
		-1,
		0,
		0,
		2 * far * near * nf,
		0
	]);
}
function lookAt(eye, center, up) {
	const z = norm(sub(eye, center));
	const x = norm(cross(up, z));
	const y = cross(z, x);
	return new Float32Array([
		x[0],
		x[1],
		x[2],
		0,
		y[0],
		y[1],
		y[2],
		0,
		z[0],
		z[1],
		z[2],
		0,
		-dot(x, eye),
		-dot(y, eye),
		-dot(z, eye),
		1
	]);
}
function translate(p) {
	return new Float32Array([
		1,
		0,
		0,
		0,
		0,
		1,
		0,
		0,
		0,
		0,
		1,
		0,
		p[0],
		p[1],
		p[2],
		1
	]);
}
function scale(s) {
	return new Float32Array([
		s[0],
		0,
		0,
		0,
		0,
		s[1],
		0,
		0,
		0,
		0,
		s[2],
		0,
		0,
		0,
		0,
		1
	]);
}
function rotY(a) {
	const c = Math.cos(a);
	const s = Math.sin(a);
	return new Float32Array([
		c,
		0,
		-s,
		0,
		0,
		1,
		0,
		0,
		s,
		0,
		c,
		0,
		0,
		0,
		0,
		1
	]);
}
function mul(a, b) {
	const o = /* @__PURE__ */ new Float32Array(16);
	for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
	return o;
}
function sub(a, b) {
	return [
		a[0] - b[0],
		a[1] - b[1],
		a[2] - b[2]
	];
}
function cross(a, b) {
	return [
		a[1] * b[2] - a[2] * b[1],
		a[2] * b[0] - a[0] * b[2],
		a[0] * b[1] - a[1] * b[0]
	];
}
function dot(a, b) {
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function norm(a) {
	const l = Math.hypot(a[0], a[1], a[2]) || 1;
	return [
		a[0] / l,
		a[1] / l,
		a[2] / l
	];
}
var MAGIC = "FERN1";
function encodeScene(scene) {
	const json = new TextEncoder().encode(JSON.stringify(scene));
	const out = new Uint8Array(5 + json.length);
	out.set(new TextEncoder().encode(MAGIC), 0);
	out.set(json, 5);
	return out;
}
function decodeScene(bytes) {
	const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
	const at = text.indexOf(MAGIC);
	if (at < 0) return null;
	const start = at + 5;
	if (text[start] !== "{") return null;
	let depth = 0;
	for (let i = start; i < text.length; i++) {
		const ch = text[i];
		if (ch === "{") depth++;
		else if (ch === "}") {
			depth--;
			if (depth === 0) try {
				const scene = JSON.parse(text.slice(start, i + 1));
				if (!scene || !Array.isArray(scene.solids) || typeof scene.title !== "string") return null;
				return scene;
			} catch {
				return null;
			}
		}
	}
	return null;
}
function u16$1(n) {
	return [n & 255, n >> 8 & 255];
}
function u32$1(n) {
	return [
		n & 255,
		n >> 8 & 255,
		n >> 16 & 255,
		n >> 24 & 255
	];
}
/** Minimal PE32 whose .fern section holds the scene. Windows will not run it; Kiln will. */
function packExe(scene) {
	const payload = encodeScene(scene);
	const raw = 512;
	const buf = new Uint8Array(raw + payload.length);
	const w = (off, bytes) => bytes.forEach((b, i) => buf[off + i] = b);
	buf[0] = 77;
	buf[1] = 90;
	w(60, u32$1(128));
	buf.set(new TextEncoder().encode("This program cannot be run in DOS mode.\r\r\n$"), 64);
	w(128, [
		80,
		69,
		0,
		0
	]);
	w(132, [76, 1]);
	w(134, u16$1(1));
	w(148, u16$1(224));
	w(150, u16$1(258));
	w(152, u16$1(267));
	w(168, u32$1(4096));
	w(180, u32$1(4096));
	w(184, u32$1(4194304));
	w(188, u32$1(4096));
	w(192, u32$1(512));
	w(196, u16$1(6));
	w(200, u16$1(6));
	w(208, u32$1(8192));
	w(212, u32$1(512));
	w(220, u16$1(3));
	const stack = 1048576;
	w(224, u32$1(stack));
	w(228, u32$1(4096));
	w(232, u32$1(stack));
	w(236, u32$1(4096));
	w(244, u32$1(16));
	w(376, [
		46,
		102,
		101,
		114,
		110,
		0,
		0,
		0
	]);
	w(384, u32$1(payload.length));
	w(388, u32$1(4096));
	w(392, u32$1(payload.length));
	w(396, u32$1(raw));
	w(412, u32$1(1073741888));
	buf.set(payload, raw);
	return buf;
}
function downloadBytes(filename, bytes) {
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
var VERSION = /(?:Unity )?(20\d{2}|5)\.\d+\.\d+(?:[a-z]\d+|\.\d+)?/g;
function scanUnity(bytes) {
	const text = latin1(bytes);
	const player = text.includes("UnityPlayer") || text.includes("UnityEngine") || text.includes("globalgamemanagers") || text.includes("GameAssembly");
	if (!player && !text.includes("m_Name:") && !text.includes("!u!")) return null;
	const versions = text.match(VERSION);
	const backend = text.includes("GameAssembly") || text.includes("Il2Cpp") ? "IL2CPP" : text.includes("mono") || text.includes("mscorlib") ? "Mono" : "Unknown";
	const hints = uniqueStrings(text).filter((s) => /level|scene|map|world|menu/i.test(s) && s.length < 48).slice(0, 8);
	return {
		version: versions?.[0]?.replace(/^Unity /, "") ?? null,
		backend,
		player,
		hints
	};
}
function latin1(bytes) {
	let s = "";
	const n = Math.min(bytes.length, 2e6);
	for (let i = 0; i < n; i++) s += String.fromCharCode(bytes[i]);
	return s;
}
function uniqueStrings(text) {
	const found = [];
	const re = /[\x20-\x7e]{4,48}/g;
	const seen = /* @__PURE__ */ new Set();
	for (const m of text.matchAll(re)) {
		const s = m[0];
		if (seen.has(s)) continue;
		seen.add(s);
		found.push(s);
		if (found.length > 4e3) break;
	}
	return found;
}
/** Unity YAML scenes and prefabs (`--- !u!` documents). */
function parseUnityYaml(text, fileName) {
	if (!text.includes("!u!") && !text.includes("m_LocalPosition")) return null;
	const docs = text.split(/^---/m).filter((d) => d.includes("!u!"));
	const names = /* @__PURE__ */ new Map();
	const transforms = [];
	const shapes = /* @__PURE__ */ new Map();
	for (const doc of docs) {
		const anchor = doc.match(/!u!\d+\s+&(\d+)/)?.[1];
		if (!anchor) continue;
		if (/GameObject:/.test(doc)) {
			const name = doc.match(/m_Name:\s*(.+)/)?.[1]?.trim() ?? "Object";
			const tag = doc.match(/m_TagString:\s*(.+)/)?.[1]?.trim() ?? "";
			names.set(anchor, {
				name,
				play: /player/i.test(name) || tag === "Player"
			});
		}
		if (/Transform:/.test(doc)) {
			const go = doc.match(/m_GameObject:\s*\{fileID:\s*(\d+)/)?.[1];
			const pos = vec(doc, "m_LocalPosition") ?? [
				0,
				0,
				0
			];
			const scale = vec(doc, "m_LocalScale") ?? [
				1,
				1,
				1
			];
			if (go) transforms.push({
				go,
				pos,
				scale
			});
		}
		const goRef = doc.match(/m_GameObject:\s*\{fileID:\s*(\d+)/)?.[1];
		if (goRef && /SphereCollider:/.test(doc)) shapes.set(goRef, "sphere");
		if (goRef && /BoxCollider:/.test(doc)) shapes.set(goRef, shapes.get(goRef) ?? "box");
	}
	const solids = [];
	let spawn = null;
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
			s: t.scale.map((n) => Math.max(.05, Math.abs(n))),
			c: colorFor(meta.name),
			spin: collect ? 1 : 0,
			collect
		});
	}
	if (!solids.length && !spawn) return null;
	return {
		title: fileName.replace(/\.(unity|prefab|txt)$/i, "") || "Unity scene",
		clear: [
			.08,
			.09,
			.11
		],
		camera: spawn ? [
			spawn[0] + 4,
			spawn[1] + 3,
			spawn[2] + 6
		] : [
			4,
			3,
			6
		],
		look: spawn ?? [
			0,
			.5,
			0
		],
		solids,
		play: spawn ? {
			spawn,
			yaw: 0
		} : void 0
	};
}
function vec(doc, key) {
	const m = doc.match(new RegExp(key + ":\\s*\\{x:\\s*([-\\d.]+),\\s*y:\\s*([-\\d.]+),\\s*z:\\s*([-\\d.]+)"));
	if (!m) return null;
	return [
		Number(m[1]),
		Number(m[2]),
		Number(m[3])
	];
}
function colorFor(name) {
	let h = 0;
	for (let i = 0; i < name.length; i++) h = h * 33 + name.charCodeAt(i) >>> 0;
	const palette = [
		[
			.88,
			.48,
			.24
		],
		[
			.93,
			.89,
			.8
		],
		[
			.22,
			.18,
			.14
		],
		[
			.55,
			.62,
			.38
		],
		[
			.45,
			.55,
			.62
		]
	];
	return palette[h % palette.length];
}
var UNITY_SAMPLE = `--- !u!1 &100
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
function u16(b, o) {
	return b[o] | b[o + 1] << 8;
}
function u32(b, o) {
	return (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0;
}
function cstr(b, o, max = 260) {
	let s = "";
	for (let i = 0; i < max && o + i < b.length; i++) {
		const c = b[o + i];
		if (!c) break;
		s += String.fromCharCode(c);
	}
	return s;
}
function rvaToOff(sections, rva) {
	for (const s of sections) {
		const span = Math.max(s.virtualSize, s.rawSize);
		if (rva >= s.va && rva < s.va + span) return s.raw + (rva - s.va);
	}
	return -1;
}
var MACHINES = {
	332: "x86",
	34404: "x64",
	43620: "ARM64",
	448: "ARM"
};
var SUBSYS = {
	1: "Native",
	2: "Windows GUI",
	3: "Windows console",
	9: "Windows CE"
};
function readImports(b, sections, dirRva, dirSize, pe32plus) {
	if (!dirRva || !dirSize) return [];
	const base = rvaToOff(sections, dirRva);
	if (base < 0) return [];
	const out = [];
	for (let i = 0; i < 64; i++) {
		const desc = base + i * 20;
		if (desc + 20 > b.length) break;
		const oft = u32(b, desc);
		const nameRva = u32(b, desc + 12);
		const ft = u32(b, desc + 16);
		if (!nameRva && !ft) break;
		const nameOff = rvaToOff(sections, nameRva);
		const dll = nameOff >= 0 ? cstr(b, nameOff) : "(unknown)";
		const thunkOff = rvaToOff(sections, oft || ft);
		const symbols = [];
		if (thunkOff >= 0) {
			const step = pe32plus ? 8 : 4;
			for (let t = 0; t < 48; t++) {
				const p = thunkOff + t * step;
				if (p + step > b.length) break;
				const lo = u32(b, p);
				const hi = pe32plus ? u32(b, p + 4) : 0;
				if (!lo && !hi) break;
				if (pe32plus ? hi & 2147483648 : lo & 2147483648) {
					symbols.push(`#${lo & 65535}`);
					continue;
				}
				const hintOff = rvaToOff(sections, lo);
				symbols.push(hintOff >= 0 ? cstr(b, hintOff + 2) : "?");
			}
		}
		out.push({
			dll,
			symbols
		});
	}
	return out;
}
function verdict(report) {
	if (report.fern) return report.fern.play ? "Fern payload with a playable character. Kiln is running it as WebGL." : "Fern payload found. Kiln translated it into a WebGL scene.";
	if (report.unity?.player) {
		const ver = report.unity.version ? ` Unity ${report.unity.version}` : "";
		return `Unity player detected (${report.unity.backend}${ver}). Kiln does not rewrite IL2CPP or Mono machine code. Drop the project's .unity scene, or a Fern-packed player, to run it in WebGL.`;
	}
	if (report.imports.map((d) => d.dll.toLowerCase()).some((d) => /d3d|opengl|gdi32|ddraw/.test(d))) return "This binary imports a Windows graphics stack. Kiln does not rewrite x86. Fern payloads and Unity YAML scenes become WebGL.";
	if (report.machine === "x86" || report.machine === "x64") return "Valid Windows PE, no Fern section. Machine code was not executed.";
	return "Not a Fern program. Kiln runs Fern scenes and Unity YAML scenes.";
}
function inspectPe(fileName, bytes) {
	const fern = decodeScene(bytes);
	const unity = scanUnity(bytes);
	const fail = (message) => ({
		fileName,
		bytes: bytes.length,
		machine: "—",
		bits: null,
		subsystem: "—",
		sections: [],
		imports: [],
		fern,
		unity,
		verdict: fern || unity?.player ? verdict({
			fileName,
			bytes: bytes.length,
			machine: "—",
			bits: null,
			subsystem: "—",
			sections: [],
			imports: [],
			fern,
			unity
		}) : message
	});
	if (bytes.length < 256 || bytes[0] !== 77 || bytes[1] !== 90) return fail(fern ? "" : "Not a Windows executable (missing MZ).");
	const lfanew = u32(bytes, 60);
	if (lfanew <= 0 || lfanew + 24 > bytes.length || u32(bytes, lfanew) !== 17744) return fail(fern ? "" : "MZ file, but the PE header is missing or truncated.");
	const machine = MACHINES[u16(bytes, lfanew + 4)] ?? `0x${u16(bytes, lfanew + 4).toString(16)}`;
	const nsec = u16(bytes, lfanew + 6);
	const optSize = u16(bytes, lfanew + 20);
	const opt = lfanew + 24;
	if (opt + 2 > bytes.length) return fail("Optional header truncated.");
	const magic = u16(bytes, opt);
	const pe32plus = magic === 523;
	const bits = magic === 267 ? 32 : pe32plus ? 64 : null;
	const subOff = pe32plus ? 68 : 68;
	const subsystem = SUBSYS[u16(bytes, opt + subOff)] ?? `subsystem ${u16(bytes, opt + subOff)}`;
	const secTable = opt + optSize;
	const sections = [];
	for (let i = 0; i < nsec && secTable + (i + 1) * 40 <= bytes.length; i++) {
		const s = secTable + i * 40;
		const name = cstr(bytes, s, 8);
		sections.push({
			name,
			virtualSize: u32(bytes, s + 8),
			va: u32(bytes, s + 12),
			rawSize: u32(bytes, s + 16),
			raw: u32(bytes, s + 20)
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
		sections: sections.map((s) => ({
			name: s.name,
			virtualSize: s.virtualSize,
			rawSize: s.rawSize
		})),
		imports,
		fern,
		unity
	};
	return {
		...partial,
		verdict: verdict(partial)
	};
}
var copper = [
	.88,
	.48,
	.24
];
var cream = [
	.93,
	.89,
	.8
];
var ink = [
	.22,
	.18,
	.14
];
var moss = [
	.55,
	.62,
	.38
];
var samples = [
	{
		id: "kiln",
		file: "kiln-yard.exe",
		blurb: "Still life. Three forms on a slab.",
		scene: {
			title: "Kiln Yard",
			clear: [
				.07,
				.06,
				.05
			],
			camera: [
				4.2,
				2.4,
				6.2
			],
			look: [
				0,
				.4,
				0
			],
			solids: [
				{
					kind: "box",
					p: [
						0,
						-.55,
						0
					],
					s: [
						6,
						.12,
						6
					],
					c: ink,
					spin: 0
				},
				{
					kind: "box",
					p: [
						-1.1,
						.35,
						.2
					],
					s: [
						.9,
						.9,
						.9
					],
					c: copper,
					spin: .6
				},
				{
					kind: "box",
					p: [
						.7,
						.55,
						-.4
					],
					s: [
						.7,
						1.3,
						.7
					],
					c: cream,
					spin: -.35
				},
				{
					kind: "sphere",
					p: [
						1.5,
						.45,
						1.1
					],
					s: [
						.55,
						.55,
						.55
					],
					c: moss,
					spin: .9
				}
			]
		}
	},
	{
		id: "lane",
		file: "copper-lane.exe",
		blurb: "A short colonnade.",
		scene: {
			title: "Copper Lane",
			clear: [
				.09,
				.1,
				.12
			],
			camera: [
				.2,
				1.6,
				7.5
			],
			look: [
				0,
				.8,
				-1
			],
			solids: [
				{
					kind: "box",
					p: [
						0,
						-.05,
						-2
					],
					s: [
						4.2,
						.08,
						10
					],
					c: [
						.16,
						.15,
						.14
					],
					spin: 0
				},
				...[
					-3,
					-1,
					1,
					3
				].flatMap((z, i) => [{
					kind: "box",
					p: [
						-1.3,
						.9,
						z
					],
					s: [
						.28,
						1.8,
						.28
					],
					c: i % 2 ? copper : cream,
					spin: 0
				}, {
					kind: "box",
					p: [
						1.3,
						.9,
						z
					],
					s: [
						.28,
						1.8,
						.28
					],
					c: i % 2 ? cream : copper,
					spin: 0
				}]),
				{
					kind: "sphere",
					p: [
						0,
						1.1,
						-1
					],
					s: [
						.42,
						.42,
						.42
					],
					c: moss,
					spin: 1.1
				}
			]
		}
	},
	{
		id: "unity",
		file: "courtyard.exe",
		blurb: "Playable Unity-style courtyard. Walk and collect both gems.",
		scene: {
			title: "Courtyard",
			clear: [
				.08,
				.09,
				.11
			],
			camera: [
				0,
				2,
				6
			],
			look: [
				0,
				.4,
				0
			],
			play: {
				spawn: [
					0,
					.45,
					3.2
				],
				yaw: 0
			},
			solids: [
				{
					kind: "box",
					name: "Floor",
					p: [
						0,
						-.1,
						0
					],
					s: [
						10,
						.2,
						10
					],
					c: ink,
					spin: 0
				},
				{
					kind: "box",
					name: "Crate",
					p: [
						-1.5,
						.5,
						0
					],
					s: [
						1,
						1,
						1
					],
					c: copper,
					spin: 0
				},
				{
					kind: "box",
					name: "Pillar",
					p: [
						1.6,
						1,
						-1
					],
					s: [
						.5,
						2,
						.5
					],
					c: cream,
					spin: 0
				},
				{
					kind: "sphere",
					name: "Gem",
					p: [
						0,
						.45,
						-2
					],
					s: [
						.4,
						.4,
						.4
					],
					c: moss,
					spin: 1.2,
					collect: true
				},
				{
					kind: "sphere",
					name: "GemB",
					p: [
						2.2,
						.4,
						1.4
					],
					s: [
						.35,
						.35,
						.35
					],
					c: [
						.45,
						.55,
						.62
					],
					spin: -1.1,
					collect: true
				}
			]
		}
	}
];
/** Synthetic Unity player header so the inspector can be tried without a real game. */
function fakeUnityPlayer() {
	const note = "MZ" + "\0".repeat(64) + "UnityPlayer.dll UnityEngine 2021.3.16f1 GameAssembly.dll Il2Cpp globalgamemanagers level0 scene Courtyard";
	return new TextEncoder().encode(note);
}
function Home() {
	const [scene, setScene] = (0, import_react.useState)(samples[2].scene);
	const [report, setReport] = (0, import_react.useState)(null);
	const [note, setNote] = (0, import_react.useState)("Courtyard is a playable Unity-style scene. Drag a .exe or a .unity file to convert another.");
	const [busy, setBusy] = (0, import_react.useState)(false);
	async function takeFile(file) {
		setBusy(true);
		try {
			const buf = new Uint8Array(await file.arrayBuffer());
			const text = new TextDecoder().decode(buf.slice(0, Math.min(buf.length, 15e5)));
			const yaml = /\.(unity|prefab|txt)$/i.test(file.name) ? parseUnityYaml(text, file.name) : null;
			if (yaml) {
				setScene(yaml);
				setReport(null);
				setNote(yaml.play ? `${file.name} became a WebGL level. Walk with W and turn with A and D.` : `${file.name} became a WebGL scene.`);
				return;
			}
			const pe = inspectPe(file.name, buf);
			setReport(pe);
			if (pe.fern) {
				setScene(pe.fern);
				setNote(pe.verdict);
			} else {
				setScene(null);
				setNote(pe.verdict);
			}
		} finally {
			setBusy(false);
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
			className: "flex flex-col gap-3",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm font-medium tracking-wide text-primary",
					children: "Windows to WebGL"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "font-display text-4xl text-fg sm:text-5xl",
					children: "Kiln"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "max-w-2xl text-muted",
					children: [
						"Drop a Fern program, a Unity ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-fg",
							children: ".unity"
						}),
						" scene, or a Windows player. Fern programs and Unity scenes run here as WebGL. Unity IL2CPP and Mono players are identified, not emulated."
					]
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "grid gap-6 lg:grid-cols-[320px_1fr]",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "flex flex-col gap-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
					className: "flex min-h-36 cursor-pointer flex-col items-start justify-center gap-2 rounded-xl border border-dashed border-border bg-surface px-4 py-5",
					onDragOver: (e) => e.preventDefault(),
					onDrop: (e) => {
						e.preventDefault();
						const f = e.dataTransfer.files?.[0];
						if (f) takeFile(f);
					},
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-medium text-fg",
							children: busy ? "Reading…" : "Drop an .exe or .unity"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-sm text-muted",
							children: "Stays in this browser. Nothing is uploaded."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							className: "sr-only",
							type: "file",
							accept: ".exe,.unity,.prefab,.txt",
							onChange: (e) => {
								const f = e.target.files?.[0];
								if (f) takeFile(f);
							}
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col gap-2",
					children: [
						samples.map((sample) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-xl border border-border bg-surface p-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-baseline justify-between gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "font-medium text-fg",
										children: sample.scene.title
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										className: "rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-ink",
										onClick: () => {
											setScene(sample.scene);
											setReport(null);
											setNote(sample.blurb);
										},
										children: "Run"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-1 text-sm text-muted",
									children: sample.blurb
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "mt-2 text-sm text-primary",
									onClick: () => downloadBytes(sample.file, packExe(sample.scene)),
									children: ["Download ", sample.file]
								})
							]
						}, sample.id)),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "rounded-xl border border-border bg-surface p-3",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "font-medium text-fg",
									children: "Unity scene file"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-1 text-sm text-muted",
									children: "A real Unity YAML courtyard. Same level as the playable sample."
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									className: "mt-2 text-sm text-primary",
									onClick: () => downloadBytes("Courtyard.unity", new TextEncoder().encode(UNITY_SAMPLE)),
									children: "Download Courtyard.unity"
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							className: "rounded-xl border border-border bg-surface-2 px-3 py-3 text-left text-sm text-fg",
							onClick: () => {
								const pe = inspectPe("UnityPlayer.exe", fakeUnityPlayer());
								setReport(pe);
								setScene(null);
								setNote(pe.verdict);
							},
							children: "Inspect a sample Unity player"
						})
					]
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "flex flex-col gap-4",
				children: [
					scene ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stage, { scene }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "min-h-[280px] rounded-xl border border-border bg-surface" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-muted",
						children: note
					}),
					report && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Report, { report })
				]
			})]
		})]
	});
}
function Report({ report }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "rounded-xl border border-border bg-surface p-4 text-sm",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "font-display text-2xl text-fg",
				children: report.fileName
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
				className: "mt-3 grid grid-cols-2 gap-2 text-muted sm:grid-cols-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: "Machine" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dd", {
						className: "text-fg",
						children: [report.machine, report.bits ? ` ${report.bits}` : ""]
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: "Subsystem" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
						className: "text-fg",
						children: report.subsystem
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: "Size" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dd", {
						className: "text-fg",
						children: [report.bytes.toLocaleString(), " bytes"]
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: "Unity" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
						className: "text-fg",
						children: report.unity?.player ? report.unity.backend : "No"
					})] })
				]
			}),
			report.unity?.version && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-2 text-muted",
				children: ["Version string ", report.unity.version]
			}),
			report.unity?.hints.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-1 text-muted",
				children: ["Names seen: ", report.unity.hints.join(", ")]
			}) : null,
			report.sections.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
				className: "mt-3 flex flex-wrap gap-2",
				children: report.sections.map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
					className: "rounded-md bg-surface-2 px-2 py-1 text-fg",
					children: s.name || "(unnamed)"
				}, s.name))
			}),
			report.imports.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
				className: "mt-3 flex flex-col gap-1 text-muted",
				children: report.imports.slice(0, 8).map((dll) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-fg",
						children: dll.dll
					}),
					" ",
					dll.symbols.slice(0, 6).join(", ")
				] }, dll.dll))
			})
		]
	});
}
//#endregion
export { Home as component };

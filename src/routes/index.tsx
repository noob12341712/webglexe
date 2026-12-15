import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Stage } from "@/components/stage";
import { downloadBytes, packExe, type Scene } from "@/lib/fern";
import { inspectPe, type PeReport } from "@/lib/pe";
import { fakeUnityPlayer, samples } from "@/lib/samples";
import { UNITY_SAMPLE, parseUnityYaml } from "@/lib/unity";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const [scene, setScene] = useState<Scene | null>(samples[2].scene);
  const [report, setReport] = useState<PeReport | null>(null);
  const [note, setNote] = useState("Courtyard is a playable Unity-style scene. Drag a .exe or a .unity file to convert another.");
  const [busy, setBusy] = useState(false);

  async function takeFile(file: File) {
    setBusy(true);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const text = new TextDecoder().decode(buf.slice(0, Math.min(buf.length, 1_500_000)));
      const yaml = /\.(unity|prefab|txt)$/i.test(file.name) ? parseUnityYaml(text, file.name) : null;
      if (yaml) {
        setScene(yaml);
        setReport(null);
        setNote(
          yaml.play
            ? `${file.name} became a WebGL level. Walk with W and turn with A and D.`
            : `${file.name} became a WebGL scene.`,
        );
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

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-medium tracking-wide text-primary">Windows to WebGL</p>
        <h1 className="font-display text-4xl text-fg sm:text-5xl">Kiln</h1>
        <p className="max-w-2xl text-muted">
          Drop a Fern program, a Unity <span className="text-fg">.unity</span> scene, or a Windows player. Fern programs and Unity scenes run here as WebGL. Unity IL2CPP and Mono players are identified, not emulated.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <section className="flex flex-col gap-4">
          <label
            className="flex min-h-36 cursor-pointer flex-col items-start justify-center gap-2 rounded-xl border border-dashed border-border bg-surface px-4 py-5"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) void takeFile(f);
            }}
          >
            <span className="font-medium text-fg">{busy ? "Reading…" : "Drop an .exe or .unity"}</span>
            <span className="text-sm text-muted">Stays in this browser. Nothing is uploaded.</span>
            <input
              className="sr-only"
              type="file"
              accept=".exe,.unity,.prefab,.txt"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void takeFile(f);
              }}
            />
          </label>

          <div className="flex flex-col gap-2">
            {samples.map((sample) => (
              <div key={sample.id} className="rounded-xl border border-border bg-surface p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-medium text-fg">{sample.scene.title}</h2>
                  <button
                    type="button"
                    className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-ink"
                    onClick={() => {
                      setScene(sample.scene);
                      setReport(null);
                      setNote(sample.blurb);
                    }}
                  >
                    Run
                  </button>
                </div>
                <p className="mt-1 text-sm text-muted">{sample.blurb}</p>
                <button
                  type="button"
                  className="mt-2 text-sm text-primary"
                  onClick={() => downloadBytes(sample.file, packExe(sample.scene))}
                >
                  Download {sample.file}
                </button>
              </div>
            ))}
            <div className="rounded-xl border border-border bg-surface p-3">
              <h2 className="font-medium text-fg">Unity scene file</h2>
              <p className="mt-1 text-sm text-muted">A real Unity YAML courtyard. Same level as the playable sample.</p>
              <button
                type="button"
                className="mt-2 text-sm text-primary"
                onClick={() => downloadBytes("Courtyard.unity", new TextEncoder().encode(UNITY_SAMPLE))}
              >
                Download Courtyard.unity
              </button>
            </div>
            <button
              type="button"
              className="rounded-xl border border-border bg-surface-2 px-3 py-3 text-left text-sm text-fg"
              onClick={() => {
                const pe = inspectPe("UnityPlayer.exe", fakeUnityPlayer());
                setReport(pe);
                setScene(null);
                setNote(pe.verdict);
              }}
            >
              Inspect a sample Unity player
            </button>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          {scene ? <Stage scene={scene} /> : <div className="min-h-[280px] rounded-xl border border-border bg-surface" />}
          <p className="text-sm text-muted">{note}</p>
          {report && <Report report={report} />}
        </section>
      </div>
    </main>
  );
}

function Report({ report }: { report: PeReport }) {
  return (
    <article className="rounded-xl border border-border bg-surface p-4 text-sm">
      <h2 className="font-display text-2xl text-fg">{report.fileName}</h2>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-muted sm:grid-cols-4">
        <div><dt>Machine</dt><dd className="text-fg">{report.machine}{report.bits ? ` ${report.bits}` : ""}</dd></div>
        <div><dt>Subsystem</dt><dd className="text-fg">{report.subsystem}</dd></div>
        <div><dt>Size</dt><dd className="text-fg">{report.bytes.toLocaleString()} bytes</dd></div>
        <div><dt>Unity</dt><dd className="text-fg">{report.unity?.player ? report.unity.backend : "No"}</dd></div>
      </dl>
      {report.unity?.version && <p className="mt-2 text-muted">Version string {report.unity.version}</p>}
      {report.unity?.hints.length ? (
        <p className="mt-1 text-muted">Names seen: {report.unity.hints.join(", ")}</p>
      ) : null}
      {report.sections.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {report.sections.map((s) => (
            <li key={s.name} className="rounded-md bg-surface-2 px-2 py-1 text-fg">{s.name || "(unnamed)"}</li>
          ))}
        </ul>
      )}
      {report.imports.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1 text-muted">
          {report.imports.slice(0, 8).map((dll) => (
            <li key={dll.dll}>
              <span className="text-fg">{dll.dll}</span> {dll.symbols.slice(0, 6).join(", ")}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

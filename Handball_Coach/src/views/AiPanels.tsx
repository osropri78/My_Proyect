import { useState } from "react";
import { Sparkles } from "lucide-react";
import type { Rec } from "../../shared/types";
import type { MatchOutput, RivalOutput } from "../../worker/ai/schemas";
import { askAi } from "../ai/client";
import { buildMatchPayload, restoreNames } from "../ai/anonymize";
import { Btn } from "../ui";

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row spread">
          <h2>{title}</h2>
          <Btn onClick={onClose}>Cerrar</Btn>
        </div>
        {children}
      </div>
    </div>
  );
}

const list = (items: string[]) => (
  <ul>
    {items.map((t, i) => (
      <li key={i}>{t}</li>
    ))}
  </ul>
);

/** Análisis del partido. Solo se envían dorsales, puestos y estadísticas: nunca nombres. */
export function MatchAnalysis({
  match,
  players,
  save,
  disabled,
}: {
  match: Rec;
  players: Rec[];
  save: (m: Rec) => void;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ text: MatchOutput } | null>(null);

  async function run() {
    setBusy(true);
    setError("");
    const { payload, names } = buildMatchPayload(match, players);
    const r = await askAi<MatchOutput>("match", payload);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    const fix = (s: string) => restoreNames(s, names);
    setResult({
      text: {
        summary: fix(r.data.summary),
        strengths: r.data.strengths.map(fix),
        improvements: r.data.improvements.map(fix),
        players: r.data.players.map((p) => ({ ref: fix(p.ref), note: fix(p.note) })),
      },
    });
  }

  const asNotes = (t: MatchOutput) =>
    [
      "Análisis IA: " + t.summary,
      t.strengths.length ? "Fortalezas: " + t.strengths.join("; ") : "",
      t.improvements.length ? "A mejorar: " + t.improvements.join("; ") : "",
      ...t.players.map((p) => `${p.ref}: ${p.note}`),
    ]
      .filter(Boolean)
      .join("\n");

  return (
    <div className="card section">
      <div className="row spread">
        <h2>Análisis</h2>
        <Btn disabled={busy || !(match.events || []).length} onClick={run}>
          <Sparkles size={16} /> {busy ? "Pensando…" : "Analizar con IA"}
        </Btn>
      </div>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      <p className="muted small">Se envían dorsales y estadísticas, no los nombres de los jugadores.</p>
      {result && (
        <Modal title="Análisis del partido" onClose={() => setResult(null)}>
          <p>{result.text.summary}</p>
          {!!result.text.strengths.length && (
            <>
              <h3>Fortalezas</h3>
              {list(result.text.strengths)}
            </>
          )}
          {!!result.text.improvements.length && (
            <>
              <h3>A mejorar</h3>
              {list(result.text.improvements)}
            </>
          )}
          {!!result.text.players.length && (
            <>
              <h3>Jugadores</h3>
              {list(result.text.players.map((p) => `${p.ref}: ${p.note}`))}
            </>
          )}
          <div className="form-actions">
            <Btn
              primary
              disabled={disabled}
              onClick={() => {
                const prev = match.notes ? String(match.notes) + "\n\n" : "";
                save({ ...match, notes: prev + asNotes(result.text) });
                setResult(null);
              }}
            >
              Guardar en notas del partido
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

/** Plan de partido contra un rival, a partir de las observaciones guardadas. */
export function RivalPlan({ rival, save, disabled }: { rival: Rec; save: (r: Rec) => void; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RivalOutput | null>(null);
  const field = (v: unknown, max: number) => (v ? String(v).slice(0, max) : undefined);

  async function run() {
    setBusy(true);
    setError("");
    const r = await askAi<RivalOutput>("rival", {
      name: field(rival.name, 200),
      system: field(rival.system, 500),
      strengths: field(rival.strengths, 2000),
      weaknesses: field(rival.weaknesses, 2000),
      notes: field(rival.notes, 2000),
    });
    setBusy(false);
    if (r.ok) setResult(r.data);
    else setError(r.error);
  }

  return (
    <>
      <Btn disabled={busy} onClick={run}>
        <Sparkles size={16} /> {busy ? "Pensando…" : "Plan con IA"}
      </Btn>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {result && (
        <Modal title={`Plan contra ${rival.name || "el rival"}`} onClose={() => setResult(null)}>
          <p style={{ whiteSpace: "pre-wrap" }}>{result.plan}</p>
          {!!result.keys.length && (
            <>
              <h3>Claves</h3>
              {list(result.keys)}
            </>
          )}
          <div className="form-actions">
            <Btn
              primary
              disabled={disabled}
              onClick={() => {
                const keys = result.keys.length ? "\n" + result.keys.map((k) => "• " + k).join("\n") : "";
                save({ ...rival, plan: result.plan + keys });
                setResult(null);
              }}
            >
              Copiar al plan de partido
            </Btn>
          </div>
        </Modal>
      )}
    </>
  );
}

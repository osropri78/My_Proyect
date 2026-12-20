import { useEffect, useRef, useState } from "react";
import { Play, Plus, Trash2, Undo2 } from "lucide-react";
import type { Rec } from "../../shared/types";
import { Btn, Empty, PageHead, uid } from "../ui";

const defaultNodes = (formation: string) => {
  const a = [
      [95, 175],
      [125, 250],
      [235, 280],
      [365, 250],
      [395, 175],
      [255, 145],
    ],
    defs =
      formation === "5:1"
        ? [
            [100, 130],
            [170, 110],
            [250, 105],
            [330, 110],
            [400, 130],
            [250, 185],
          ]
        : formation === "3:2:1"
          ? [
              [140, 130],
              [250, 105],
              [360, 130],
              [175, 180],
              [325, 180],
              [250, 245],
            ]
          : [
              [95, 125],
              [155, 110],
              [215, 104],
              [285, 104],
              [345, 110],
              [405, 125],
            ];
  return [
    ...defs.map(([x, y], i) => ({ id: "d" + i, x, y, label: "" + (i + 1), side: "d" })),
    ...a.map(([x, y], i) => ({ id: "a" + i, x, y, label: "" + (i + 1), side: "a" })),
    { id: "g", x: 250, y: 55, label: "P", side: "g" },
    { id: "b", x: 245, y: 265, label: "", side: "b" },
  ];
};
export function Tactics({ plays, save, remove, edit }: any) {
  const [formation, setFormation] = useState("6:0"),
    [nodes, setNodes] = useState<Rec[]>(defaultNodes("6:0")),
    [lines, setLines] = useState<Rec[]>([]),
    [draw, setDraw] = useState(false),
    [name, setName] = useState(""),
    [selected, setSelected] = useState(""),
    [frames, setFrames] = useState<any[]>([]),
    [playing, setPlaying] = useState(false);
  const ref = useRef<SVGSVGElement>(null),
    drag = useRef<any>(null),
    start = useRef<any>(null),
    playTimer = useRef<any>(null);
  useEffect(() => () => clearInterval(playTimer.current), []);
  const point = (e: any) => {
    let r = ref.current!.getBoundingClientRect();
    return {
      x: Math.max(14, Math.min(486, ((e.clientX - r.left) * 500) / r.width)),
      y: Math.max(15, Math.min(320, ((e.clientY - r.top) * 340) / r.height)),
    };
  };
  function onDown(e: any, id?: string) {
    e.preventDefault();
    ref.current?.setPointerCapture(e.pointerId);
    if (draw) start.current = point(e);
    else if (id) drag.current = id;
  }
  function onMove(e: any) {
    if (drag.current !== null) {
      let p = point(e);
      setNodes((old) => old.map((n) => (n.id === drag.current ? { ...n, ...p } : n)));
    }
  }
  function onUp(e: any) {
    if (start.current) {
      let p = point(e);
      setLines((l) => [...l, { from: start.current, to: p }]);
      start.current = null;
    }
    drag.current = null;
  }
  function replay() {
    if (!frames.length) return;
    clearInterval(playTimer.current);
    let i = 0;
    setPlaying(true);
    setNodes(frames[0].nodes);
    setLines(frames[0].lines);
    playTimer.current = setInterval(() => {
      i++;
      if (i >= frames.length) {
        clearInterval(playTimer.current);
        setPlaying(false);
        return;
      }
      setNodes(frames[i].nodes);
      setLines(frames[i].lines);
    }, 1000);
  }
  return (
    <>
      <PageHead title="Pizarra táctica" sub="Coloca jugadores, traza movimientos y guarda secuencias." />
      <div className="grid two">
        <div className="card court-card">
          <div className="board-tools">
            <select
              value={formation}
              onChange={(e) => {
                setFormation(e.target.value);
                setNodes(defaultNodes(e.target.value));
                setLines([]);
              }}
            >
              <option>6:0</option>
              <option>5:1</option>
              <option>3:2:1</option>
            </select>
            <Btn cls={!draw ? "on" : ""} onClick={() => setDraw(false)}>
              Mover
            </Btn>
            <Btn cls={draw ? "on" : ""} onClick={() => setDraw(true)}>
              Dibujar
            </Btn>
            <Btn onClick={() => setLines((x) => x.slice(0, -1))}>
              <Undo2 size={16} /> Línea
            </Btn>
            <Btn
              onClick={() => {
                setNodes(defaultNodes(formation));
                setLines([]);
                setFrames([]);
              }}
            >
              Restablecer
            </Btn>
          </div>
          <svg
            ref={ref}
            className="court"
            viewBox="0 0 500 340"
            onPointerDown={(e) => onDown(e)}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => {
              drag.current = null;
              start.current = null;
            }}
          >
            <defs>
              <marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
                <path d="M0 0L6 3L0 6Z" fill="#153d3e" />
              </marker>
            </defs>
            <rect x="10" y="15" width="480" height="315" fill="#d9af7a" stroke="white" strokeWidth="2" />
            <path d="M90 15V37Q90 95 185 95H315Q410 95 410 37V15" fill="#3c858f" stroke="#fff" strokeWidth="2" />
            <path
              d="M30 15V67Q30 155 160 155H340Q470 155 470 67V15"
              fill="none"
              stroke="#fff"
              strokeWidth="2"
              strokeDasharray="7 7"
            />
            <path d="M215 15V3H285V15M240 118H260" stroke="white" strokeWidth="4" fill="none" />
            {lines.map((l, i) => (
              <line
                key={i}
                x1={l.from.x}
                y1={l.from.y}
                x2={l.to.x}
                y2={l.to.y}
                stroke="#153d3e"
                strokeWidth="3"
                markerEnd="url(#arrow)"
              />
            ))}
            {nodes.map((n) => (
              <g
                key={n.id}
                className="court-token"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onDown(e, n.id);
                }}
              >
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={n.side === "b" ? 6 : 13}
                  fill={
                    n.side === "d" ? "#1559a1" : n.side === "a" ? "#bd3434" : n.side === "g" ? "#f1bd45" : "#fef4d4"
                  }
                  stroke="#fff"
                  strokeWidth="2"
                />
                <text
                  x={n.x}
                  y={n.y + 4}
                  fontSize="11"
                  fill={n.side === "g" ? "#123" : "white"}
                  textAnchor="middle"
                  pointerEvents="none"
                >
                  {n.label}
                </text>
              </g>
            ))}
          </svg>
          <p className="muted" style={{ padding: 8 }}>
            Azul: defensa · Rojo: ataque · Amarillo: portero
          </p>
        </div>
        <div className="card">
          <h2>Secuencia y jugadas</h2>
          <label>
            Nombre de la jugada
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Cruce central y lateral" />
          </label>
          <div className="row section">
            <Btn onClick={() => setFrames((f) => [...f, { nodes, lines }])}>
              <Plus size={16} /> Capturar paso ({frames.length})
            </Btn>
            <Btn onClick={replay} disabled={!frames.length || playing}>
              <Play size={16} /> Reproducir
            </Btn>
            <Btn onClick={() => setFrames([])}>Borrar pasos</Btn>
          </div>
          <div className="row section">
            <Btn
              primary
              disabled={!name.trim()}
              onClick={() => {
                save({ id: selected || uid(), name, formation, nodes, lines, frames });
                setSelected("");
                setName("");
              }}
            >
              Guardar jugada
            </Btn>
            <Btn
              onClick={() => {
                setSelected("");
                setName("");
                setNodes(defaultNodes(formation));
                setLines([]);
                setFrames([]);
              }}
            >
              Nueva
            </Btn>
          </div>
          <div className="section">
            <h2>Mis jugadas</h2>
            {plays.length ? (
              plays.map((p: Rec) => (
                <div className="list-row" key={p.id}>
                  <div>
                    <strong>{p.name}</strong>
                    <p className="muted">
                      {p.formation} · {p.frames?.length || 0} pasos
                    </p>
                  </div>
                  <div className="row">
                    <Btn
                      onClick={() => {
                        setSelected(p.id);
                        setName(p.name);
                        setFormation(p.formation);
                        setNodes(p.nodes);
                        setLines(p.lines);
                        setFrames(p.frames || []);
                      }}
                    >
                      Abrir
                    </Btn>
                    <Btn cls="danger" onClick={() => remove(p.id)}>
                      <Trash2 size={16} />
                    </Btn>
                  </div>
                </div>
              ))
            ) : (
              <Empty>Guarda tu primera jugada.</Empty>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

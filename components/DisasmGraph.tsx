"use client";

/**
 * IDA-style graph view of an objdump listing, shown in a modal.
 * Open it from a writeup link to `#disasm:<name>` or `#disasm:<name>:<function>`.
 * React port of the original Astro component (same markup + pan/zoom behaviour).
 */
import { useEffect, useMemo, useRef } from "react";
import { graphsFromObjdump, FONT, mnemPad } from "@/lib/disasm";

interface Props {
  name: string; // writeup name, e.g. "kyc" (dialog id becomes disasm-kyc)
  title: string;
  asm?: string; // objdump output; undefined -> show how to generate it
  registerOpen?: (open: (fn?: string) => void) => void;
}

const PAD_X = 10;
const PAD_Y = 8;
const baseline = FONT.lineH - 4;

export default function DisasmGraph({ name, title, asm, registerOpen }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const graphs = useMemo(() => (asm ? graphsFromObjdump(asm) : []), [asm]);
  const hasGraph = useMemo(() => new Set(graphs.map((g) => g.name)), [graphs]);
  const initial = useMemo(
    () => graphs.find((g) => g.name === "main")?.name ?? graphs[0]?.name,
    [graphs],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    type Cam = { x: number; y: number; k: number };
    const viewport = dialog.querySelector<HTMLElement>(".disasm-viewport");
    const tabs = [...dialog.querySelectorAll<HTMLButtonElement>(".disasm-tab")];
    const svgs = [...dialog.querySelectorAll<SVGSVGElement>(".disasm-svg")];
    const cams = new Map<string, Cam>();
    let active = dialog.dataset.initial ?? "";

    const svgOf = (fn: string) => svgs.find((s) => s.dataset.fn === fn);
    const apply = () => {
      const svg = svgOf(active);
      const cam = cams.get(active);
      if (svg && cam)
        svg
          .querySelector(".cam")!
          .setAttribute("transform", `translate(${cam.x},${cam.y}) scale(${cam.k})`);
    };
    const fit = (force = false) => {
      const svg = svgOf(active);
      if (!svg || !viewport) return;
      const w = +svg.dataset.w!,
        h = +svg.dataset.h!;
      const vw = viewport.clientWidth,
        vh = viewport.clientHeight;
      const k = Math.min(1, (vw - 40) / w, (vh - 40) / h);
      const cam =
        force || k >= 0.6
          ? { k, x: (vw - w * k) / 2, y: Math.max(20, (vh - h * k) / 2) }
          : { k: 0.8, x: (vw - w * 0.8) / 2, y: 20 };
      cams.set(active, cam);
      apply();
    };
    const zoomAt = (factor: number, px: number, py: number) => {
      const cam = cams.get(active);
      if (!cam) return;
      const k = Math.min(3, Math.max(0.15, cam.k * factor));
      cam.x = px - ((px - cam.x) * k) / cam.k;
      cam.y = py - ((py - cam.y) * k) / cam.k;
      cam.k = k;
      apply();
    };

    const select = (fn: string) => {
      if (!svgOf(fn)) return;
      active = fn;
      tabs.forEach((t) => t.setAttribute("aria-selected", String(t.dataset.fn === fn)));
      svgs.forEach((s) => s.toggleAttribute("hidden", s.dataset.fn !== fn));
      cams.has(fn) ? apply() : fit();
    };

    const onTab = (t: HTMLButtonElement) => () => select(t.dataset.fn!);
    const tabHandlers = tabs.map((t) => {
      const h = onTab(t);
      t.addEventListener("click", h);
      return [t, h] as const;
    });
    const close = () => dialog.close();
    const closeBtn = dialog.querySelector<HTMLButtonElement>("[data-disasm-close]");
    closeBtn?.addEventListener("click", close);
    const onBackdrop = (e: MouseEvent) => {
      if (e.target === dialog) dialog.close();
    };
    dialog.addEventListener("click", onBackdrop);

    const zoomBtns = [...dialog.querySelectorAll<HTMLButtonElement>("[data-zoom]")];
    const zoomHandlers = zoomBtns.map((b) => {
      const h = () => {
        if (!viewport) return;
        const z = b.dataset.zoom;
        if (z === "fit") return fit(true);
        zoomAt(z === "in" ? 1.25 : 0.8, viewport.clientWidth / 2, viewport.clientHeight / 2);
      };
      b.addEventListener("click", h);
      return [b, h] as const;
    });

    const cleanups: (() => void)[] = [];
    if (viewport) {
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const cam = cams.get(active);
        if (!cam) return;
        const r = viewport.getBoundingClientRect();
        if (e.ctrlKey || e.metaKey)
          zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
        else (cam.x -= e.deltaX), (cam.y -= e.deltaY), apply();
      };
      viewport.addEventListener("wheel", onWheel, { passive: false });
      cleanups.push(() => viewport.removeEventListener("wheel", onWheel));

      let drag: { x: number; y: number; moving: boolean } | null = null;
      const onDown = (e: PointerEvent) => {
        if (e.button === 0) drag = { x: e.clientX, y: e.clientY, moving: false };
      };
      const onMove = (e: PointerEvent) => {
        const cam = cams.get(active);
        if (!drag || !cam) return;
        if (!drag.moving) {
          if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
          drag.moving = true;
          viewport.setPointerCapture(e.pointerId);
          viewport.classList.add("dragging");
        }
        cam.x += e.clientX - drag.x;
        cam.y += e.clientY - drag.y;
        drag.x = e.clientX;
        drag.y = e.clientY;
        apply();
      };
      const end = () => ((drag = null), viewport.classList.remove("dragging"));
      const onKey = (e: KeyboardEvent) => {
        const cam = cams.get(active);
        const step = 60;
        const moves: Record<string, [number, number]> = {
          ArrowLeft: [step, 0],
          ArrowRight: [-step, 0],
          ArrowUp: [0, step],
          ArrowDown: [0, -step],
        };
        if (cam && moves[e.key]) {
          e.preventDefault();
          cam.x += moves[e.key][0];
          cam.y += moves[e.key][1];
          apply();
        } else if (e.key === "+" || e.key === "=")
          zoomAt(1.25, viewport.clientWidth / 2, viewport.clientHeight / 2);
        else if (e.key === "-")
          zoomAt(0.8, viewport.clientWidth / 2, viewport.clientHeight / 2);
      };
      viewport.addEventListener("pointerdown", onDown);
      viewport.addEventListener("pointermove", onMove);
      viewport.addEventListener("pointerup", end);
      viewport.addEventListener("pointercancel", end);
      viewport.addEventListener("keydown", onKey);
      cleanups.push(
        () => viewport.removeEventListener("pointerdown", onDown),
        () => viewport.removeEventListener("pointermove", onMove),
        () => viewport.removeEventListener("pointerup", end),
        () => viewport.removeEventListener("pointercancel", end),
        () => viewport.removeEventListener("keydown", onKey),
      );
    }

    const open = (fn?: string) => {
      if (!dialog.open) dialog.showModal();
      select(fn && svgOf(fn) ? fn : active); // layout needs the dialog visible to measure
    };
    registerOpen?.(open);

    return () => {
      tabHandlers.forEach(([t, h]) => t.removeEventListener("click", h));
      closeBtn?.removeEventListener("click", close);
      dialog.removeEventListener("click", onBackdrop);
      zoomHandlers.forEach(([b, h]) => b.removeEventListener("click", h));
      cleanups.forEach((fn) => fn());
    };
  }, [graphs, registerOpen]);

  return (
    <dialog
      ref={dialogRef}
      className="disasm-modal"
      id={`disasm-${name}`}
      aria-label={`Disassembly graph: ${title}`}
      data-initial={initial}
    >
      <div className="disasm-bar">
        <div className="disasm-tabs" role="tablist" aria-label="Function">
          {graphs.map((g) => (
            <button
              key={g.name}
              type="button"
              role="tab"
              className="disasm-tab"
              data-fn={g.name}
              aria-selected={g.name === initial ? "true" : "false"}
            >
              {g.name}
            </button>
          ))}
        </div>
        <div className="disasm-tools">
          {graphs.length > 0 && (
            <>
              <span className="disasm-legend">
                <i className="k-taken" />taken <i className="k-fall" />not taken{" "}
                <i className="k-jump" />jump
              </span>
              <button type="button" className="disasm-btn" data-zoom="out" aria-label="Zoom out">
                −
              </button>
              <button type="button" className="disasm-btn" data-zoom="in" aria-label="Zoom in">
                +
              </button>
              <button type="button" className="disasm-btn disasm-fit" data-zoom="fit">
                fit
              </button>
            </>
          )}
          <button
            type="button"
            className="disasm-btn"
            data-disasm-close
            aria-label="Close disassembly"
          >
            ×
          </button>
        </div>
      </div>

      {graphs.length === 0 ? (
        <div className="disasm-empty">
          <p>
            No disassembly for <code>{name}</code> yet. Generate it with:
          </p>
          <pre>{`objdump -d --no-show-raw-insn -M intel ${name} > ${name}.asm`}</pre>
        </div>
      ) : (
        <div
          className="disasm-viewport"
          tabIndex={0}
          aria-label="Graph. Drag to pan, pinch or ctrl+scroll to zoom."
        >
          {graphs.map((g) => (
            <svg
              key={g.name}
              className="disasm-svg"
              data-fn={g.name}
              data-w={g.width}
              data-h={g.height}
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                {(["taken", "fall", "jump"] as const).map((k) => (
                  <marker
                    key={k}
                    id={`arr-${name}-${g.name}-${k}`}
                    className={`k-${k}`}
                    viewBox="0 0 10 10"
                    refX="5"
                    refY="5"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path d="M0,0 L10,5 L0,10 z" />
                  </marker>
                ))}
              </defs>
              <g className="cam">
                {g.edges.map((e, ei) => (
                  <path
                    key={ei}
                    className={`edge k-${e.kind}`}
                    d={e.d}
                    markerEnd={`url(#arr-${name}-${g.name}-${e.kind})`}
                  />
                ))}
                {g.nodes.map((n) => (
                  <g key={n.id} transform={`translate(${n.x},${n.y})`}>
                    <rect className="blk" width={n.w} height={n.h} rx="4" />
                    <text className="blk-text" x={PAD_X} y={PAD_Y + baseline}>
                      <tspan className="lbl">{n.label}</tspan>
                      {n.lines.map((l, i) => (
                        <tspan key={i} x={PAD_X} y={PAD_Y + baseline + (i + 1) * FONT.lineH}>
                          <tspan className="mn">{l.mnem.padEnd(mnemPad)}</tspan>
                          {l.isFunc && hasGraph.has(l.ops) ? (
                            <a className="fn-link" href={`#disasm:${name}:${l.ops}`} aria-label={`Show ${l.ops}`}>
                              <tspan className="op fn">{l.ops}</tspan>
                            </a>
                          ) : (
                            <tspan className={l.isFunc ? "op fn" : "op"}>{l.ops}</tspan>
                          )}
                          {l.comment ? <tspan className="cm">{"  " + l.comment}</tspan> : null}
                        </tspan>
                      ))}
                    </text>
                  </g>
                ))}
              </g>
            </svg>
          ))}
        </div>
      )}
    </dialog>
  );
}

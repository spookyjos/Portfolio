"use client";

import { useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import DisasmGraph from "./DisasmGraph";
import type { Writeup } from "@/lib/writeups";

export default function WriteupsClient({ writeups }: { writeups: Writeup[] }) {
  // One dialog + one graph-opener per writeup, keyed by writeup name.
  const dialogs = useRef<Record<string, HTMLDialogElement | null>>({});
  const openers = useRef<Record<string, (fn?: string) => void>>({});

  // Any link to #disasm:<name>[:<function>] opens the matching graph (from the writeup Markdown).
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#disasm:"]');
      if (!a) return;
      const [, name, fn] = a.getAttribute("href")!.split(":");
      const open = openers.current[name];
      if (!open) return;
      e.preventDefault();
      open(fn);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return (
    <section id="WRITEUPS" className="scroll-mt-24 py-20">
      <div className="mx-auto max-w-7xl px-6">
        <h2 className="text-3xl font-semibold tracking-tight mb-12">Writeups</h2>

        <div className="grid-2">
          {writeups.map((w) => (
            <article key={w.name} className="card">
              <div>
                <div className="more" style={{ marginTop: 0, marginBottom: ".5rem" }}>
                  {w.tag}
                </div>
                <h3>{w.title}</h3>
                <p className="body">{w.summary}</p>
              </div>
              <button
                type="button"
                className="more card-open"
                aria-haspopup="dialog"
                onClick={() => dialogs.current[w.name]?.showModal()}
              >
                Read writeup →
              </button>
            </article>
          ))}
        </div>
      </div>

      {writeups.map((w) => (
        <dialog
          key={w.name}
          ref={(el) => {
            dialogs.current[w.name] = el;
          }}
          className="writeup-modal"
          aria-label={w.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.close();
          }}
        >
          <div className="writeup-modal-inner">
            <header className="writeup-modal-head">
              <div>
                <div className="writeup-modal-tag">{w.tag}</div>
                <h2>{w.title}</h2>
              </div>
              <button
                type="button"
                className="writeup-modal-close"
                aria-label="Close writeup"
                onClick={() => dialogs.current[w.name]?.close()}
              >
                ×
              </button>
            </header>
            <div className="writeup-modal-body">
              <div className="prose">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    // Resolve images stored alongside the writeup: a relative src
                    // like "diagram.png" -> "/writeups/<slug>/diagram.png".
                    img: ({ src, alt, ...props }) => {
                      let s = typeof src === "string" ? src : "";
                      if (s && !/^(https?:)?\/\//.test(s) && !s.startsWith("/")) {
                        s = `/writeups/${w.name}/${s.replace(/^\.\//, "")}`;
                      }
                      // eslint-disable-next-line @next/next/no-img-element
                      return <img src={s} alt={alt ?? ""} {...props} />;
                    },
                  }}
                >
                  {w.md}
                </ReactMarkdown>
              </div>
            </div>
          </div>
        </dialog>
      ))}

      {writeups.map((w) => (
        <DisasmGraph
          key={w.name}
          name={w.name}
          title={w.title}
          asm={w.asm}
          registerOpen={(open) => {
            openers.current[w.name] = open;
          }}
        />
      ))}
    </section>
  );
}

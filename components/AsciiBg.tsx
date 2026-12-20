"use client";

import { useEffect, useRef } from 'react';

const DEF_C = 150;
const DEF_R = 80;

function rng(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function frameString(
  cols: number,
  rows: number,
  seed: number,
  time: number,
  ringX = cols / 2,
  ringY = rows / 2,
): string {
  const rnd = rng(seed * 3629 + 37);
  const cx = cols / 2;
  const cy = rows / 2;
  const phase = time / 50;
  const scanY = Math.floor(((time / 700) % 1) * rows);
  const streakX = Math.floor(time / 26);
  const lines: string[] = [];

  for (let y = 0; y < rows; y++) {
    let s = '';
    for (let x = 0; x < cols; x++) {
      const u = (x - cx) / cx;
      const v = (y - cy) / cy;
      const w =
        Math.sin(u * 5 + phase) * Math.cos(v * 4 - phase * 0.8) +
        Math.sin(u * 9 - phase * 1.7) * 0.35 +
        Math.cos(v * 7 + phase * 1.2) * 0.2;
      const d = rnd();
      // Ring is centred on (ringX, ringY) so it follows the avatar while scrolling.
      const ring = Math.abs(Math.hypot((x - ringX) / cx, (y - ringY) / cy) * 2 - 0.6) < 0.12;
      const scan = y === scanY;
      const streak = (x - streakX) % 17 === 0 && d > 0.55;

      if (scan) s += '@';
      else if (ring && d < 0.92) s += '@';
      else if (w > 1.35) s += '#';
      else if (w > 0.95) s += '%';
      else if (streak) s += '|';
      else if (w > 0.55) s += '&';
      else if (d > 0.9) s += '~';
      else if (d > 0.78) s += '+';
      else if (d > 0.66) s += '.';
      else if (d > 0.56 && (x + seed) % 9 === 0) s += '/';
      else if (d > 0.5 && (x - seed) % 13 === 0) s += '\\';
      else if (w > 0.05 && d > 0.4) s += ':';
      else s += ' ';
    }
    lines.push(s);
  }
  return lines.join('\n');
}

// Server-rendered / no-JS fallback (150×80 fills the viewport via CSS units).
const INITIAL = frameString(DEF_C, DEF_R, 0, 0);

/**
 * Dynamic, full-viewport ASCII background. Runs a continuous animation and is
 * re-keyed by scroll progress so the pattern morphs as you scroll.
 */
export default function AsciiBg() {
  const ref = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const el = ref.current!;
    let cols = DEF_C;
    let rows = DEF_R;
    let cw = 6;
    let ch = 12;

    el.style.fontSize = '10px';
    el.style.lineHeight = '12px';

    const measure = () => {
      const probe = document.createElement('span');
      probe.style.position = 'absolute';
      probe.style.visibility = 'hidden';
      probe.style.whiteSpace = 'pre';
      probe.textContent = 'M'.repeat(40);
      el.appendChild(probe);
      cw = probe.getBoundingClientRect().width / 40;
      probe.textContent = 'M';
      ch = probe.getBoundingClientRect().height;
      el.removeChild(probe);
      cols = Math.min(320, Math.max(40, Math.round(el.clientWidth / cw)));
      rows = Math.min(200, Math.max(20, Math.round(el.clientHeight / ch)));
    };

    // Ring sits at the viewport centre (matching the hero layout) and scrolls up
    // with the page content, one cell row per line-height of scroll.
    const ringCenter = (): [number, number] => [cols / 2, rows / 2 - scrollY / ch];

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    measure();
    if (reduce) {
      const draw = () => {
        el.textContent = frameString(cols, rows, 0, 0, ...ringCenter());
      };
      const onResizeStatic = () => {
        measure();
        draw();
      };
      draw();
      addEventListener('scroll', draw, { passive: true });
      addEventListener('resize', onResizeStatic);
      return () => {
        removeEventListener('scroll', draw);
        removeEventListener('resize', onResizeStatic);
      };
    }

    let raf = 0;
    let lastKey = -1;
    let t = 0;

    const loop = () => {
      const total = document.documentElement.scrollHeight - innerHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, scrollY / total)) : 0;
      const key = Math.floor(p * 640) + t;
      t += 1;
      if (key !== lastKey) {
        lastKey = key;
        const next = frameString(cols, rows, key, t * 40, ...ringCenter());
        if (el.textContent !== next) el.textContent = next;
      }
      raf = requestAnimationFrame(loop);
    };

    const onResize = () => {
      measure();
      lastKey = -1;
    };
    addEventListener('resize', onResize);

    loop();

    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', onResize);
    };
  }, []);

  return <pre className="ascii-bg" aria-hidden="true" ref={ref}>{INITIAL}</pre>;
}

import Image from "next/image";

// ---- Rings around the profile picture (computed once, deterministic) ----

// Ring 1: ASCII globe with a bright @ rim + shaded interior.
const COLS = 60;
const ROWS = 34;
const CX = (COLS - 1) / 2;
const CY = (ROWS - 1) / 2;
const EX = 24; // horizontal radius (cells)
const EY = 12; // vertical radius (cells)
const globeLines: string[] = [];
for (let y = 0; y < ROWS; y++) {
  let row = "";
  for (let x = 0; x < COLS; x++) {
    const rr = Math.hypot((x - CX) / EX, (y - CY) / EY);
    if (rr <= 1) {
      if (rr > 0.86) row += "@";
      else {
        const t = rr;
        row += t > 0.6 ? "#" : t > 0.45 ? "%" : t > 0.3 ? "*" : t > 0.16 ? "+" : ":";
      }
    } else if (rr <= 1.1) {
      row += ".";
    } else {
      row += " ";
    }
  }
  globeLines.push(row);
}
const globeArt = globeLines.join("\n");

// Ring 2: tilted elliptical Saturn-style @ ring.
const RX = 218;
const RY = 154;
const THICK = 24;
const TILT = -17;
const N = 130;
const LAYERS = 5;
const radTilt = (TILT * Math.PI) / 180;
const cosT = Math.cos(radTilt);
const sinT = Math.sin(radTilt);

const ring: { g: string; x: number; y: number }[] = [];
let idx = 0;
for (let k = 0; k < LAYERS; k++) {
  const r = RX - (THICK * k) / (LAYERS - 1);
  const t = RY - (THICK * k * (RY / RX)) / (LAYERS - 1);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const u = Math.cos(a) * r;
    const v = Math.sin(a) * t;
    ring.push({
      g: `g${idx % 4}`,
      x: Math.round(u * cosT - v * sinT),
      y: Math.round(u * sinT + v * cosT),
    });
    idx++;
  }
}

export default function AboutMeSection() {
  return (
    <div
      id="ABOUTME"
      className="scroll-mt-30 min-h-[40vh] flex flex-col items-center justify-center gap-10 pt-12 pb-50"
    >
      <div className="avatar-wrap">
        <div className="ascii-globe" aria-hidden="true">
          <pre>{globeArt}</pre>
        </div>
        <div className="ascii-ring" aria-hidden="true">
          {ring.map((p, i) => (
            <span key={i} style={{ transform: `translate(${p.x}px,${p.y}px)` }}>
              <b className={`rg ${p.g}`}>@</b>
            </span>
          ))}
        </div>
        <Image
          src="/josiahra.jpg"
          alt="josiah"
          width={256}
          height={256}
          className="avatar rounded-full object-cover"
        />
      </div>
      <p className="font-sans text-4xl md:text-5xl font-semibold tracking-tight text-slate-100">
        Josiah Rachmat
      </p>
      <p className="font-sans text-lg md:text-2xl font-semibold tracking-tight text-slate-100 mx-6 md:mx-28">
        Hi! I'm currently a second year student under the Singapore University of Technology and
        Design (SUTD). In my free time, I like bouldering and playing drums on the side while pursuing my main goal of getting good at manually solving web and pwn CTF challenges and Bug Bounties. 
      </p>
    </div>
  );
}

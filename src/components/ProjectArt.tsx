import type { CSSProperties } from 'react';

/**
 * Animated comic key art for the four project files. Pure SVG + CSS (see projects.css):
 * no images to load, sharp at any size, and every animation stops under reduced motion.
 */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function Defs({ id, from, to }: { id: string; from: string; to: string }) {
  return (
    <defs>
      <radialGradient id={id + '-bg'} cx="55%" cy="40%" r="75%">
        <stop offset="0" stopColor={from} />
        <stop offset="1" stopColor={to} />
      </radialGradient>
      <pattern id={id + '-dots'} width="7" height="7" patternUnits="userSpaceOnUse">
        <circle cx="3.5" cy="3.5" r="1.1" fill="#fff" />
      </pattern>
      <linearGradient id={id + '-fade'} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.55" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.7" />
      </linearGradient>
    </defs>
  );
}

function Frame({ id }: { id: string }) {
  return (
    <>
      <rect width="640" height="400" fill={`url(#${id}-dots)`} opacity="0.07" />
      <rect width="640" height="400" fill={`url(#${id}-fade)`} />
    </>
  );
}

/** 01 — Flipkart Grid: users drifting into four segments, then scattering again. */
function GridArt() {
  const clusters = [
    { x: 170, y: 255, color: '#d4ff3a', label: 'SEG 01' },
    { x: 300, y: 150, color: '#dda9ff', label: 'SEG 02' },
    { x: 452, y: 268, color: '#86efbe', label: 'SEG 03' },
    { x: 530, y: 130, color: '#ff9c70', label: 'SEG 04' },
  ];
  const rand = rng(11);
  const dots = Array.from({ length: 52 }, (_, i) => {
    const c = clusters[i % 4];
    const a = rand() * Math.PI * 2;
    const r = 8 + rand() * 34;
    const x = c.x + Math.cos(a) * r * 1.3;
    const y = c.y + Math.sin(a) * r;
    const sx = 70 + rand() * 520;
    const sy = 50 + rand() * 290;
    return { x, y, color: c.color, dx: sx - x, dy: sy - y, delay: rand() * 0.6 };
  });
  return (
    <svg className="art art-grid" viewBox="0 0 640 400" role="img" aria-label="Users clustering into four segments">
      <Defs id="ga" from="#3a1d57" to="#0b0712" />
      <rect width="640" height="400" fill="url(#ga-bg)" />
      <g className="art-axes" stroke="#dda9ff55" strokeWidth="1.5">
        <line x1="60" y1="345" x2="610" y2="345" />
        <line x1="60" y1="345" x2="60" y2="40" />
        {Array.from({ length: 10 }, (_, i) => <line key={i} x1={60 + i * 55} y1="345" x2={60 + i * 55} y2="352" />)}
      </g>
      {clusters.map(c => (
        <g key={c.label} className="grid-hull" style={{ '--ink': c.color } as CSSProperties}>
          <ellipse cx={c.x} cy={c.y} rx="62" ry="48" fill={c.color} fillOpacity="0.08" stroke={c.color} strokeWidth="2.5" strokeDasharray="7 6" />
          <text x={c.x} y={c.y - 58} textAnchor="middle" className="art-mono" fill={c.color}>{c.label}</text>
          <path d={`M${c.x - 9} ${c.y}h18M${c.x} ${c.y - 9}v18`} stroke="#fff" strokeWidth="3" />
        </g>
      ))}
      {dots.map((d, i) => (
        <circle key={i} className="grid-dot" cx={d.x.toFixed(1)} cy={d.y.toFixed(1)} r="6.5" fill={d.color} stroke="#000" strokeWidth="2"
          style={{ '--dx': d.dx.toFixed(0) + 'px', '--dy': d.dy.toFixed(0) + 'px', '--delay': d.delay.toFixed(2) + 's' } as CSSProperties} />
      ))}
      <text x="72" y="70" className="art-mono" fill="#f2e6ff">K-MEANS · SOCIOECONOMIC SEGMENTS</text>
      <g className="art-badge" transform="translate(548 318) rotate(-8)">
        <polygon points="0,-64 15,-24 58,-36 30,0 58,36 15,24 0,64 -15,24 -58,36 -30,0 -58,-36 -15,-24" fill="#d4ff3a" stroke="#000" strokeWidth="4" />
        <text y="-2" textAnchor="middle" className="art-display" fill="#111">TOP 30</text>
        <text y="18" textAnchor="middle" className="art-mono-sm" fill="#111">OF 25,000+</text>
      </g>
      <Frame id="ga" />
    </svg>
  );
}

/** 02 — Chatty: two devices trading messages over a live socket. */
function ChatArt() {
  const left = [
    { y: 112, w: 110, side: 0, d: 0 },
    { y: 152, w: 86, side: 1, d: 0.6 },
    { y: 192, w: 120, side: 0, d: 1.2 },
    { y: 232, w: 70, side: 1, d: 1.8 },
  ];
  const right = [
    { y: 112, w: 96, side: 1, d: 0.3 },
    { y: 152, w: 118, side: 0, d: 0.9 },
    { y: 192, w: 80, side: 1, d: 1.5 },
  ];
  const phone = (x: number, name: string, color: string, bubbles: typeof left, typing: boolean) => (
    <g transform={`translate(${x} 40)`}>
      <rect x="0" y="0" width="170" height="320" rx="24" fill="#0b1513" stroke="#000" strokeWidth="5" />
      <rect x="8" y="8" width="154" height="304" rx="18" fill="#0f2220" stroke="#86efbe55" strokeWidth="1.5" />
      <rect x="8" y="8" width="154" height="46" rx="18" fill="#143330" />
      <circle cx="34" cy="31" r="12" fill={color} stroke="#000" strokeWidth="3" />
      <text x="54" y="35" className="art-mono" fill="#e6fff4">{name}</text>
      <circle cx="146" cy="31" r="4" fill="#3dff8f" className="chat-live" />
      {bubbles.map((b, i) => (
        <g key={i} className="chat-bubble" style={{ '--delay': b.d + 's' } as CSSProperties}>
          <rect x={b.side ? 150 - b.w : 20} y={b.y - 46} width={b.w} height="28" rx="12"
            fill={b.side ? '#86efbe' : '#1f4a44'} stroke="#000" strokeWidth="3" />
          <rect x={(b.side ? 150 - b.w : 20) + 12} y={b.y - 35} width={b.w * 0.55} height="6" rx="3" fill={b.side ? '#0b2a24' : '#9fe9cf'} opacity="0.8" />
        </g>
      ))}
      {typing && (
        <g transform="translate(20 230)">
          <rect width="64" height="28" rx="12" fill="#1f4a44" stroke="#000" strokeWidth="3" />
          {[0, 1, 2].map(i => <circle key={i} className="chat-typing" cx={18 + i * 14} cy="14" r="4.5" fill="#bff5df" style={{ '--delay': i * 0.15 + 's' } as CSSProperties} />)}
        </g>
      )}
      <rect x="18" y="270" width="134" height="30" rx="15" fill="#0b1513" stroke="#86efbe66" strokeWidth="2" />
    </g>
  );
  return (
    <svg className="art art-chat" viewBox="0 0 640 400" role="img" aria-label="Two phones exchanging real-time chat messages">
      <Defs id="ca" from="#1f5a52" to="#06100e" />
      <rect width="640" height="400" fill="url(#ca-bg)" />
      <path className="chat-socket" d="M240 200 C 300 120, 340 280, 400 200" fill="none" stroke="#d4ff3a" strokeWidth="4" strokeDasharray="10 12" />
      <path d="M240 200 C 300 120, 340 280, 400 200" fill="none" stroke="#000" strokeWidth="10" opacity="0.35" />
      <g transform="translate(320 170) rotate(-6)">
        <rect x="-44" y="-16" width="88" height="28" fill="#d4ff3a" stroke="#000" strokeWidth="3" />
        <text textAnchor="middle" y="4" className="art-mono" fill="#111">SOCKET.IO</text>
      </g>
      {phone(70, 'avatar_07', '#ff9c70', left, false)}
      {phone(400, 'avatar_12', '#dda9ff', right, true)}
      <Frame id="ca" />
    </svg>
  );
}

function Virus({ x, y, r, cls, delay }: { x: number; y: number; r: number; cls: string; delay: number }) {
  const spikes = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return { x1: Math.cos(a) * r, y1: Math.sin(a) * r, x2: Math.cos(a) * (r + r * 0.42), y2: Math.sin(a) * (r + r * 0.42) };
  });
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={cls} style={{ '--delay': delay + 's' } as CSSProperties}>
        {spikes.map((s, i) => (
          <g key={i}>
            <line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="#000" strokeWidth={r * 0.16 + 2} />
            <line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="#ff6b7d" strokeWidth={r * 0.1} />
            <circle cx={s.x2} cy={s.y2} r={r * 0.14 + 1} fill="#ffb3bd" stroke="#000" strokeWidth="2" />
          </g>
        ))}
        <circle r={r} fill="#d93a52" stroke="#000" strokeWidth="4" />
        <circle cx={-r * 0.3} cy={-r * 0.3} r={r * 0.22} fill="#ff8a9a" />
        <circle cx={r * 0.3} cy={r * 0.2} r={r * 0.12} fill="#8e1d32" />
      </g>
    </g>
  );
}

/** 03 — CoviDB: the pandemic, a care shield, a live pulse and the records it keeps. */
function CovidArt() {
  return (
    <svg className="art art-covid" viewBox="0 0 640 400" role="img" aria-label="Virus particles around a medical shield with a heartbeat line">
      <Defs id="va" from="#26306e" to="#070915" />
      <rect width="640" height="400" fill="url(#va-bg)" />
      <circle cx="300" cy="185" r="150" fill="#ff4a64" opacity="0.08" className="covid-glow" />
      <Virus x={92} y={96} r={30} cls="covid-virus" delay={0} />
      <Virus x={548} y={78} r={22} cls="covid-virus" delay={1.2} />
      <Virus x={120} y={300} r={18} cls="covid-virus" delay={0.6} />
      <Virus x={470} y={300} r={14} cls="covid-virus" delay={2} />
      <g className="covid-shield" transform="translate(300 178)">
        <path d="M0 -112 L92 -78 L84 20 C 76 70, 34 100, 0 116 C -34 100, -76 70, -84 20 L-92 -78 Z" fill="#eef2ff" stroke="#000" strokeWidth="6" />
        <path d="M0 -96 L76 -68 L70 18 C 64 58, 30 84, 0 98 Z" fill="#c9d2ff" />
        <path d="M-18 -50 h36 v32 h32 v36 h-32 v32 h-36 v-32 h-32 v-36 h32 z" fill="#ff4a64" stroke="#000" strokeWidth="5" />
      </g>
      <path className="covid-ekg" d="M20 352 H190 L210 352 L222 318 L238 384 L254 300 L270 360 L282 352 H420 L438 352 L450 330 L462 370 L474 352 H620"
        fill="none" stroke="#ff6b7d" strokeWidth="4" strokeLinejoin="round" />
      <g transform="translate(470 120)">
        <rect width="140" height="128" fill="#0b0f22" stroke="#000" strokeWidth="4" />
        <rect width="140" height="128" fill="none" stroke="#9db0ff55" strokeWidth="1.5" />
        <text x="12" y="22" className="art-mono-sm" fill="#c2ceff">HEALTH RECORDS</text>
        {[0, 1, 2, 3, 4].map(i => (
          <rect key={i} className="covid-bar" x={14 + i * 24} y="38" width="16" height="70" fill={i === 3 ? '#ff6b7d' : '#7f93ff'}
            style={{ '--delay': i * 0.18 + 's', '--h': [0.5, 0.8, 0.62, 0.95, 0.4][i] } as CSSProperties} />
        ))}
        <text x="12" y="120" className="art-mono-sm" fill="#8f9bd6">HOSPITALS · PHARMACIES</text>
      </g>
      <g transform="translate(36 150)">
        <path d="M18 0 C 30 0, 36 10, 36 20 C 36 34, 18 52, 18 52 C 18 52, 0 34, 0 20 C 0 10, 6 0, 18 0 Z" fill="#ff4a64" stroke="#000" strokeWidth="3" className="covid-pin" />
        <circle cx="18" cy="19" r="6" fill="#fff" />
      </g>
      <Frame id="va" />
    </svg>
  );
}

/** 04 — Homie Music: a spinning record, a tonearm and a live equalizer. */
function MusicArt() {
  const bars = [0.5, 0.8, 0.35, 0.95, 0.6, 0.75, 0.4, 0.9, 0.55, 0.7, 0.3, 0.85];
  return (
    <svg className="art art-music" viewBox="0 0 640 400" role="img" aria-label="A spinning vinyl record beside a moving equalizer">
      <Defs id="ma" from="#6a2142" to="#120610" />
      <rect width="640" height="400" fill="url(#ma-bg)" />
      <g transform="translate(220 205)">
        <circle r="166" fill="#000" opacity="0.4" transform="translate(10 10)" />
        <g className="music-record">
          <circle r="160" fill="#111" stroke="#000" strokeWidth="5" />
          {Array.from({ length: 14 }, (_, i) => <circle key={i} r={150 - i * 7} fill="none" stroke="#262626" strokeWidth="1.4" />)}
          <circle r="54" fill="#ff9c70" stroke="#000" strokeWidth="4" />
          <text y="-6" textAnchor="middle" className="art-display-sm" fill="#2a0d18">HOMIE</text>
          <text y="16" textAnchor="middle" className="art-mono-sm" fill="#2a0d18">SIDE A</text>
          <circle r="6" fill="#111" />
          <path d="M-120 -90 A150 150 0 0 1 -40 -144" stroke="#ffffff22" strokeWidth="10" fill="none" />
        </g>
        <path d="M-118 70 A140 140 0 0 0 -30 136" stroke="#ffffff18" strokeWidth="18" fill="none" />
      </g>
      <g className="music-arm" transform="translate(392 52)">
        <circle r="18" fill="#c9c9c9" stroke="#000" strokeWidth="4" />
        <path d="M0 0 L-40 140 L-82 168" fill="none" stroke="#000" strokeWidth="12" strokeLinecap="round" />
        <path d="M0 0 L-40 140 L-82 168" fill="none" stroke="#e6e6e6" strokeWidth="6" strokeLinecap="round" />
        <rect x="-102" y="158" width="30" height="20" rx="3" fill="#ff9c70" stroke="#000" strokeWidth="3" transform="rotate(-30 -87 168)" />
      </g>
      <g transform="translate(430 330)">
        {bars.map((h, i) => (
          <rect key={i} className="music-bar" x={i * 15} y={-170} width="10" height="170" fill={i % 3 === 0 ? '#ffb78e' : '#ff6a9a'} stroke="#000" strokeWidth="2"
            style={{ '--h': h, '--delay': (i * 0.09).toFixed(2) + 's' } as CSSProperties} />
        ))}
      </g>
      {['CHILL', 'FOCUS', 'HYPE'].map((mood, i) => (
        <g key={mood} transform={`translate(${436 + i * 62} 44)`}>
          <rect x="-2" y="-16" width="56" height="24" rx="12" fill={i === 2 ? '#ffb78e' : '#2a0d18'} stroke="#000" strokeWidth="3" />
          <text x="26" y="1" textAnchor="middle" className="art-mono-sm" fill={i === 2 ? '#2a0d18' : '#ffd2bf'}>{mood}</text>
        </g>
      ))}
      {['♪', '♫', '♪'].map((note, i) => (
        <text key={i} className="music-note" x={430 + i * 60} y="150" fill="#ffd2bf" style={{ '--delay': i * 0.9 + 's' } as CSSProperties}>{note}</text>
      ))}
      <Frame id="ma" />
    </svg>
  );
}

export function ProjectArt({ index }: { index: number }) {
  if (index === 0) return <GridArt />;
  if (index === 1) return <ChatArt />;
  if (index === 2) return <CovidArt />;
  return <MusicArt />;
}

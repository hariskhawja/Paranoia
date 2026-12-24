// Three isometric planes share the same address grid. The middle layer
// highlights a row of bytes while the dashed guides carry offsets upward.
const cells = Array.from({ length: 9 }, (_, i) => i);
const rails = Array.from({ length: 19 }, (_, i) => i - 9);

function Plane({ y, active = false }: { y: number; active?: boolean }) {
  const edge = active ? "#ff9555" : "#ab673e";
  return (
    <g
      transform={`translate(0,${y})`}
      stroke={edge}
      strokeWidth={active ? 1.2 : 0.85}
      strokeLinejoin="round"
    >
      <path
        d="M-128 0 0 64 128 0V16L0 80 -128 16Z"
        fill={active ? "url(#face)" : "#2b211e"}
      />
      <path d="M0 64 128 0V16L0 80Z" fill={active ? "#ba4115" : "#201b19"} />
      <path
        d="M-128 0 0 -64 128 0 0 64Z"
        fill={active ? "url(#amber)" : "url(#graphite)"}
      />
      {cells.map((i) => (
        <g key={i}>
          <path
            d={`M${-128 + 16 * i} ${-8 * i}l128 64v16 M${128 - 16 * i} ${-8 * i}l-128 64v16`}
            opacity={active ? 0.92 : 0.72}
          />
        </g>
      ))}
      {active && (
        <g
          transform="matrix(16 8 -16 8 0 -64)"
          strokeWidth=".06"
          stroke="#ffc08b"
        >
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <rect
              key={i}
              x={i}
              y="4"
              width="1"
              height="1"
              fill={i < 4 ? "#ff9b54" : "#ff6626"}
            />
          ))}
        </g>
      )}
    </g>
  );
}

export function MemoryStack() {
  return (
    <svg
      className="diagram"
      viewBox="0 0 460 300"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="graphite" x2="1" y2=".7">
          <stop stopColor="#262425" />
          <stop offset="1" stopColor="#513020" />
        </linearGradient>
        <linearGradient id="amber" x2=".2" y2="1">
          <stop stopColor="#8e3414" />
          <stop offset="1" stopColor="#ff782e" />
        </linearGradient>
        <linearGradient id="face">
          <stop stopColor="#c64512" />
          <stop offset="1" stopColor="#fd6921" />
        </linearGradient>
        <radialGradient id="fade">
          <stop offset=".32" stopColor="white" />
          <stop offset="1" stopColor="black" />
        </radialGradient>
        <mask id="grid-mask">
          <ellipse rx="268" ry="205" fill="url(#fade)" />
        </mask>
      </defs>
      <g transform="translate(224,142)">
        <g
          mask="url(#grid-mask)"
          stroke="#895338"
          strokeWidth=".65"
          opacity=".55"
        >
          {rails.map((i) => (
            <path
              key={i}
              d={`M-300 ${i * 24 - 150}l600 300 M-300 ${i * 24 + 150}l600 -300`}
            />
          ))}
          {rails.map((i) => (
            <path key={i} d={`M${i * 32} -180v360`} strokeDasharray="2 5" />
          ))}
        </g>
        <Plane y={59} />
        <Plane y={0} active />
        <Plane y={-59} />
        {[-128, 0, 128].map((x) => (
          <path
            key={x}
            d={`M${x} ${x === 0 ? 5 : -59}v138`}
            stroke="#ffab74"
            strokeDasharray="2 4"
            opacity=".88"
          />
        ))}
        {[
          [-128, -59, -178, -84],
          [128, 0, 182, -27],
          [128, 75, 179, 100],
          [-128, 59, -172, 81],
        ].map(([x, y, a, b]) => (
          <g key={b} stroke="#f68a4d">
            <path
              d={`M${x} ${y}L${a} ${b}h${a > 0 ? 20 : -20}`}
              strokeWidth=".85"
            />
            <circle cx={a + (a > 0 ? 20 : -20)} cy={b} r="2.6" fill="#fc8644" />
          </g>
        ))}
        <g fill="#d5936b" fontSize="10" fontFamily="monospace">
          <text x="159" y="-36">
            0x08
          </text>
          <text x="160" y="92">
            0x00
          </text>
          <text x="-200" y="-93">
            0x10
          </text>
        </g>
      </g>
    </svg>
  );
}

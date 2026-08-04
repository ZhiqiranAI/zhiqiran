/* 各学科的装饰性 SVG 视觉，供首页学科矩阵与学科页复用 */

export function DecoWen({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 200 120" className="w-full h-full" fill="none">
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x="10"
          y={12 + i * 22}
          width={i % 2 === 0 ? 160 : 110}
          height="7"
          rx="3.5"
          fill={color}
          opacity={0.16 + i * 0.05}
        />
      ))}
      <rect x="10" y="12" width="34" height="7" rx="3.5" fill={color} opacity="0.9" />
    </svg>
  );
}

export function DecoShu({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 200 120" className="w-full h-full" fill="none">
      <line x1="20" y1="8" x2="20" y2="108" stroke={color} strokeWidth="1" opacity="0.3" />
      <line x1="20" y1="108" x2="190" y2="108" stroke={color} strokeWidth="1" opacity="0.3" />
      <path d="M24 100 C 60 100, 70 20, 100 20 S 140 100, 184 96" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <circle cx="100" cy="20" r="4" fill={color} />
      <text x="150" y="46" fill={color} fontSize="13" fontFamily="Georgia, serif" fontStyle="italic" opacity="0.85">y = ax²</text>
    </svg>
  );
}

export function DecoLi({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 200 120" className="w-full h-full" fill="none">
      <line x1="20" y1="16" x2="180" y2="16" stroke={color} strokeWidth="1.4" opacity="0.4" />
      <g style={{ transformOrigin: '100px 16px', animation: 'swing 3s ease-in-out infinite' }}>
        <line x1="100" y1="16" x2="124" y2="84" stroke={color} strokeWidth="1.6" />
        <circle cx="124" cy="84" r="9" fill="none" stroke={color} strokeWidth="2" />
        <circle cx="124" cy="84" r="3" fill={color} />
      </g>
      <path d="M60 96 A 52 52 0 0 0 140 96" stroke={color} strokeWidth="1" strokeDasharray="3 5" opacity="0.5" />
      <style>{`@keyframes swing { 0%,100% { transform: rotate(-14deg); } 50% { transform: rotate(14deg); } }`}</style>
    </svg>
  );
}

export function DecoHua({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 200 120" className="w-full h-full" fill="none">
      <line x1="70" y1="40" x2="110" y2="28" stroke={color} strokeWidth="1.6" opacity="0.6" />
      <line x1="110" y1="28" x2="146" y2="52" stroke={color} strokeWidth="1.6" opacity="0.6" />
      <line x1="70" y1="40" x2="62" y2="82" stroke={color} strokeWidth="1.6" opacity="0.6" />
      <line x1="146" y1="52" x2="118" y2="90" stroke={color} strokeWidth="1.6" opacity="0.6" />
      <line x1="62" y1="82" x2="118" y2="90" stroke={color} strokeWidth="1.6" opacity="0.6" />
      <circle cx="70" cy="40" r="10" fill="none" stroke={color} strokeWidth="2" />
      <circle cx="110" cy="28" r="7" fill={color} opacity="0.85" />
      <circle cx="146" cy="52" r="9" fill="none" stroke={color} strokeWidth="2" />
      <circle cx="62" cy="82" r="6" fill={color} opacity="0.5" />
      <circle cx="118" cy="90" r="8" fill="none" stroke={color} strokeWidth="2" opacity="0.7" />
    </svg>
  );
}

export function DecoShi({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 200 120" className="w-full h-full" fill="none">
      <line x1="14" y1="86" x2="190" y2="86" stroke={color} strokeWidth="1.4" opacity="0.5" />
      {[30, 75, 120, 165].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy="86" r={i === 1 ? 6 : 4} fill={i === 1 ? color : 'none'} stroke={color} strokeWidth="1.8" />
          <line x1={x} y1="86" x2={x} y2={86 - 22 - (i % 2) * 16} stroke={color} strokeWidth="1" opacity="0.45" />
          <rect x={x - 14} y={86 - 34 - (i % 2) * 16} width="28" height="6" rx="3" fill={color} opacity="0.3" />
        </g>
      ))}
    </svg>
  );
}

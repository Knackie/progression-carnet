import type { Color, PieceSymbol } from 'chess.js';

export default function ChessPiece({ color, type }: { color: Color; type: PieceSymbol }) {
  const fill = color === 'w' ? '#fffaf0' : '#26343d';
  const outline = color === 'w' ? '#41505a' : '#edf0e7';
  const detail = color === 'w' ? '#7a8a88' : '#a9bab3';

  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="relative z-10 h-[82%] w-[82%] drop-shadow-[0_2px_2px_rgba(0,0,0,0.3)]">
      <g fill={fill} stroke={outline} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
        {type === 'p' && (
          <>
            <circle cx="32" cy="19" r="8" />
            <path d="M25 29h14l-2 6c0 6 3 10 7 14H20c4-4 7-8 7-14z" />
          </>
        )}
        {type === 'r' && (
          <path d="M18 10h7v6h5v-6h5v6h5v-6h6v12l-5 5 2 20H21l2-20-5-5z" />
        )}
        {type === 'n' && (
          <path d="M20 47c2-7 4-11 5-17l-7 3-4-5 9-10 3-8 5 4c9 0 15 7 15 16 0 7-2 12-1 17z" />
        )}
        {type === 'b' && (
          <>
            <circle cx="32" cy="11" r="3" />
            <path d="M32 14c-2 4-10 10-10 17 0 4 2 7 5 9l-3 7h16l-3-7c3-2 5-5 5-9 0-7-8-13-10-17z" />
          </>
        )}
        {type === 'q' && (
          <>
            <path d="M18 21l5 23h18l5-23-9 9-5-14-5 14z" />
            <circle cx="17" cy="19" r="3" />
            <circle cx="32" cy="14" r="3" />
            <circle cx="47" cy="19" r="3" />
          </>
        )}
        {type === 'k' && (
          <>
            <path d="M32 7v11m-5-6h10" fill="none" strokeWidth="3" />
            <path d="M22 44l-5-17c-2-7 4-10 9-6l6 6 6-6c5-4 11-1 9 6l-5 17z" />
          </>
        )}
        <path d="M20 47h24l3 5H17z" />
        <path d="M16 52h32v5H16z" />
      </g>
      <g fill="none" stroke={detail} strokeWidth="2" strokeLinecap="round">
        {type === 'n' && <><path d="M26 21l8-2M27 27l-4 1" /><circle cx="29" cy="23" r="1" fill={detail} stroke="none" /></>}
        {type === 'b' && <path d="M29 24l6 7" />}
        {(type === 'k' || type === 'q' || type === 'r') && <path d="M24 41h16" />}
        <path d="M20 54h24" />
      </g>
    </svg>
  );
}

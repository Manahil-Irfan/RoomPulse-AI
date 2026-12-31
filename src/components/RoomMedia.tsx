import { useState } from 'react';
import { Home } from 'lucide-react';
import { RoomListing } from '../types';

interface RoomMediaProps {
  room: RoomListing;
  className?: string;
}

export function RoomMedia({ room, className = 'aspect-[4/3]' }: RoomMediaProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (room.floorplanMode || !room.imageUrl || imgFailed) {
    return (
      <div
        className={`relative w-full overflow-hidden bg-slate-100 border-b border-slate-200 flex flex-col items-center justify-center ${className}`}
        role="img"
        aria-label={`Architectural floorplan schematic for ${room.title}`}
      >
        {/* Crisp blueprint grid */}
        <svg
          className="absolute inset-0 w-full h-full opacity-55"
          viewBox="0 0 320 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <pattern id={`grid-${room.id}`} width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#CBD5E1" strokeWidth="0.7" />
            </pattern>
          </defs>
          <rect width="320" height="240" fill={`url(#grid-${room.id})`} />
          {room.floorplanMode ? (
            <g stroke="#334155" strokeWidth="1.6">
              {/* Outer room perimeter */}
              <rect x="64" y="42" width="192" height="156" fill="#FFFFFF" fillOpacity="0.88" />
              {/* Skylight dashed */}
              <rect x="122" y="88" width="76" height="44" strokeDasharray="4 3" stroke="#0F766E" strokeWidth="1.4" />
              <text x="160" y="114" textAnchor="middle" fill="#0F766E" fontSize="9" fontFamily="JetBrains Mono, monospace">
                SKYLIGHT
              </text>
              {/* Bed outline */}
              <rect x="74" y="54" width="62" height="86" fill="#F1F5F9" stroke="#64748B" strokeWidth="1.2" />
              <rect x="80" y="60" width="50" height="16" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1" />
              {/* Wardrobe */}
              <rect x="210" y="50" width="38" height="72" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.2" />
              <line x1="210" y1="50" x2="248" y2="122" stroke="#CBD5E1" strokeWidth="0.9" />
              <line x1="248" y1="50" x2="210" y2="122" stroke="#CBD5E1" strokeWidth="0.9" />
              {/* Door arc */}
              <path d="M 192 198 A 32 32 0 0 0 224 166" fill="none" stroke="#475569" strokeWidth="1.1" />
              <line x1="224" y1="198" x2="224" y2="166" stroke="#0F172A" strokeWidth="1.8" />
              {/* Dimension markers */}
              <line x1="64" y1="28" x2="256" y2="28" stroke="#64748B" strokeWidth="0.9" />
              <text x="160" y="22" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="JetBrains Mono, monospace">
                9 ft × 12 ft ({room.squareFeet || 108} sq ft)
              </text>
              <text x="160" y="220" textAnchor="middle" fill="#64748B" fontSize="9" fontFamily="JetBrains Mono, monospace">
                FLOORPLAN · NO EXTERIOR WINDOW
              </text>
            </g>
          ) : null}
        </svg>

        {!room.floorplanMode && (
          <div className="relative z-10 flex flex-col items-center text-center px-6">
            <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-500 mb-2">
              <Home className="w-4 h-4" aria-hidden="true" />
            </div>
            <p className="text-xs font-medium text-slate-700">{room.neighborhood}</p>
            <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">{room.squareFeet} sq ft · Custom listing</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`relative w-full overflow-hidden bg-slate-100 border-b border-slate-200 ${className}`}>
      <img
        src={room.imageUrl}
        alt={`${room.title} in ${room.neighborhood}`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Calculator, Mail, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { BATH_LABELS, BILLS_LABELS, FURNISHED_LABELS, NOISE_LABELS } from '../data/rooms';
import { RoomListing } from '../types';
import { formatCurrency } from '../utils/format';
import { RoomMedia } from './RoomMedia';

interface RoomsViewProps {
  rooms: RoomListing[];
  hasCustomChanges: boolean;
  onAddRoom: () => void;
  onEditRoom: (room: RoomListing) => void;
  onDeleteRoom: (roomId: string) => void;
  onResetRooms: () => void;
  onInspectCost: (room: RoomListing) => void;
  onDraftInquiry: (room: RoomListing) => void;
  onOpenMatcher: () => void;
}

export function RoomsView({
  rooms,
  hasCustomChanges,
  onAddRoom,
  onEditRoom,
  onDeleteRoom,
  onResetRooms,
  onInspectCost,
  onDraftInquiry,
  onOpenMatcher,
}: RoomsViewProps) {
  const [query, setQuery] = useState('');
  const [billsFilter, setBillsFilter] = useState<'all' | 'included' | 'excluded'>('all');
  const [sortBy, setSortBy] = useState<'true-cost' | 'rent' | 'commute'>('true-cost');

  const stats = useMemo(() => {
    if (rooms.length === 0) {
      return { count: 0, avgTrue: 0, minUpfront: 0, includedCount: 0 };
    }
    const trueCosts = rooms.map((r) => r.monthlyRent + r.estimatedMonthlyBills);
    const avgTrue = trueCosts.reduce((a, b) => a + b, 0) / rooms.length;
    const minUpfront = Math.min(...rooms.map((r) => r.monthlyRent + r.deposit));
    const includedCount = rooms.filter((r) => r.billsPolicy === 'included').length;
    return { count: rooms.length, avgTrue, minUpfront, includedCount };
  }, [rooms]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rooms
      .filter((r) => {
        if (billsFilter === 'included' && r.billsPolicy !== 'included') return false;
        if (billsFilter === 'excluded' && r.billsPolicy === 'included') return false;
        if (!q) return true;
        return (
          r.title.toLowerCase().includes(q) ||
          r.neighborhood.toLowerCase().includes(q) ||
          r.lifestyleTags.some((t) => t.toLowerCase().includes(q)) ||
          r.description.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'rent') return a.monthlyRent - b.monthlyRent;
        if (sortBy === 'commute') return a.commuteMinutes - b.commuteMinutes;
        return a.monthlyRent + a.estimatedMonthlyBills - (b.monthlyRent + b.estimatedMonthlyBills);
      });
  }, [rooms, query, billsFilter, sortBy]);

  return (
    <div className="space-y-8">
      {/* Intro & primary workspace heading */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 text-balance">
            Compare rooms by true monthly cost, not headline rent.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2.5 leading-relaxed">
            Pre-loaded with {rooms.length} realistic rooms across neighborhoods, utility structures, and deposit terms. Add or edit any listing to feed the AI Matcher, Cost Split, and Inquiry tools.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenMatcher}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Match My Preferences
          </button>
          <button
            type="button"
            onClick={onAddRoom}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Room</span>
          </button>
          {hasCustomChanges && (
            <button
              type="button"
              onClick={onResetRooms}
              title="Restore default 7 sample rooms"
              className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </section>

      {/* Full-width tabular summary strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-y-4 gap-x-8 py-4 border-b border-slate-200">
        <div>
          <p className="text-xs text-slate-500">Tracked listings</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-0.5">{stats.count}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Average true monthly</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-0.5">
            {formatCurrency(stats.avgTrue)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Lowest upfront move-in</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-0.5">
            {formatCurrency(stats.minUpfront)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">All-bills-included rooms</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-0.5">
            {stats.includedCount} <span className="text-xs font-sans font-normal text-slate-500">of {stats.count}</span>
          </p>
        </div>
      </section>

      {/* Toolbar: Search, Bills Filter, Sort */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by neighborhood, desk, quiet, pet-friendly..."
            aria-label="Filter room listings"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-0.5 p-1 bg-slate-100 rounded-md border border-slate-200">
            {(
              [
                ['all', 'All bills'],
                ['included', 'Included'],
                ['excluded', 'Extra bills'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setBillsFilter(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  billsFilter === id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <span className="whitespace-nowrap">Sort by</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'true-cost' | 'rent' | 'commute')}
              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-teal-700 cursor-pointer"
            >
              <option value="true-cost">True monthly cost</option>
              <option value="rent">Base rent (low → high)</option>
              <option value="commute">Shortest commute</option>
            </select>
          </label>
        </div>
      </section>

      {/* Room cards grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg py-16 px-6 text-center">
          <p className="text-sm font-medium text-slate-900">No rooms match your current filter.</p>
          <p className="text-xs text-slate-500 mt-1">Clear the search query or add a custom room listing.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setBillsFilter('all');
            }}
            className="mt-4 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((room) => {
            const trueMonthly = room.monthlyRent + room.estimatedMonthlyBills;
            const upfront = room.monthlyRent + room.deposit;
            const depositRatio = room.deposit / room.monthlyRent;

            return (
              <article
                key={room.id}
                className="group bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
              >
                <RoomMedia room={room} className="aspect-[4/3]" />

                <div className="p-5 flex flex-col flex-1">
                  {/* Quiet unboxed kicker */}
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate">{room.neighborhood}</span>
                    <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
                      {room.commuteMinutes}m {room.commuteMode}
                    </span>
                  </div>

                  <h2 className="font-display text-lg font-semibold text-slate-900 mt-1 leading-snug">
                    {room.title}
                  </h2>

                  {/* Primary numeric strip */}
                  <div className="mt-3.5 pt-3.5 border-t border-slate-100 flex items-baseline justify-between gap-4">
                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                          {formatCurrency(trueMonthly)}
                        </span>
                        <span className="text-xs text-slate-500">/mo est.</span>
                      </div>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                        {formatCurrency(room.monthlyRent)} rent
                        {room.estimatedMonthlyBills > 0
                          ? ` + ${formatCurrency(room.estimatedMonthlyBills)} bills`
                          : ' · bills incl.'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-slate-500">Move-in cash</p>
                      <p
                        className={`font-mono tabular-nums text-sm font-medium mt-0.5 ${
                          depositRatio > 1.2 ? 'text-amber-700' : 'text-slate-800'
                        }`}
                      >
                        {formatCurrency(upfront)}
                      </p>
                    </div>
                  </div>

                  {/* Clean unboxed metadata prose */}
                  <div className="mt-3.5 text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>{FURNISHED_LABELS[room.furnished]}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span>{NOISE_LABELS[room.noiseLevel]}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span>{BATH_LABELS[room.bathType]}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span>{BILLS_LABELS[room.billsPolicy]}</span>
                  </div>

                  <p className="mt-3 text-xs text-slate-600 leading-relaxed line-clamp-2 flex-1">
                    {room.description}
                  </p>

                  {depositRatio >= 1.8 && (
                    <p className="mt-3 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5">
                      Deposit equals {depositRatio.toFixed(1)}× rent ({formatCurrency(room.deposit)})
                    </p>
                  )}

                  {/* Functional action row */}
                  <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onInspectCost(room)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-teal-800 hover:bg-teal-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Cost Split</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDraftInquiry(room)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-teal-800 hover:bg-teal-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Inquiry</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onEditRoom(room)}
                        aria-label={`Edit ${room.title}`}
                        className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {room.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteRoom(room.id)}
                          aria-label={`Delete ${room.title}`}
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

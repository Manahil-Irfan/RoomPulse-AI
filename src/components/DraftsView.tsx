import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Download, FileText, Loader2 } from 'lucide-react';
import {
  FurnishedStatus,
  LandlordDraftInputs,
  LandlordDraftResponse,
  RenterDraftInputs,
  RenterDraftResponse,
  RoomListing,
} from '../types';
import { runDraftGenerator } from '../utils/api';
import { copyText, downloadTextFile, formatCurrency } from '../utils/format';

interface DraftsViewProps {
  rooms: RoomListing[];
  renterPreset?: RenterDraftInputs | null;
  landlordPreset?: LandlordDraftInputs | null;
  onPresetConsumed: () => void;
}

const DEFAULT_LANDLORD: LandlordDraftInputs = {
  mode: 'landlord',
  neighborhood: 'University District',
  monthlyRent: 925,
  deposit: 925,
  billsSummary: 'Wi-Fi included; electricity, gas, and water split evenly (~$90–130/mo seasonal)',
  furnished: 'furnished',
  leaseLength: '6 or 12 months',
  houseRules: 'Quiet hours 10pm–7am, no smoking indoors, shared kitchen cleanup',
  roughNotes: `- Sunny corner bedroom near bus line, 10 min transit to campus
- Queen bed, solid desk, large closet
- Shared bathroom with 1 quiet roommate who works daytime hours
- Coin laundry in basement ($3/load)
- Street parking only (busy on weekends)`,
};

export function DraftsView({
  rooms,
  renterPreset,
  landlordPreset,
  onPresetConsumed,
}: DraftsViewProps) {
  const [mode, setMode] = useState<'renter' | 'landlord'>('renter');
  const firstRoom = rooms[0];

  const [renterForm, setRenterForm] = useState<RenterDraftInputs>(() => ({
    mode: 'renter',
    roomId: firstRoom?.id,
    roomTitle: firstRoom?.title || '',
    neighborhood: firstRoom?.neighborhood || '',
    monthlyRent: firstRoom?.monthlyRent || 890,
    deposit: firstRoom?.deposit || 890,
    billsNote: firstRoom?.billsNote || '',
    focusGoal: 'viewing',
    tone: 'warm',
    moveInDate: firstRoom?.availableFrom || '2027-01-15',
    leaseLength: '9–12 months',
    userBackground: 'Graduate student starting spring term, tidy, quiet weekday schedule, non-smoker.',
    customNotes: 'Would also like to confirm typical winter heating bills and deposit return timeline.',
  }));

  const [landlordForm, setLandlordForm] = useState<LandlordDraftInputs>(DEFAULT_LANDLORD);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [renterResult, setRenterResult] = useState<RenterDraftResponse | null>(null);
  const [landlordResult, setLandlordResult] = useState<LandlordDraftResponse | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (renterPreset) {
      setMode('renter');
      setRenterForm(renterPreset);
      setRenterResult(null);
      setError(null);
      onPresetConsumed();
    } else if (landlordPreset) {
      setMode('landlord');
      setLandlordForm(landlordPreset);
      setLandlordResult(null);
      setError(null);
      onPresetConsumed();
    }
  }, [renterPreset, landlordPreset, onPresetConsumed]);

  const handleSelectRoom = (roomId: string) => {
    const room = rooms.find((r) => r.id === roomId);
    if (!room) return;
    setRenterForm((prev) => ({
      ...prev,
      roomId: room.id,
      roomTitle: room.title,
      neighborhood: room.neighborhood,
      monthlyRent: room.monthlyRent,
      deposit: room.deposit,
      billsNote: room.billsNote,
      moveInDate: room.availableFrom,
    }));
    setRenterResult(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (mode === 'renter') {
        const res = await runDraftGenerator({ ...renterForm, mode: 'renter' });
        setRenterResult(res);
      } else {
        const res = await runDraftGenerator({ ...landlordForm, mode: 'landlord' });
        setLandlordResult(res);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate draft.');
    } finally {
      setLoading(false);
    }
  };

  const formattedOutput = (): string => {
    if (mode === 'renter' && renterResult) {
      return `Subject: ${renterResult.subject}\n\n${renterResult.message}`;
    }
    if (mode === 'landlord' && landlordResult) {
      return [
        `# ${landlordResult.title}`,
        landlordResult.headline,
        '',
        landlordResult.description,
        '',
        '## Highlights',
        ...landlordResult.structuredHighlights.map((h) => `- ${h}`),
        '',
        '## Utilities & Costs',
        ...landlordResult.includedAndExcluded.map((h) => `- ${h}`),
        '',
        '## House Rules',
        ...landlordResult.houseRulesSection.map((h) => `- ${h}`),
      ].join('\n');
    }
    return '';
  };

  const handleCopy = async () => {
    if (await copyText(formattedOutput())) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Inquiry &amp; Listing Generator
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Draft crisp viewing requests and negotiations for renters, or convert rough owner bullets into fair-housing-safe listings.
          </p>
        </div>

        <div className="inline-flex p-1 bg-slate-100 border border-slate-200 rounded-md shrink-0">
          <button
            type="button"
            onClick={() => {
              setMode('renter');
              setError(null);
            }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'renter' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mode A: Renter Inquiry
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('landlord');
              setError(null);
            }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'landlord' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mode B: Landlord Listing
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          {mode === 'renter' ? (
            <>
              <div>
                <label htmlFor="d-room" className="block text-xs font-medium text-slate-700 mb-1">
                  Select room listing
                </label>
                <select
                  id="d-room"
                  value={renterForm.roomId || ''}
                  onChange={(e) => handleSelectRoom(e.target.value)}
                  className={inputCls}
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} — {formatCurrency(r.monthlyRent)}/mo ({r.neighborhood})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="d-goal" className="block text-xs font-medium text-slate-700 mb-1">
                    Message goal
                  </label>
                  <select
                    id="d-goal"
                    value={renterForm.focusGoal}
                    onChange={(e) =>
                      setRenterForm({
                        ...renterForm,
                        focusGoal: e.target.value as RenterDraftInputs['focusGoal'],
                      })
                    }
                    className={inputCls}
                  >
                    <option value="viewing">Request viewing</option>
                    <option value="negotiate">Politely negotiate</option>
                    <option value="clarify">Clarify bills / terms</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="d-tone" className="block text-xs font-medium text-slate-700 mb-1">
                    Tone
                  </label>
                  <select
                    id="d-tone"
                    value={renterForm.tone}
                    onChange={(e) =>
                      setRenterForm({
                        ...renterForm,
                        tone: e.target.value as RenterDraftInputs['tone'],
                      })
                    }
                    className={inputCls}
                  >
                    <option value="warm">Warm &amp; personable</option>
                    <option value="direct">Short &amp; direct</option>
                    <option value="professional">Formal / professional</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="d-move" className="block text-xs font-medium text-slate-700 mb-1">
                    Target move-in
                  </label>
                  <input
                    id="d-move"
                    type="date"
                    className={`${inputCls} font-mono tabular-nums`}
                    value={renterForm.moveInDate}
                    onChange={(e) => setRenterForm({ ...renterForm, moveInDate: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="d-len" className="block text-xs font-medium text-slate-700 mb-1">
                    Lease length
                  </label>
                  <input
                    id="d-len"
                    className={inputCls}
                    value={renterForm.leaseLength}
                    onChange={(e) => setRenterForm({ ...renterForm, leaseLength: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="d-bg" className="block text-xs font-medium text-slate-700 mb-1">
                  Brief intro about you
                </label>
                <textarea
                  id="d-bg"
                  rows={2}
                  className={inputCls}
                  value={renterForm.userBackground}
                  onChange={(e) => setRenterForm({ ...renterForm, userBackground: e.target.value })}
                />
              </div>

              <div>
                <label htmlFor="d-extra" className="block text-xs font-medium text-slate-700 mb-1">
                  Specific questions or negotiation points
                </label>
                <textarea
                  id="d-extra"
                  rows={3}
                  className={inputCls}
                  value={renterForm.customNotes}
                  onChange={(e) => setRenterForm({ ...renterForm, customNotes: e.target.value })}
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="l-area" className="block text-xs font-medium text-slate-700 mb-1">
                    Neighborhood
                  </label>
                  <input
                    id="l-area"
                    className={inputCls}
                    value={landlordForm.neighborhood}
                    onChange={(e) => setLandlordForm({ ...landlordForm, neighborhood: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="l-furn" className="block text-xs font-medium text-slate-700 mb-1">
                    Furnishing
                  </label>
                  <select
                    id="l-furn"
                    className={inputCls}
                    value={landlordForm.furnished}
                    onChange={(e) =>
                      setLandlordForm({ ...landlordForm, furnished: e.target.value as FurnishedStatus })
                    }
                  >
                    <option value="furnished">Furnished</option>
                    <option value="semi-furnished">Semi-furnished</option>
                    <option value="unfurnished">Unfurnished</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="l-rent" className="block text-xs font-medium text-slate-700 mb-1">
                    Monthly rent ($)
                  </label>
                  <input
                    id="l-rent"
                    type="number"
                    min={0}
                    className={`${inputCls} font-mono tabular-nums`}
                    value={landlordForm.monthlyRent}
                    onChange={(e) => setLandlordForm({ ...landlordForm, monthlyRent: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label htmlFor="l-dep" className="block text-xs font-medium text-slate-700 mb-1">
                    Deposit ($)
                  </label>
                  <input
                    id="l-dep"
                    type="number"
                    min={0}
                    className={`${inputCls} font-mono tabular-nums`}
                    value={landlordForm.deposit}
                    onChange={(e) => setLandlordForm({ ...landlordForm, deposit: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="l-bills" className="block text-xs font-medium text-slate-700 mb-1">
                  Utilities &amp; extra fees
                </label>
                <input
                  id="l-bills"
                  className={inputCls}
                  value={landlordForm.billsSummary}
                  onChange={(e) => setLandlordForm({ ...landlordForm, billsSummary: e.target.value })}
                />
              </div>

              <div>
                <label htmlFor="l-notes" className="block text-xs font-medium text-slate-700 mb-1">
                  Rough room bullet notes
                </label>
                <textarea
                  id="l-notes"
                  rows={6}
                  className={`${inputCls} font-mono text-xs leading-relaxed`}
                  value={landlordForm.roughNotes}
                  onChange={(e) => setLandlordForm({ ...landlordForm, roughNotes: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label htmlFor="l-rules" className="block text-xs font-medium text-slate-700 mb-1">
                    House rules
                  </label>
                  <input
                    id="l-rules"
                    className={inputCls}
                    value={landlordForm.houseRules}
                    onChange={(e) => setLandlordForm({ ...landlordForm, houseRules: e.target.value })}
                  />
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-400 rounded-md transition-colors cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Generating Draft...</span>
              </>
            ) : (
              <>
                <FileText className="w-4 h-4" aria-hidden="true" />
                <span>{mode === 'renter' ? 'Generate Inquiry Message' : 'Generate Compliant Listing'}</span>
              </>
            )}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-5">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              <p className="font-semibold">Draft generation failed</p>
              <p className="text-xs mt-1">{error}</p>
            </div>
          )}

          {loading && (
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3 animate-pulse">
              <div className="h-5 bg-slate-200 rounded w-1/3" />
              <div className="h-4 bg-slate-100 rounded w-full" />
              <div className="h-4 bg-slate-100 rounded w-5/6" />
              <div className="h-4 bg-slate-100 rounded w-4/6" />
            </div>
          )}

          {!loading && mode === 'renter' && !renterResult && !error && (
            <div className="bg-white border border-slate-200 rounded-lg px-6 py-14 text-center">
              <h2 className="font-display text-lg font-semibold text-slate-900">Draft a landlord-ready message</h2>
              <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
                Pick any room from your list, choose whether you are booking a viewing, negotiating, or clarifying bills, and generate a crisp ready-to-send draft.
              </p>
            </div>
          )}

          {!loading && mode === 'landlord' && !landlordResult && !error && (
            <div className="bg-white border border-slate-200 rounded-lg px-6 py-14 text-center">
              <h2 className="font-display text-lg font-semibold text-slate-900">Transform rough owner notes</h2>
              <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
                Paste bullet points—even messy ones—and RoomPulse AI will structure a transparent, fair-housing-safe room listing with compliance flags.
              </p>
            </div>
          )}

          {!loading && mode === 'renter' && renterResult && (
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">Suggested subject line</p>
                  <h2 className="font-display text-base font-semibold text-slate-900 mt-0.5">
                    {renterResult.subject}
                  </h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTextFile('roompulse-inquiry.txt', formattedOutput())}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-md text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                {renterResult.message}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <p className="font-semibold text-slate-800 mb-1.5">Key points covered</p>
                  <ul className="space-y-1 text-slate-600 list-disc pl-4">
                    {renterResult.keyPointsIncluded.map((k, i) => (
                      <li key={i}>{k}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-slate-800 mb-1.5">Checklist before sending</p>
                  <ul className="space-y-1 text-slate-600 list-disc pl-4">
                    {renterResult.checklistBeforeSending.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <p className="pt-3 border-t border-slate-100 text-xs text-teal-800">
                <span className="font-semibold">Tip: </span>
                {renterResult.negotiationTip}
              </p>
            </div>
          )}

          {!loading && mode === 'landlord' && landlordResult && (
            <div className="space-y-4">
              {landlordResult.complianceNotes.length > 0 && (
                <div className="p-4 bg-amber-50 border border-amber-300 rounded-lg space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                    <span>Compliance &amp; Transparency Adjustments</span>
                  </div>
                  <ul className="space-y-1 text-xs text-amber-900 list-disc pl-5 leading-relaxed">
                    {landlordResult.complianceNotes.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-slate-900">{landlordResult.title}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">{landlordResult.headline}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTextFile('roompulse-listing.md', formattedOutput(), 'text/markdown;charset=utf-8')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export .md</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {landlordResult.description}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 border-t border-slate-100 text-xs">
                  <div>
                    <p className="font-semibold text-slate-800 mb-1.5">Highlights</p>
                    <ul className="space-y-1 text-slate-600 list-disc pl-4">
                      {landlordResult.structuredHighlights.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 mb-1.5">Included &amp; excluded</p>
                    <ul className="space-y-1 text-slate-600 list-disc pl-4">
                      {landlordResult.includedAndExcluded.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 mb-1.5">House rules</p>
                    <ul className="space-y-1 text-slate-600 list-disc pl-4">
                      {landlordResult.houseRulesSection.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 text-xs text-slate-700">
                  <span className="font-semibold">Pricing &amp; deposit check: </span>
                  {landlordResult.pricingCheck}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  Copy,
  Download,
  Loader2,
  Mail,
  SlidersHorizontal,
} from 'lucide-react';
import { LIFESTYLE_TAG_OPTIONS } from '../data/rooms';
import { MatcherInputs, MatcherResponse, RoomListing } from '../types';
import { runRoomMatcher } from '../utils/api';
import { copyText, downloadTextFile, formatCurrency } from '../utils/format';

interface MatcherViewProps {
  rooms: RoomListing[];
  preset?: MatcherInputs | null;
  onPresetConsumed: () => void;
  onInspectCost: (room: RoomListing) => void;
  onDraftInquiry: (room: RoomListing) => void;
}

const DEFAULT_PREFS: MatcherInputs = {
  monthlyBudget: 1050,
  availableMoveInCash: 2200,
  preferredArea: 'University District',
  maxCommuteMinutes: 25,
  moveInDate: '2027-01-15',
  lifestyleTags: ['Quiet study', 'WFH desk', 'Furnished'],
  priorityNotes: 'Looking for predictable weekday noise, good daylight, and no surprise winter utility spikes.',
};

const PRESETS: Array<{ label: string; values: MatcherInputs }> = [
  {
    label: 'Quiet Grad Student',
    values: {
      monthlyBudget: 950,
      availableMoveInCash: 1900,
      preferredArea: 'University District',
      maxCommuteMinutes: 20,
      moveInDate: '2027-01-15',
      lifestyleTags: ['Quiet study', 'Furnished', 'Natural light'],
      priorityNotes: 'Prefer quiet hours and easy transit to campus.',
    },
  },
  {
    label: 'Remote WFH Pro',
    values: {
      monthlyBudget: 1350,
      availableMoveInCash: 3000,
      preferredArea: 'North Hill or Downtown',
      maxCommuteMinutes: 20,
      moveInDate: '2027-02-01',
      lifestyleTags: ['WFH desk', 'Private bath', 'Furnished'],
      priorityNotes: 'Fast fiber internet and quiet room for daily video calls.',
    },
  },
  {
    label: 'Tight Budget Conflict',
    values: {
      monthlyBudget: 700,
      availableMoveInCash: 1200,
      preferredArea: 'University District',
      maxCommuteMinutes: 20,
      moveInDate: '2027-01-15',
      lifestyleTags: ['Quiet study', 'Furnished'],
      priorityNotes: 'Cannot exceed $700/mo all-in including utilities or $1,200 move-in cash.',
    },
  },
];

function verdictStyle(verdict: string): string {
  switch (verdict) {
    case 'Strong Fit':
      return 'text-emerald-800 bg-emerald-50 border-emerald-200';
    case 'Good Fit':
      return 'text-teal-800 bg-teal-50 border-teal-200';
    case 'Stretch':
      return 'text-amber-800 bg-amber-50 border-amber-200';
    default:
      return 'text-red-800 bg-red-50 border-red-200';
  }
}

export function MatcherView({
  rooms,
  preset,
  onPresetConsumed,
  onInspectCost,
  onDraftInquiry,
}: MatcherViewProps) {
  const [form, setForm] = useState<MatcherInputs>(DEFAULT_PREFS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MatcherResponse | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (preset) {
      setForm(preset);
      setError(null);
      onPresetConsumed();
    }
  }, [preset, onPresetConsumed]);

  const toggleTag = (tag: string) => {
    setForm((prev) => ({
      ...prev,
      lifestyleTags: prev.lifestyleTags.includes(tag)
        ? prev.lifestyleTags.filter((t) => t !== tag)
        : [...prev.lifestyleTags, tag],
    }));
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await runRoomMatcher(form, rooms);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze room matches.');
    } finally {
      setLoading(false);
    }
  };

  const formatReportText = (): string => {
    if (!result) return '';
    const lines = [
      'RoomPulse AI — Smart Room Match Report',
      `Budget: $${form.monthlyBudget}/mo | Move-in cash: $${form.availableMoveInCash} | Area: ${form.preferredArea}`,
      '',
    ];
    if (result.conflictWarning) {
      lines.push(`CONFLICT ALERT: ${result.conflictWarning}`, '');
    }
    lines.push(`Summary: ${result.summary}`, '');
    lines.push('Ranked Matches:');
    result.rankedMatches.forEach((m, i) => {
      lines.push(
        `${i + 1}. ${m.roomTitle} — ${m.fitScore}/100 (${m.verdict}) | True monthly: $${m.estimatedTrueMonthly} | Upfront: $${m.upfrontCashNeeded}`,
        `   Why it fits: ${m.fitExplanation}`,
        ...m.hiddenCostWarnings.map((w) => `   ! Warning: ${w}`),
        ''
      );
    });
    if (result.assumptions.length) {
      lines.push('Assumptions:', ...result.assumptions.map((a) => `- ${a}`));
    }
    return lines.join('\n');
  };

  const handleCopy = async () => {
    const ok = await copyText(formatReportText());
    if (ok) {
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
            Smart Room Matcher &amp; Fit Analyzer
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Ranks all {rooms.length} saved rooms by true monthly cost, upfront cash requirement, commute, and lifestyle compatibility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-500 mr-1">Presets:</span>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setForm(p.values)}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Input Form */}
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="m-budget" className="block text-xs font-medium text-slate-700 mb-1">
                Monthly budget ($)
              </label>
              <input
                id="m-budget"
                type="number"
                min={100}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.monthlyBudget}
                onChange={(e) => setForm({ ...form, monthlyBudget: Number(e.target.value) })}
              />
            </div>
            <div>
              <label htmlFor="m-cash" className="block text-xs font-medium text-slate-700 mb-1">
                Move-in cash ($)
              </label>
              <input
                id="m-cash"
                type="number"
                min={0}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.availableMoveInCash}
                onChange={(e) => setForm({ ...form, availableMoveInCash: Number(e.target.value) })}
              />
            </div>
          </div>

          <div>
            <label htmlFor="m-area" className="block text-xs font-medium text-slate-700 mb-1">
              Preferred area / campus / hub
            </label>
            <input
              id="m-area"
              className={inputCls}
              value={form.preferredArea}
              onChange={(e) => setForm({ ...form, preferredArea: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="m-commute" className="block text-xs font-medium text-slate-700 mb-1">
                Max commute (min)
              </label>
              <input
                id="m-commute"
                type="number"
                min={1}
                max={180}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.maxCommuteMinutes}
                onChange={(e) => setForm({ ...form, maxCommuteMinutes: Number(e.target.value) })}
              />
            </div>
            <div>
              <label htmlFor="m-date" className="block text-xs font-medium text-slate-700 mb-1">
                Move-in date
              </label>
              <input
                id="m-date"
                type="date"
                className={`${inputCls} font-mono tabular-nums`}
                value={form.moveInDate}
                onChange={(e) => setForm({ ...form, moveInDate: e.target.value })}
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">Lifestyle priorities</span>
            <div className="flex flex-wrap gap-1.5">
              {LIFESTYLE_TAG_OPTIONS.map((tag) => {
                const active = form.lifestyleTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-slate-600 border-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="m-notes" className="block text-xs font-medium text-slate-700 mb-1">
              Extra context or dealbreakers
            </label>
            <textarea
              id="m-notes"
              rows={3}
              className={inputCls}
              value={form.priorityNotes}
              onChange={(e) => setForm({ ...form, priorityNotes: e.target.value })}
            />
          </div>

          <button
            type="submit"
            disabled={loading || rooms.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-400 rounded-md transition-colors cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Analyzing {rooms.length} Rooms...</span>
              </>
            ) : (
              <>
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                <span>Rank &amp; Analyze Fit</span>
              </>
            )}
          </button>
        </form>

        {/* Results Panel */}
        <div className="lg:col-span-8 space-y-5">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              <p className="font-semibold">Analysis failed</p>
              <p className="text-xs mt-1">{error}</p>
            </div>
          )}

          {loading && !result && (
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 animate-pulse">
              <div className="h-5 bg-slate-200 rounded w-1/3" />
              <div className="h-4 bg-slate-100 rounded w-5/6" />
              <div className="pt-4 space-y-3 border-t border-slate-100">
                <div className="h-24 bg-slate-100 rounded" />
                <div className="h-24 bg-slate-100 rounded" />
                <div className="h-24 bg-slate-100 rounded" />
              </div>
            </div>
          )}

          {!loading && !result && !error && (
            <div className="bg-white border border-slate-200 rounded-lg px-6 py-14 text-center">
              <h2 className="font-display text-lg font-semibold text-slate-900">Ready to score {rooms.length} rooms</h2>
              <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
                Adjust your monthly ceiling, move-in cash, and lifestyle priorities—or choose a preset above—then run the analysis to see ranked matches and hidden-cost warnings.
              </p>
            </div>
          )}

          {result && (
            <div className="space-y-5">
              {/* Conflict banner always FIRST */}
              {result.conflictWarning && (
                <div className="p-4 bg-amber-50 border border-amber-300 rounded-lg flex items-start gap-3">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-amber-900">Budget / Upfront Cash Gap Detected</p>
                    <p className="text-sm text-amber-900 mt-1 leading-relaxed">{result.conflictWarning}</p>
                  </div>
                </div>
              )}

              {/* Summary & export controls */}
              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-900">Analyst Summary</h2>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">{result.summary}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer whitespace-nowrap"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadTextFile('roompulse-match-report.txt', formatReportText())}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export</span>
                    </button>
                  </div>
                </div>

                {result.recommendedAdjustments.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-800 mb-1.5">Recommended adjustments</p>
                    <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                      {result.recommendedAdjustments.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.assumptions.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-800 mb-1.5">Stated assumptions</p>
                    <ul className="space-y-1 text-xs text-slate-500 list-disc pl-4">
                      {result.assumptions.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Ranked matches */}
              <div className="space-y-3.5">
                {result.rankedMatches.map((match, idx) => {
                  const roomObj = rooms.find((r) => r.id === match.roomId || r.title === match.roomTitle);
                  return (
                    <article
                      key={`${match.roomId}-${idx}`}
                      className="bg-white border border-slate-200 rounded-lg p-5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono tabular-nums text-slate-400">#{idx + 1}</span>
                            <span
                              className={`px-2 py-0.5 text-[11px] font-semibold border rounded-sm ${verdictStyle(
                                match.verdict
                              )}`}
                            >
                              {match.verdict}
                            </span>
                            {roomObj && (
                              <span className="text-slate-500">
                                {roomObj.neighborhood} · {roomObj.commuteMinutes}m {roomObj.commuteMode}
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-lg font-semibold text-slate-900 mt-1.5">
                            {match.roomTitle}
                          </h3>
                        </div>

                        <div className="flex items-center sm:flex-col sm:items-end gap-4 sm:gap-0.5 shrink-0">
                          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
                            {match.fitScore}
                            <span className="text-xs font-normal text-slate-500">/100</span>
                          </div>
                          <div className="text-xs font-mono tabular-nums text-slate-600">
                            {formatCurrency(match.estimatedTrueMonthly)}/mo · {formatCurrency(match.upfrontCashNeeded)} upfront
                          </div>
                        </div>
                      </div>

                      <p className="text-sm text-slate-700 mt-2.5 leading-relaxed">{match.fitExplanation}</p>

                      <div className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div>
                          <p className="font-semibold text-slate-800 mb-1.5">Strengths</p>
                          <ul className="space-y-1 text-slate-600 list-disc pl-4">
                            {match.pros.map((p, i) => (
                              <li key={i}>{p}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="font-semibold text-slate-800 mb-1.5">Trade-offs</p>
                          <ul className="space-y-1 text-slate-600 list-disc pl-4">
                            {match.tradeoffs.map((t, i) => (
                              <li key={i}>{t}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {match.hiddenCostWarnings.length > 0 && (
                        <div className="mt-3.5 px-3 py-2.5 bg-amber-50/80 border border-amber-200 rounded-md text-xs text-amber-900">
                          <p className="font-semibold mb-1">Hidden-cost &amp; terms warnings</p>
                          <ul className="space-y-0.5 list-disc pl-4">
                            {match.hiddenCostWarnings.map((w, i) => (
                              <li key={i}>{w}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {roomObj && (
                        <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onInspectCost(roomObj)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-teal-800 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Run Cost Split</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDraftInquiry(roomObj)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-teal-800 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Draft Inquiry</span>
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { LeaseAuditResponse, RiskSeverity } from '../types';
import { runLeaseAudit } from '../utils/api';
import { copyText, downloadTextFile } from '../utils/format';

interface LeaseAuditViewProps {
  preset?: { text: string; sourceType: 'lease' | 'listing' } | null;
  onPresetConsumed: () => void;
}

const AUDIT_PRESETS: Array<{ label: string; sourceType: 'lease' | 'listing'; text: string }> = [
  {
    label: 'High-Risk Lease',
    sourceType: 'lease',
    text: `1. Rent & Utilities: Tenant pays $795/month on the 1st. "Utilities included" covers normal usage; Landlord may bill extra AC/heating charges at Landlord's sole discretion whenever usage feels excessive. Late fee is $75 on the 2nd day plus $25/day thereafter.
2. Security Deposit: Deposit of $1,590 is held until 90 days after move-out. Any painting, normal carpet wear, or leaving before 12 months results in automatic full forfeiture of the deposit.
3. Entry & Inspection: Landlord or contractor may enter the bedroom at any time to check plumbing or show the room to future applicants without prior notice.
4. Early Departure: Tenant may not break the lease, transfer the lease, or sublet under any circumstances. If Tenant leaves early, Tenant owes all remaining months plus a $500 re-listing fee.`,
  },
  {
    label: 'Vague Room Ad',
    sourceType: 'listing',
    text: `Cozy private room near downtown — $720/mo! Fast Wi-Fi and utilities "mostly handled" (small seasonal share varies depending on house usage). Cash deposit equal to two months preferred to hold the room before tour. Quiet drama-free household, rules explained once you move in. Minimum stay roughly 6–12 months depending on schedule.`,
  },
  {
    label: 'Standard Balanced Clause',
    sourceType: 'lease',
    text: `Monthly rent is $950, due on the 1st with a 5-day grace period before a $35 late fee. Security deposit is $950, refundable within 30 days after move-out minus itemized damages beyond normal wear and tear. Landlord provides at least 24 hours written notice before non-emergency entry. Either party may terminate after the 12-month term with 30 days written notice. Tenants share internet, electricity, and gas equally using monthly utility statements.`,
  },
];

function SeverityTag({ severity }: { severity: RiskSeverity }) {
  if (severity === 'High') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-red-50 text-red-800 border border-red-200 rounded-sm whitespace-nowrap shrink-0">
        <AlertCircle className="w-3 h-3" aria-hidden="true" />
        <span>High Risk</span>
      </span>
    );
  }
  if (severity === 'Medium') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded-sm whitespace-nowrap shrink-0">
        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
        <span>Medium Risk</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-sm whitespace-nowrap shrink-0">
      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
      <span>Low Risk</span>
    </span>
  );
}

export function LeaseAuditView({ preset, onPresetConsumed }: LeaseAuditViewProps) {
  const [sourceType, setSourceType] = useState<'lease' | 'listing'>('lease');
  const [text, setText] = useState(AUDIT_PRESETS[0].text);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LeaseAuditResponse | null>(null);
  const [copiedQuestions, setCopiedQuestions] = useState(false);

  useEffect(() => {
    if (preset) {
      setSourceType(preset.sourceType);
      setText(preset.text);
      setResult(null);
      setError(null);
      onPresetConsumed();
    }
  }, [preset, onPresetConsumed]);

  const handleAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await runLeaseAudit(text, sourceType);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to audit the provided text.');
    } finally {
      setLoading(false);
    }
  };

  const exportAudit = (): string => {
    if (!result) return '';
    const lines = [
      `RoomPulse AI — Lease & Listing Audit (${result.overallRisk} Overall Risk)`,
      '',
      result.executiveSummary,
      '',
      'Flagged Clauses:',
      ...result.clauses.map(
        (c) => `[${c.severity}] ${c.topic}: "${c.excerpt}"\n  Plain English: ${c.plainEnglish}\n  Ask/Edit: ${c.recommendation}`
      ),
      '',
      'Missing Clauses to Clarify:',
      ...result.missingClauses.map((m) => `- ${m.clause}: ${m.whyItMatters} (Ask: "${m.questionToAsk}")`),
      '',
      'Follow-Up Questions for Landlord:',
      ...result.followUpQuestions.map((q, i) => `${i + 1}. ${q}`),
      '',
      result.disclaimer,
    ];
    return lines.join('\n');
  };

  const handleCopyQuestions = async () => {
    if (!result) return;
    const body = result.followUpQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n');
    if (await copyText(body)) {
      setCopiedQuestions(true);
      setTimeout(() => setCopiedQuestions(false), 1800);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Lease &amp; Listing Red-Flag Auditor
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Paste lease clauses or room descriptions to surface financial ambiguities, missing protections, and polite questions to ask before paying.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-500 mr-1">Samples:</span>
          {AUDIT_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setSourceType(p.sourceType);
                setText(p.text);
                setResult(null);
              }}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleAudit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">Input type</span>
            <div className="inline-flex p-1 bg-slate-100 border border-slate-200 rounded-md">
              {(
                [
                  ['lease', 'Lease Clauses'],
                  ['listing', 'Room Listing Text'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSourceType(id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                    sourceType === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="audit-text" className="block text-xs font-medium text-slate-700 mb-1">
              Paste text to screen
            </label>
            <textarea
              id="audit-text"
              rows={12}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste rental agreement paragraphs, deposit terms, utility wording, or a room advertisement..."
              className="w-full px-3 py-2.5 text-xs leading-relaxed font-mono bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
            <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-1 text-right">
              {text.length} / 12,000 chars
            </p>
          </div>

          <button
            type="submit"
            disabled={loading || text.trim().length < 25}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-400 rounded-md transition-colors cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Screening Clauses...</span>
              </>
            ) : (
              <>
                <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                <span>Audit for Red Flags</span>
              </>
            )}
          </button>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Informational screening only—not formal legal advice. Local tenant laws govern enforceability of deposits, late fees, and entry notice.
          </p>
        </form>

        <div className="lg:col-span-7 space-y-5">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              <p className="font-semibold">Audit failed</p>
              <p className="text-xs mt-1">{error}</p>
            </div>
          )}

          {loading && !result && (
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3 animate-pulse">
              <div className="h-5 bg-slate-200 rounded w-1/4" />
              <div className="h-4 bg-slate-100 rounded w-5/6" />
              <div className="h-20 bg-slate-100 rounded" />
              <div className="h-20 bg-slate-100 rounded" />
            </div>
          )}

          {!loading && !result && !error && (
            <div className="bg-white border border-slate-200 rounded-lg px-6 py-14 text-center">
              <h2 className="font-display text-lg font-semibold text-slate-900">No text audited yet</h2>
              <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
                Click one of the sample buttons above—or open Test Cases—and run the audit to see clause severity tags, missing items, and follow-up questions.
              </p>
            </div>
          )}

          {result && (
            <div className="space-y-5">
              {/* Executive summary */}
              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <SeverityTag severity={result.overallRisk} />
                    <h2 className="font-display text-lg font-semibold text-slate-900 mt-2">
                      Screening Summary
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadTextFile('roompulse-lease-audit.txt', exportAudit())}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Audit</span>
                  </button>
                </div>
                <p className="text-sm text-slate-700 mt-2 leading-relaxed">{result.executiveSummary}</p>
              </div>

              {/* Clause-by-clause review */}
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Clause Breakdown ({result.clauses.length})
                  </h3>
                </div>
                <div className="divide-y divide-slate-200">
                  {result.clauses.map((c, idx) => (
                    <div key={idx} className="p-5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">{c.topic}</span>
                        <SeverityTag severity={c.severity} />
                      </div>
                      <blockquote className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-2 leading-relaxed">
                        &ldquo;{c.excerpt}&rdquo;
                      </blockquote>
                      <p className="text-sm text-slate-700 leading-relaxed">{c.plainEnglish}</p>
                      <p className="text-xs text-teal-800">
                        <span className="font-semibold">Suggested clarification: </span>
                        {c.recommendation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Missing clauses */}
              {result.missingClauses.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Missing Clauses to Clarify
                  </h3>
                  <div className="divide-y divide-slate-100">
                    {result.missingClauses.map((m, idx) => (
                      <div key={idx} className="py-3 first:pt-1 last:pb-0 text-xs space-y-1">
                        <p className="font-semibold text-slate-900">{m.clause}</p>
                        <p className="text-slate-600">{m.whyItMatters}</p>
                        <p className="text-slate-700">
                          <span className="font-medium text-teal-800">Ask: </span>&ldquo;{m.questionToAsk}&rdquo;
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Ready-to-send questions */}
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Polite Follow-Up Questions
                  </h3>
                  <button
                    type="button"
                    onClick={handleCopyQuestions}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    {copiedQuestions ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedQuestions ? 'Copied' : 'Copy Questions'}</span>
                  </button>
                </div>
                <ol className="space-y-2 text-sm text-slate-700 list-decimal pl-5 leading-relaxed">
                  {result.followUpQuestions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ol>
                <p className="pt-3 border-t border-slate-100 text-[11px] text-slate-500">{result.disclaimer}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Calculator, Check, Copy, Download, Loader2 } from 'lucide-react';
import { CostEstimatorResponse, CostInputs, RoomListing } from '../types';
import { runCostEstimate } from '../utils/api';
import { copyText, downloadTextFile, formatCurrency } from '../utils/format';

interface CostSplitViewProps {
  rooms: RoomListing[];
  preset?: CostInputs | null;
  onPresetConsumed: () => void;
}

const DEFAULT_COST: CostInputs = {
  roomTitle: 'Maple Court Sunny Room (Full Unit Split)',
  neighborhood: 'University District',
  baseRent: 2450,
  securityDeposit: 2450,
  electricity: 145,
  gas: 110,
  internet: 75,
  waterTrash: 65,
  otherFees: 0,
  roommates: 3,
  leaseMonths: 12,
  billsIncluded: false,
  monthlyBudget: 980,
};

export function CostSplitView({ rooms, preset, onPresetConsumed }: CostSplitViewProps) {
  const [form, setForm] = useState<CostInputs>(DEFAULT_COST);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CostEstimatorResponse | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (preset) {
      setForm(preset);
      setResult(null);
      setError(null);
      onPresetConsumed();
    }
  }, [preset, onPresetConsumed]);

  const liveMath = useMemo(() => {
    const roommates = Math.max(1, Number(form.roommates) || 1);
    const leaseMonths = Math.max(1, Number(form.leaseMonths) || 12);
    const baseRent = Math.max(0, Number(form.baseRent) || 0);
    const securityDeposit = Math.max(0, Number(form.securityDeposit) || 0);
    const utilities = form.billsIncluded
      ? Math.max(0, Number(form.otherFees) || 0)
      : Math.max(0, Number(form.electricity) || 0) +
        Math.max(0, Number(form.gas) || 0) +
        Math.max(0, Number(form.internet) || 0) +
        Math.max(0, Number(form.waterTrash) || 0) +
        Math.max(0, Number(form.otherFees) || 0);

    const householdMonthly = baseRent + utilities;
    const perPersonMonthly = householdMonthly / roommates;
    const perPersonRent = baseRent / roommates;
    const perPersonUtilities = utilities / roommates;
    const upfrontTotal = baseRent + securityDeposit;
    const upfrontPerPerson = upfrontTotal / roommates;
    const leaseTotalPerPerson = (householdMonthly * leaseMonths + securityDeposit) / roommates;
    const depositRatio = baseRent > 0 ? securityDeposit / baseRent : 0;

    return {
      utilities,
      householdMonthly,
      perPersonMonthly,
      perPersonRent,
      perPersonUtilities,
      upfrontTotal,
      upfrontPerPerson,
      leaseTotalPerPerson,
      depositRatio,
    };
  }, [form]);

  const loadFromRoom = (roomId: string) => {
    const room = rooms.find((r) => r.id === roomId);
    if (!room) return;
    const isIncluded = room.billsPolicy === 'included';
    const est = room.estimatedMonthlyBills;
    setForm({
      roomTitle: room.title,
      neighborhood: room.neighborhood,
      baseRent: room.monthlyRent,
      securityDeposit: room.deposit,
      electricity: isIncluded ? 0 : Math.round(est * 0.35),
      gas: isIncluded ? 0 : Math.round(est * 0.25),
      internet: isIncluded ? 0 : Math.round(est * 0.22),
      waterTrash: isIncluded ? 0 : Math.round(est * 0.18),
      otherFees: 0,
      roommates: 1,
      leaseMonths: room.minLeaseMonths,
      billsIncluded: isIncluded,
      monthlyBudget: Math.round(room.monthlyRent + est * 0.9),
    });
    setResult(null);
  };

  const handleEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await runCostEstimate(form);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete fair-rent analysis.');
    } finally {
      setLoading(false);
    }
  };

  const exportText = (): string => {
    const lines = [
      'RoomPulse AI — True Cost & Split-Bill Breakdown',
      `${form.roomTitle || 'Custom Scenario'} (${form.neighborhood})`,
      `Roommates: ${form.roommates} | Lease: ${form.leaseMonths} months`,
      '',
      `Per-person monthly total: ${formatCurrency(liveMath.perPersonMonthly, 2)}`,
      `  - Base rent share: ${formatCurrency(liveMath.perPersonRent, 2)}`,
      `  - Utilities & fees share: ${formatCurrency(liveMath.perPersonUtilities, 2)}`,
      `Upfront move-in cash per person (1st month + deposit): ${formatCurrency(liveMath.upfrontPerPerson, 2)}`,
      `Full lease commitment incl. deposit (per person): ${formatCurrency(liveMath.leaseTotalPerPerson, 2)}`,
      '',
    ];
    if (result) {
      if (result.conflictFlag) lines.push(`CONFLICT: ${result.conflictFlag}`, '');
      lines.push(
        `Market Rating: ${result.marketFairnessRating}`,
        result.fairnessSummary,
        '',
        'Negotiation Talking Points:',
        ...result.negotiationPoints.map((p) => `- ${p}`),
        '',
        'Assumptions:',
        ...result.assumptions.map((a) => `- ${a}`)
      );
    }
    return lines.join('\n');
  };

  const handleCopy = async () => {
    if (await copyText(exportText())) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700';

  const budgetGap =
    form.monthlyBudget && form.monthlyBudget > 0 && liveMath.perPersonMonthly > form.monthlyBudget
      ? liveMath.perPersonMonthly - form.monthlyBudget
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Fair Rent &amp; Split-Bill Estimator
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Live arithmetic breakdown of true monthly cost, per-person shares, and upfront deposit exposure—plus AI fairness &amp; negotiation checks.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-600 shrink-0">
          <span className="whitespace-nowrap">Load room:</span>
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) loadFromRoom(e.target.value);
            }}
            className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-900 max-w-[220px] truncate cursor-pointer"
          >
            <option value="">Choose saved room...</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title} ({formatCurrency(r.monthlyRent)})
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Live deterministic KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-6 bg-white border border-slate-200 rounded-lg p-5">
        <div>
          <p className="text-xs text-slate-500">True cost / person</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {formatCurrency(liveMath.perPersonMonthly, 2)}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
            {formatCurrency(liveMath.perPersonRent)} rent + {formatCurrency(liveMath.perPersonUtilities)} bills
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Upfront cash / person</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {formatCurrency(liveMath.upfrontPerPerson, 2)}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
            Deposit ratio: {liveMath.depositRatio.toFixed(2)}× rent
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Household monthly</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {formatCurrency(liveMath.householdMonthly, 2)}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
            Split across {form.roommates} {form.roommates === 1 ? 'person' : 'roommates'}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">{form.leaseMonths}-mo commitment / person</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {formatCurrency(liveMath.leaseTotalPerPerson, 0)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Includes refundable deposit</p>
        </div>
      </section>

      {budgetGap > 0 && (
        <div className="px-4 py-3 bg-amber-50 border border-amber-300 rounded-md flex items-start gap-2.5 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            <span className="font-semibold">Budget gap: </span>
            Per-person true monthly cost ({formatCurrency(liveMath.perPersonMonthly, 2)}) exceeds your target budget ({formatCurrency(form.monthlyBudget || 0)}) by{' '}
            <span className="font-mono tabular-nums font-semibold">{formatCurrency(budgetGap, 2)}/mo</span>.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form */}
        <form
          onSubmit={handleEstimate}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div>
            <label htmlFor="c-area" className="block text-xs font-medium text-slate-700 mb-1">
              Neighborhood / market area
            </label>
            <input
              id="c-area"
              className={inputCls}
              value={form.neighborhood}
              onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="c-rent" className="block text-xs font-medium text-slate-700 mb-1">
                Base monthly rent ($)
              </label>
              <input
                id="c-rent"
                type="number"
                min={0}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.baseRent}
                onChange={(e) => setForm({ ...form, baseRent: Number(e.target.value) })}
              />
            </div>
            <div>
              <label htmlFor="c-dep" className="block text-xs font-medium text-slate-700 mb-1">
                Security deposit ($)
              </label>
              <input
                id="c-dep"
                type="number"
                min={0}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.securityDeposit}
                onChange={(e) => setForm({ ...form, securityDeposit: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="c-mates" className="block text-xs font-medium text-slate-700 mb-1">
                Roommates
              </label>
              <input
                id="c-mates"
                type="number"
                min={1}
                max={12}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.roommates}
                onChange={(e) => setForm({ ...form, roommates: Number(e.target.value) })}
              />
            </div>
            <div>
              <label htmlFor="c-months" className="block text-xs font-medium text-slate-700 mb-1">
                Lease (mo)
              </label>
              <input
                id="c-months"
                type="number"
                min={1}
                max={60}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.leaseMonths}
                onChange={(e) => setForm({ ...form, leaseMonths: Number(e.target.value) })}
              />
            </div>
            <div>
              <label htmlFor="c-target" className="block text-xs font-medium text-slate-700 mb-1">
                My cap ($/mo)
              </label>
              <input
                id="c-target"
                type="number"
                min={0}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.monthlyBudget ?? ''}
                onChange={(e) => setForm({ ...form, monthlyBudget: e.target.value ? Number(e.target.value) : undefined })}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.billsIncluded}
              onChange={(e) => setForm({ ...form, billsIncluded: e.target.checked })}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span>Core utilities included in base rent</span>
          </label>

          <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="c-elec" className="block text-xs font-medium text-slate-600 mb-1">
                Electricity ($/mo)
              </label>
              <input
                id="c-elec"
                type="number"
                min={0}
                disabled={form.billsIncluded}
                className={`${inputCls} font-mono tabular-nums disabled:bg-slate-50 disabled:text-slate-400`}
                value={form.electricity}
                onChange={(e) => setForm({ ...form, electricity: Number(e.target.value) })}
              />
            </div>
            <div>
              <label htmlFor="c-gas" className="block text-xs font-medium text-slate-600 mb-1">
                Gas / heating ($/mo)
              </label>
              <input
                id="c-gas"
                type="number"
                min={0}
                disabled={form.billsIncluded}
                className={`${inputCls} font-mono tabular-nums disabled:bg-slate-50 disabled:text-slate-400`}
                value={form.gas}
                onChange={(e) => setForm({ ...form, gas: Number(e.target.value) })}
              />
            </div>
            <div>
              <label htmlFor="c-net" className="block text-xs font-medium text-slate-600 mb-1">
                Internet ($/mo)
              </label>
              <input
                id="c-net"
                type="number"
                min={0}
                disabled={form.billsIncluded}
                className={`${inputCls} font-mono tabular-nums disabled:bg-slate-50 disabled:text-slate-400`}
                value={form.internet}
                onChange={(e) => setForm({ ...form, internet: Number(e.target.value) })}
              />
            </div>
            <div>
              <label htmlFor="c-water" className="block text-xs font-medium text-slate-600 mb-1">
                Water / trash ($/mo)
              </label>
              <input
                id="c-water"
                type="number"
                min={0}
                disabled={form.billsIncluded}
                className={`${inputCls} font-mono tabular-nums disabled:bg-slate-50 disabled:text-slate-400`}
                value={form.waterTrash}
                onChange={(e) => setForm({ ...form, waterTrash: Number(e.target.value) })}
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="c-fees" className="block text-xs font-medium text-slate-600 mb-1">
                Extra monthly fees / parking / pet / HVAC surcharge ($)
              </label>
              <input
                id="c-fees"
                type="number"
                min={0}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.otherFees}
                onChange={(e) => setForm({ ...form, otherFees: Number(e.target.value) })}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-400 rounded-md transition-colors cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Evaluating Fairness...</span>
              </>
            ) : (
              <>
                <Calculator className="w-4 h-4" aria-hidden="true" />
                <span>Run Market Fairness Check</span>
              </>
            )}
          </button>
        </form>

        {/* Right Breakdown + AI Output */}
        <div className="lg:col-span-7 space-y-5">
          {/* Clean tabular bill split table */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-slate-900">Cost Breakdown Table</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile('roompulse-cost-split.txt', exportText())}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
              </div>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-5 text-left font-medium">Line item</th>
                  <th className="py-2.5 px-4 text-right font-medium">Household</th>
                  <th className="py-2.5 px-5 text-right font-medium">Per person (÷{form.roommates})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <td className="py-2.5 px-5">Base monthly rent</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatCurrency(form.baseRent, 2)}</td>
                  <td className="py-2.5 px-5 text-right font-mono tabular-nums">{formatCurrency(liveMath.perPersonRent, 2)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5">Utilities &amp; recurring fees</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatCurrency(liveMath.utilities, 2)}</td>
                  <td className="py-2.5 px-5 text-right font-mono tabular-nums">{formatCurrency(liveMath.perPersonUtilities, 2)}</td>
                </tr>
                <tr className="bg-slate-50/60 font-semibold text-slate-900">
                  <td className="py-2.5 px-5">True monthly total</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatCurrency(liveMath.householdMonthly, 2)}</td>
                  <td className="py-2.5 px-5 text-right font-mono tabular-nums">{formatCurrency(liveMath.perPersonMonthly, 2)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5">Security deposit ({liveMath.depositRatio.toFixed(2)}× rent)</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatCurrency(form.securityDeposit, 2)}</td>
                  <td className="py-2.5 px-5 text-right font-mono tabular-nums">
                    {formatCurrency(form.securityDeposit / Math.max(1, form.roommates), 2)}
                  </td>
                </tr>
                <tr className="font-semibold text-slate-900">
                  <td className="py-2.5 px-5">Upfront move-in cash (1st mo + deposit)</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatCurrency(liveMath.upfrontTotal, 2)}</td>
                  <td className="py-2.5 px-5 text-right font-mono tabular-nums">{formatCurrency(liveMath.upfrontPerPerson, 2)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              <p className="font-semibold">Fairness check failed</p>
              <p className="text-xs mt-1">{error}</p>
            </div>
          )}

          {loading && !result && (
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3 animate-pulse">
              <div className="h-5 bg-slate-200 rounded w-1/3" />
              <div className="h-4 bg-slate-100 rounded w-5/6" />
              <div className="h-4 bg-slate-100 rounded w-2/3" />
            </div>
          )}

          {result && (
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
              {result.conflictFlag && (
                <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-md flex items-start gap-2.5 text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">{result.conflictFlag}</p>
                </div>
              )}

              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="inline-block px-2 py-0.5 text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200 rounded-sm">
                    {result.marketFairnessRating}
                  </span>
                  <h3 className="font-display text-lg font-semibold text-slate-900 mt-1.5">
                    Market Fairness Sanity Check
                  </h3>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-slate-500">Typical urban est. range</p>
                  <p className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {formatCurrency(result.estimatedMonthlyRange.low)} – {formatCurrency(result.estimatedMonthlyRange.high)}/mo
                  </p>
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{result.fairnessSummary}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-slate-100 text-xs">
                <div>
                  <p className="font-semibold text-slate-800 mb-2">Negotiation talking points</p>
                  <ul className="space-y-1.5 text-slate-600 list-disc pl-4">
                    {result.negotiationPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-slate-800 mb-2">Hidden costs to verify</p>
                  <ul className="space-y-1.5 text-slate-600 list-disc pl-4">
                    {result.hiddenCostReminders.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
                <p className="text-slate-700">
                  <span className="font-semibold">Adjustment tip: </span>
                  {result.budgetAdjustmentTip}
                </p>
                <div>
                  <p className="font-semibold text-slate-600 mb-1">Key assumptions</p>
                  <ul className="space-y-0.5 text-slate-500 list-disc pl-4">
                    {result.assumptions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

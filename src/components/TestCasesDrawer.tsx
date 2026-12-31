import { ArrowRight, X } from 'lucide-react';
import { TEST_CASES } from '../data/testCases';
import { TestCaseScenario } from '../types';

interface TestCasesDrawerProps {
  open: boolean;
  onClose: () => void;
  onRunScenario: (scenario: TestCaseScenario) => void;
}

export function TestCasesDrawer({ open, onClose, onRunScenario }: TestCasesDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="test-cases-title">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-md bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <h2 id="test-cases-title" className="font-display text-lg font-semibold text-slate-900">
              Edge-Case Test Scenarios
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Load realistic edge cases directly into any tool to evaluate budget conflict detection, bill splits, clause auditing, and fair-housing listing rewrites.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close test cases drawer"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
          {TEST_CASES.map((tc, index) => (
            <div key={tc.id} className="px-6 py-5 flex flex-col gap-2.5 hover:bg-slate-50/70 transition-colors">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-mono tabular-nums text-slate-400">0{index + 1}</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-teal-700">{tc.category}</span>
              </div>
              <h3 className="text-sm font-semibold text-slate-900">{tc.label}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{tc.summary}</p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500">{tc.payloadSummary}</p>
              <div className="pt-1.5">
                <button
                  type="button"
                  onClick={() => onRunScenario(tc)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Load in {tc.category}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50">
          <p className="text-xs text-slate-500">
            Loading a scenario switches to its workspace tab and populates every input field automatically so you can inspect or run the AI analysis right away.
          </p>
        </div>
      </aside>
    </div>
  );
}

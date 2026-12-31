import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { LIFESTYLE_TAG_OPTIONS } from '../data/rooms';
import { BathType, BillsPolicy, FurnishedStatus, NoiseLevel, RoomListing } from '../types';

interface RoomModalProps {
  open: boolean;
  initialRoom?: RoomListing | null;
  onClose: () => void;
  onSave: (room: RoomListing) => void;
}

const EMPTY_FORM: RoomListing = {
  id: '',
  title: '',
  neighborhood: 'University District',
  addressHint: '',
  monthlyRent: 850,
  deposit: 850,
  billsPolicy: 'excluded',
  estimatedMonthlyBills: 120,
  billsNote: 'Electricity, gas, water, and internet split evenly',
  commuteMinutes: 15,
  commuteMode: 'transit',
  furnished: 'furnished',
  noiseLevel: 'quiet',
  bathType: 'shared-1',
  squareFeet: 155,
  minLeaseMonths: 12,
  availableFrom: '2027-02-01',
  roommatesCount: 1,
  lifestyleTags: ['Quiet study', 'Furnished'],
  rules: ['No smoking indoors', '30-day written notice'],
  description: '',
  isCustom: true,
};

export function RoomModal({ open, initialRoom, onClose, onSave }: RoomModalProps) {
  const [form, setForm] = useState<RoomListing>(EMPTY_FORM);
  const [rulesText, setRulesText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialRoom) {
      setForm(initialRoom);
      setRulesText(initialRoom.rules.join('\n'));
    } else {
      setForm({ ...EMPTY_FORM, id: `custom-${Date.now()}` });
      setRulesText(EMPTY_FORM.rules.join('\n'));
    }
    setError(null);
  }, [open, initialRoom]);

  if (!open) return null;

  const toggleTag = (tag: string) => {
    setForm((prev) => {
      const exists = prev.lifestyleTags.includes(tag);
      return {
        ...prev,
        lifestyleTags: exists ? prev.lifestyleTags.filter((t) => t !== tag) : [...prev.lifestyleTags, tag],
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Enter a clear room title.');
      return;
    }
    if (form.monthlyRent <= 0) {
      setError('Monthly rent must be greater than $0.');
      return;
    }
    if (form.deposit < 0) {
      setError('Security deposit cannot be negative.');
      return;
    }
    const rules = rulesText
      .split('\n')
      .map((r) => r.trim())
      .filter(Boolean);

    onSave({
      ...form,
      title: form.title.trim(),
      neighborhood: form.neighborhood.trim() || 'Unspecified area',
      addressHint: form.addressHint.trim(),
      billsNote: form.billsNote.trim() || (form.billsPolicy === 'included' ? 'Utilities included in rent' : 'Estimated separately'),
      estimatedMonthlyBills: form.billsPolicy === 'included' ? 0 : Math.max(0, Number(form.estimatedMonthlyBills) || 0),
      rules,
      description: form.description.trim() || `${form.title.trim()} located in ${form.neighborhood.trim()}.`,
      isCustom: initialRoom ? initialRoom.isCustom : true,
    });
    onClose();
  };

  const inputCls =
    'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700';
  const labelCls = 'block text-xs font-medium text-slate-700 mb-1.5';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] bg-white border border-slate-200 rounded-lg shadow-xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="room-modal-title" className="font-display text-lg font-semibold text-slate-900">
              {initialRoom ? 'Edit Room Listing' : 'Add Custom Room'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">Saved locally in your browser and included in AI Room Matching.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5">
          {error && (
            <div className="px-3.5 py-2.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="room-title" className={labelCls}>Room title</label>
              <input
                id="room-title"
                className={inputCls}
                placeholder="e.g. Elm Street Bright Corner Room"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>

            <div>
              <label htmlFor="room-area" className={labelCls}>Neighborhood</label>
              <input
                id="room-area"
                className={inputCls}
                value={form.neighborhood}
                onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
              />
            </div>

            <div>
              <label htmlFor="room-hint" className={labelCls}>Landmark or transit note</label>
              <input
                id="room-hint"
                className={inputCls}
                placeholder="e.g. 4 min walk to Central line"
                value={form.addressHint}
                onChange={(e) => setForm({ ...form, addressHint: e.target.value })}
              />
            </div>

            <div>
              <label htmlFor="room-rent" className={labelCls}>Monthly rent ($)</label>
              <input
                id="room-rent"
                type="number"
                min={0}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.monthlyRent}
                onChange={(e) => setForm({ ...form, monthlyRent: Number(e.target.value) })}
              />
            </div>

            <div>
              <label htmlFor="room-deposit" className={labelCls}>Security deposit ($)</label>
              <input
                id="room-deposit"
                type="number"
                min={0}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.deposit}
                onChange={(e) => setForm({ ...form, deposit: Number(e.target.value) })}
              />
            </div>

            <div>
              <label htmlFor="room-bills-policy" className={labelCls}>Bills policy</label>
              <select
                id="room-bills-policy"
                className={inputCls}
                value={form.billsPolicy}
                onChange={(e) => setForm({ ...form, billsPolicy: e.target.value as BillsPolicy })}
              >
                <option value="included">All bills included</option>
                <option value="partial">Partial bills included</option>
                <option value="excluded">Bills excluded</option>
              </select>
            </div>

            <div>
              <label htmlFor="room-bills-est" className={labelCls}>Estimated monthly bills ($)</label>
              <input
                id="room-bills-est"
                type="number"
                min={0}
                disabled={form.billsPolicy === 'included'}
                className={`${inputCls} font-mono tabular-nums disabled:bg-slate-50 disabled:text-slate-400`}
                value={form.billsPolicy === 'included' ? 0 : form.estimatedMonthlyBills}
                onChange={(e) => setForm({ ...form, estimatedMonthlyBills: Number(e.target.value) })}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="room-bills-note" className={labelCls}>Utility details / surcharges</label>
              <input
                id="room-bills-note"
                className={inputCls}
                placeholder="e.g. Wi-Fi included; gas/electric split 3 ways"
                value={form.billsNote}
                onChange={(e) => setForm({ ...form, billsNote: e.target.value })}
              />
            </div>

            <div>
              <label htmlFor="room-commute" className={labelCls}>Commute (minutes)</label>
              <input
                id="room-commute"
                type="number"
                min={1}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.commuteMinutes}
                onChange={(e) => setForm({ ...form, commuteMinutes: Number(e.target.value) })}
              />
            </div>

            <div>
              <label htmlFor="room-mode" className={labelCls}>Commute mode</label>
              <select
                id="room-mode"
                className={inputCls}
                value={form.commuteMode}
                onChange={(e) => setForm({ ...form, commuteMode: e.target.value as RoomListing['commuteMode'] })}
              >
                <option value="walk">Walk</option>
                <option value="bike">Bike</option>
                <option value="bus">Bus</option>
                <option value="transit">Train / Transit</option>
              </select>
            </div>

            <div>
              <label htmlFor="room-furnished" className={labelCls}>Furnished status</label>
              <select
                id="room-furnished"
                className={inputCls}
                value={form.furnished}
                onChange={(e) => setForm({ ...form, furnished: e.target.value as FurnishedStatus })}
              >
                <option value="furnished">Furnished</option>
                <option value="semi-furnished">Semi-furnished</option>
                <option value="unfurnished">Unfurnished</option>
              </select>
            </div>

            <div>
              <label htmlFor="room-noise" className={labelCls}>Noise level</label>
              <select
                id="room-noise"
                className={inputCls}
                value={form.noiseLevel}
                onChange={(e) => setForm({ ...form, noiseLevel: e.target.value as NoiseLevel })}
              >
                <option value="very-quiet">Very quiet</option>
                <option value="quiet">Quiet</option>
                <option value="moderate">Moderate</option>
                <option value="lively">Lively street</option>
              </select>
            </div>

            <div>
              <label htmlFor="room-bath" className={labelCls}>Bathroom</label>
              <select
                id="room-bath"
                className={inputCls}
                value={form.bathType}
                onChange={(e) => setForm({ ...form, bathType: e.target.value as BathType })}
              >
                <option value="private">Private bath</option>
                <option value="shared-1">Shared (1 roommate)</option>
                <option value="shared-multi">Shared (2+ roommates)</option>
              </select>
            </div>

            <div>
              <label htmlFor="room-sqft" className={labelCls}>Room size (sq ft)</label>
              <input
                id="room-sqft"
                type="number"
                min={50}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.squareFeet}
                onChange={(e) => setForm({ ...form, squareFeet: Number(e.target.value) })}
              />
            </div>

            <div>
              <label htmlFor="room-lease" className={labelCls}>Min lease (months)</label>
              <input
                id="room-lease"
                type="number"
                min={1}
                className={`${inputCls} font-mono tabular-nums`}
                value={form.minLeaseMonths}
                onChange={(e) => setForm({ ...form, minLeaseMonths: Number(e.target.value) })}
              />
            </div>

            <div>
              <label htmlFor="room-date" className={labelCls}>Available from</label>
              <input
                id="room-date"
                type="date"
                className={`${inputCls} font-mono tabular-nums`}
                value={form.availableFrom}
                onChange={(e) => setForm({ ...form, availableFrom: e.target.value })}
              />
            </div>
          </div>

          <div>
            <span className={labelCls}>Lifestyle tags</span>
            <div className="flex flex-wrap gap-1.5">
              {LIFESTYLE_TAG_OPTIONS.map((tag) => {
                const selected = form.lifestyleTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      selected
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-slate-600 border-slate-300 hover:border-slate-400 hover:text-slate-900'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="room-rules" className={labelCls}>House rules (one per line)</label>
            <textarea
              id="room-rules"
              rows={3}
              className={inputCls}
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="room-desc" className={labelCls}>Description</label>
            <textarea
              id="room-desc"
              rows={3}
              className={inputCls}
              placeholder="Summarize daylight, roommates, desk setup, storage, and any trade-offs."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {initialRoom ? 'Save Changes' : 'Add Room'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { CostSplitView } from './components/CostSplitView';
import { DraftsView } from './components/DraftsView';
import { LeaseAuditView } from './components/LeaseAuditView';
import { MatcherView } from './components/MatcherView';
import { RoomModal } from './components/RoomModal';
import { RoomsView } from './components/RoomsView';
import { TestCasesDrawer } from './components/TestCasesDrawer';
import { TopNav } from './components/TopNav';
import { INITIAL_ROOMS } from './data/rooms';
import {
  CostInputs,
  LandlordDraftInputs,
  MatcherInputs,
  RenterDraftInputs,
  RoomListing,
  TestCaseScenario,
  WorkspaceTab,
} from './types';

const STORAGE_KEY = 'roompulse_rooms_v1';

function loadInitialRooms(): { rooms: RoomListing[]; modified: boolean } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { rooms: INITIAL_ROOMS, modified: false };
    const parsed = JSON.parse(raw) as RoomListing[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return { rooms: parsed, modified: true };
    }
  } catch {
    // Ignore malformed local storage
  }
  return { rooms: INITIAL_ROOMS, modified: false };
}

export default function App() {
  const initial = loadInitialRooms();
  const [rooms, setRooms] = useState<RoomListing[]>(initial.rooms);
  const [hasCustomChanges, setHasCustomChanges] = useState<boolean>(initial.modified);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('rooms');
  const [testDrawerOpen, setTestDrawerOpen] = useState(false);

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<RoomListing | null>(null);

  const [matcherPreset, setMatcherPreset] = useState<MatcherInputs | null>(null);
  const [costPreset, setCostPreset] = useState<CostInputs | null>(null);
  const [auditPreset, setAuditPreset] = useState<{ text: string; sourceType: 'lease' | 'listing' } | null>(null);
  const [renterDraftPreset, setRenterDraftPreset] = useState<RenterDraftInputs | null>(null);
  const [landlordDraftPreset, setLandlordDraftPreset] = useState<LandlordDraftInputs | null>(null);

  useEffect(() => {
    if (!hasCustomChanges) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));
    } catch {
      // Ignore quota errors
    }
  }, [rooms, hasCustomChanges]);

  const handleSaveRoom = (saved: RoomListing) => {
    setHasCustomChanges(true);
    setRooms((prev) => {
      const idx = prev.findIndex((r) => r.id === saved.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [saved, ...prev];
    });
  };

  const handleDeleteRoom = (roomId: string) => {
    setHasCustomChanges(true);
    setRooms((prev) => prev.filter((r) => r.id !== roomId));
  };

  const handleResetRooms = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    setRooms(INITIAL_ROOMS);
    setHasCustomChanges(false);
  };

  const handleInspectCost = (room: RoomListing) => {
    const isIncluded = room.billsPolicy === 'included';
    const est = room.estimatedMonthlyBills;
    setCostPreset({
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
    setActiveTab('calculator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDraftInquiry = (room: RoomListing) => {
    setRenterDraftPreset({
      mode: 'renter',
      roomId: room.id,
      roomTitle: room.title,
      neighborhood: room.neighborhood,
      monthlyRent: room.monthlyRent,
      deposit: room.deposit,
      billsNote: room.billsNote,
      focusGoal: room.deposit > room.monthlyRent * 1.2 ? 'clarify' : 'viewing',
      tone: 'warm',
      moveInDate: room.availableFrom,
      leaseLength: `${room.minLeaseMonths} months`,
      userBackground: 'Working professional / student looking for a clean, quiet home with transparent monthly terms.',
      customNotes:
        room.billsPolicy === 'included'
          ? 'Could you confirm whether there are any seasonal caps or surcharges on included utilities?'
          : 'Could you share typical summer and winter utility totals and the deposit return timeline?',
    });
    setActiveTab('drafts');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRunScenario = (scenario: TestCaseScenario) => {
    if (scenario.matcherPreset) setMatcherPreset(scenario.matcherPreset);
    if (scenario.costPreset) setCostPreset(scenario.costPreset);
    if (scenario.auditPreset) setAuditPreset(scenario.auditPreset);
    if (scenario.landlordDraftPreset) setLandlordDraftPreset(scenario.landlordDraftPreset);
    if (scenario.renterDraftPreset) setRenterDraftPreset(scenario.renterDraftPreset);
    setActiveTab(scenario.targetTab);
    setTestDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearMatcherPreset = useCallback(() => setMatcherPreset(null), []);
  const clearCostPreset = useCallback(() => setCostPreset(null), []);
  const clearAuditPreset = useCallback(() => setAuditPreset(null), []);
  const clearDraftPresets = useCallback(() => {
    setRenterDraftPreset(null);
    setLandlordDraftPreset(null);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F8] text-slate-900">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenTestCases={() => setTestDrawerOpen(true)}
      />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'rooms' && (
          <RoomsView
            rooms={rooms}
            hasCustomChanges={hasCustomChanges}
            onAddRoom={() => {
              setEditingRoom(null);
              setRoomModalOpen(true);
            }}
            onEditRoom={(room) => {
              setEditingRoom(room);
              setRoomModalOpen(true);
            }}
            onDeleteRoom={handleDeleteRoom}
            onResetRooms={handleResetRooms}
            onInspectCost={handleInspectCost}
            onDraftInquiry={handleDraftInquiry}
            onOpenMatcher={() => setActiveTab('matcher')}
          />
        )}

        {activeTab === 'matcher' && (
          <MatcherView
            rooms={rooms}
            preset={matcherPreset}
            onPresetConsumed={clearMatcherPreset}
            onInspectCost={handleInspectCost}
            onDraftInquiry={handleDraftInquiry}
          />
        )}

        {activeTab === 'calculator' && (
          <CostSplitView
            rooms={rooms}
            preset={costPreset}
            onPresetConsumed={clearCostPreset}
          />
        )}

        {activeTab === 'auditor' && (
          <LeaseAuditView
            preset={auditPreset}
            onPresetConsumed={clearAuditPreset}
          />
        )}

        {activeTab === 'drafts' && (
          <DraftsView
            rooms={rooms}
            renterPreset={renterDraftPreset}
            landlordPreset={landlordDraftPreset}
            onPresetConsumed={clearDraftPresets}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
          <p className="font-medium text-slate-700">RoomPulse AI</p>
          <p>
            Estimates and lease screening are informational only—always verify local tenant regulations and written utility statements.
          </p>
        </div>
      </footer>

      <RoomModal
        open={roomModalOpen}
        initialRoom={editingRoom}
        onClose={() => setRoomModalOpen(false)}
        onSave={handleSaveRoom}
      />

      <TestCasesDrawer
        open={testDrawerOpen}
        onClose={() => setTestDrawerOpen(false)}
        onRunScenario={handleRunScenario}
      />
    </div>
  );
}

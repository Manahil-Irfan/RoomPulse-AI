export type BillsPolicy = 'included' | 'partial' | 'excluded';
export type FurnishedStatus = 'furnished' | 'semi-furnished' | 'unfurnished';
export type NoiseLevel = 'very-quiet' | 'quiet' | 'moderate' | 'lively';
export type BathType = 'private' | 'shared-1' | 'shared-multi';
export type RiskSeverity = 'Low' | 'Medium' | 'High';
export type WorkspaceTab = 'rooms' | 'matcher' | 'calculator' | 'auditor' | 'drafts';

export interface RoomListing {
  id: string;
  title: string;
  neighborhood: string;
  addressHint: string;
  monthlyRent: number;
  deposit: number;
  billsPolicy: BillsPolicy;
  estimatedMonthlyBills: number;
  billsNote: string;
  commuteMinutes: number;
  commuteMode: 'walk' | 'bike' | 'bus' | 'transit';
  furnished: FurnishedStatus;
  noiseLevel: NoiseLevel;
  bathType: BathType;
  squareFeet: number;
  minLeaseMonths: number;
  availableFrom: string;
  roommatesCount: number;
  lifestyleTags: string[];
  rules: string[];
  description: string;
  imageUrl?: string;
  floorplanMode?: boolean;
  isCustom?: boolean;
}

export interface MatcherInputs {
  monthlyBudget: number;
  availableMoveInCash: number;
  preferredArea: string;
  maxCommuteMinutes: number;
  moveInDate: string;
  lifestyleTags: string[];
  priorityNotes: string;
}

export interface RankedRoomMatch {
  roomId: string;
  roomTitle: string;
  fitScore: number;
  estimatedTrueMonthly: number;
  upfrontCashNeeded: number;
  verdict: 'Strong Fit' | 'Good Fit' | 'Stretch' | 'Budget Conflict';
  pros: string[];
  tradeoffs: string[];
  hiddenCostWarnings: string[];
  fitExplanation: string;
}

export interface MatcherResponse {
  conflictWarning: string | null;
  summary: string;
  assumptions: string[];
  recommendedAdjustments: string[];
  rankedMatches: RankedRoomMatch[];
}

export interface CostInputs {
  roomTitle?: string;
  neighborhood: string;
  baseRent: number;
  securityDeposit: number;
  electricity: number;
  gas: number;
  internet: number;
  waterTrash: number;
  otherFees: number;
  roommates: number;
  leaseMonths: number;
  billsIncluded: boolean;
  monthlyBudget?: number;
}

export interface CostMathBreakdown {
  totalHouseholdRent: number;
  totalMonthlyUtilities: number;
  trueHouseholdMonthly: number;
  perPersonRent: number;
  perPersonUtilities: number;
  perPersonMonthly: number;
  upfrontMoveInTotal: number;
  upfrontPerPerson: number;
  totalLeaseCommitmentHousehold: number;
  totalLeaseCommitmentPerPerson: number;
  depositToRentRatio: number;
}

export interface CostEstimatorResponse {
  math: CostMathBreakdown;
  conflictFlag: string | null;
  marketFairnessRating: 'Below Market' | 'Fair Value' | 'Slightly Above Market' | 'Overpriced / Verify';
  fairnessSummary: string;
  estimatedMonthlyRange: {
    low: number;
    high: number;
  };
  assumptions: string[];
  hiddenCostReminders: string[];
  negotiationPoints: string[];
  budgetAdjustmentTip: string;
}

export interface AuditedClause {
  excerpt: string;
  topic: string;
  severity: RiskSeverity;
  plainEnglish: string;
  recommendation: string;
}

export interface MissingClauseItem {
  clause: string;
  whyItMatters: string;
  questionToAsk: string;
}

export interface LeaseAuditResponse {
  overallRisk: RiskSeverity;
  executiveSummary: string;
  clauses: AuditedClause[];
  missingClauses: MissingClauseItem[];
  followUpQuestions: string[];
  disclaimer: string;
}

export interface RenterDraftInputs {
  mode: 'renter';
  roomId?: string;
  roomTitle: string;
  neighborhood: string;
  monthlyRent: number;
  deposit: number;
  billsNote: string;
  focusGoal: 'viewing' | 'negotiate' | 'clarify';
  tone: 'warm' | 'direct' | 'professional';
  moveInDate: string;
  leaseLength: string;
  userBackground: string;
  customNotes: string;
}

export interface LandlordDraftInputs {
  mode: 'landlord';
  roughNotes: string;
  neighborhood: string;
  monthlyRent: number;
  deposit: number;
  billsSummary: string;
  furnished: FurnishedStatus;
  leaseLength: string;
  houseRules: string;
}

export interface RenterDraftResponse {
  mode: 'renter';
  subject: string;
  message: string;
  keyPointsIncluded: string[];
  checklistBeforeSending: string[];
  negotiationTip: string;
}

export interface LandlordDraftResponse {
  mode: 'landlord';
  title: string;
  headline: string;
  description: string;
  structuredHighlights: string[];
  includedAndExcluded: string[];
  houseRulesSection: string[];
  complianceNotes: string[];
  pricingCheck: string;
}

export interface TestCaseScenario {
  id: string;
  label: string;
  category: string;
  summary: string;
  targetTab: WorkspaceTab;
  payloadSummary: string;
  matcherPreset?: MatcherInputs;
  costPreset?: CostInputs;
  auditPreset?: { text: string; sourceType: 'lease' | 'listing' };
  landlordDraftPreset?: LandlordDraftInputs;
  renterDraftPreset?: RenterDraftInputs;
}

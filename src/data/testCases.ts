import { TestCaseScenario } from '../types';

export const TEST_CASES: TestCaseScenario[] = [
  {
    id: 'tc-budget-gap',
    label: 'Tight Budget + High Bills Gap',
    category: 'Smart Matcher',
    summary: 'Student with $700/mo ceiling and $1,200 move-in cash competing against deposits and excluded utilities.',
    targetTab: 'matcher',
    payloadSummary: '$700/mo max · $1,200 upfront cash · ≤20 min commute · Quiet study',
    matcherPreset: {
      monthlyBudget: 700,
      availableMoveInCash: 1200,
      preferredArea: 'University District',
      maxCommuteMinutes: 20,
      moveInDate: '2027-01-15',
      lifestyleTags: ['Quiet study', 'Furnished'],
      priorityNotes: 'All-in monthly cost cannot exceed $700 including utilities, and I only have $1,200 total cash for first month plus deposit.',
    },
  },
  {
    id: 'tc-shared-split',
    label: 'Winter Utility Spike & 2× Deposit',
    category: 'Cost Split',
    summary: '4-person warehouse loft with low-looking base rent ($2,200 total) but steep heating, internet, trash fees, and 2× deposit.',
    targetTab: 'calculator',
    payloadSummary: '$2,200 base · $4,400 deposit · $690 utilities/fees · 4 roommates',
    costPreset: {
      roomTitle: 'Cedar Park Shared Loft (Full Unit)',
      neighborhood: 'Eastside',
      baseRent: 2200,
      securityDeposit: 4400,
      electricity: 240,
      gas: 210,
      internet: 90,
      waterTrash: 95,
      otherFees: 55,
      roommates: 4,
      leaseMonths: 12,
      billsIncluded: false,
      monthlyBudget: 680,
    },
  },
  {
    id: 'tc-risky-lease',
    label: 'Vague & High-Risk Lease Clauses',
    category: 'Lease Audit',
    summary: 'Real-world risky clauses with deposit forfeiture, unannounced entry, seasonal surcharges, and missing notice rules.',
    targetTab: 'auditor',
    payloadSummary: '6 clauses · Deposit penalty · Immediate entry · Uncapped utility pass-through',
    auditPreset: {
      sourceType: 'lease',
      text: `1. Rent & Utilities: Tenant pays $795/month on the 1st. "Utilities included" covers normal usage; Landlord may bill extra AC/heating charges at Landlord's sole discretion whenever usage feels excessive. Late fee is $75 on the 2nd day plus $25/day thereafter.
2. Security Deposit: Deposit of $1,590 is held until 90 days after move-out. Any painting, normal carpet wear, or leaving before 12 months results in automatic full forfeiture of the deposit.
3. Entry & Inspection: Landlord or contractor may enter the bedroom at any time to check plumbing or show the room to future applicants without prior notice.
4. Early Departure: Tenant may not break the lease, transfer the lease, or sublet under any circumstances. If Tenant leaves early, Tenant owes all remaining months plus a $500 re-listing fee.
5. Guests & Rules: No overnight guests allowed. Landlord may update house rules verbally at any time, and failure to follow updated rules constitutes immediate breach.`,
    },
  },
  {
    id: 'tc-landlord-draft',
    label: 'Rough Landlord Notes (Compliance Cleanup)',
    category: 'Drafts',
    summary: 'Messy owner bullets containing biased phrasing and vague billing that need rewriting into a clear, fair-housing-safe listing.',
    targetTab: 'drafts',
    payloadSummary: 'Raw bullets · Unclear bills · Biased preference line · Cash deposit note',
    landlordDraftPreset: {
      mode: 'landlord',
      neighborhood: 'University District',
      monthlyRent: 925,
      deposit: 1100,
      billsSummary: 'Wifi included, electric and gas split maybe 100-150 depending on winter',
      furnished: 'furnished',
      leaseLength: '6 or 12 months',
      houseRules: 'clean up kitchen, quiet after 10pm, no smoking, no crazy parties',
      roughNotes: `- big sunny room near bus line, 10 mins to campus
- queen bed, old desk that wobbles a bit but works, nice closet
- prefer young female grad students only, no couples, quiet Asian/quiet vibe ok
- cash deposit preferred upon signing
- shared bathroom with 1 other person who works nights
- laundry in basement coins maybe $3 per load
- street parking only, hard on weekends`,
    },
  },
];

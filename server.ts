import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { mapGeminiError, runStructuredGemini } from './server/gemini';
import type {
  CostInputs,
  CostMathBreakdown,
  LandlordDraftInputs,
  MatcherInputs,
  RenterDraftInputs,
  RoomListing,
} from './src/types';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

function toFiniteNumber(value: unknown, fallback = 0, min = 0, max = 1_000_000): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function toSafeString(value: unknown, maxLen = 4000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY') });
});

// 1. Smart Room Matcher & Fit Analyzer
app.post('/api/match-rooms', async (req: Request, res: Response) => {
  try {
    const { preferences, rooms } = req.body as {
      preferences?: Partial<MatcherInputs>;
      rooms?: RoomListing[];
    };

    if (!preferences || !Array.isArray(rooms) || rooms.length === 0) {
      res.status(400).json({ error: 'Please provide renter preferences and at least one room listing to evaluate.' });
      return;
    }

    const sanitizedPrefs: MatcherInputs = {
      monthlyBudget: toFiniteNumber(preferences.monthlyBudget, 950, 100, 50000),
      availableMoveInCash: toFiniteNumber(preferences.availableMoveInCash, 2000, 0, 200000),
      preferredArea: toSafeString(preferences.preferredArea, 120) || 'Any neighborhood',
      maxCommuteMinutes: toFiniteNumber(preferences.maxCommuteMinutes, 30, 1, 180),
      moveInDate: toSafeString(preferences.moveInDate, 40) || 'Flexible',
      lifestyleTags: Array.isArray(preferences.lifestyleTags)
        ? preferences.lifestyleTags.map((t) => toSafeString(t, 40)).filter(Boolean).slice(0, 12)
        : [],
      priorityNotes: toSafeString(preferences.priorityNotes, 600),
    };

    const sanitizedRooms = rooms.slice(0, 20).map((r) => ({
      id: toSafeString(r.id, 80),
      title: toSafeString(r.title, 120),
      neighborhood: toSafeString(r.neighborhood, 80),
      monthlyRent: toFiniteNumber(r.monthlyRent, 0, 0, 50000),
      deposit: toFiniteNumber(r.deposit, 0, 0, 100000),
      billsPolicy: toSafeString(r.billsPolicy, 20),
      estimatedMonthlyBills: toFiniteNumber(r.estimatedMonthlyBills, 0, 0, 10000),
      billsNote: toSafeString(r.billsNote, 240),
      commuteMinutes: toFiniteNumber(r.commuteMinutes, 0, 0, 240),
      commuteMode: toSafeString(r.commuteMode, 20),
      furnished: toSafeString(r.furnished, 25),
      noiseLevel: toSafeString(r.noiseLevel, 25),
      bathType: toSafeString(r.bathType, 25),
      squareFeet: toFiniteNumber(r.squareFeet, 0, 0, 5000),
      minLeaseMonths: toFiniteNumber(r.minLeaseMonths, 1, 1, 60),
      availableFrom: toSafeString(r.availableFrom, 30),
      roommatesCount: toFiniteNumber(r.roommatesCount, 0, 0, 20),
      lifestyleTags: Array.isArray(r.lifestyleTags) ? r.lifestyleTags.map((t) => toSafeString(t, 40)) : [],
      rules: Array.isArray(r.rules) ? r.rules.map((t) => toSafeString(t, 120)) : [],
    }));

    const lowestTrueMonthly = Math.min(...sanitizedRooms.map((r) => r.monthlyRent + r.estimatedMonthlyBills));
    const lowestUpfront = Math.min(...sanitizedRooms.map((r) => r.monthlyRent + r.deposit));
    const hasHardConflict =
      sanitizedPrefs.monthlyBudget < lowestTrueMonthly ||
      (sanitizedPrefs.availableMoveInCash > 0 && sanitizedPrefs.availableMoveInCash < lowestUpfront);

    const prompt = `Analyze and rank these ${sanitizedRooms.length} room listings against the renter's profile.
Compute estimatedTrueMonthly = monthlyRent + estimatedMonthlyBills, and upfrontCashNeeded = monthlyRent + deposit.
${hasHardConflict ? `IMPORTANT: There is a hard financial conflict! Lowest true monthly across all rooms is $${lowestTrueMonthly} vs budget $${sanitizedPrefs.monthlyBudget}; lowest upfront move-in cash (first month + deposit) is $${lowestUpfront} vs available cash $${sanitizedPrefs.availableMoveInCash}. Flag the exact dollar gap FIRST in conflictWarning and propose practical adjustments.` : 'If any strong-looking room exceeds monthly budget or upfront cash, warn clearly in hiddenCostWarnings and conflictWarning.'}

Renter preferences:
${JSON.stringify(sanitizedPrefs, null, 2)}

Available rooms:
${JSON.stringify(sanitizedRooms, null, 2)}

Return all rooms ranked best-to-worst fit. Keep pros, tradeoffs, and hiddenCostWarnings short and scannable (max 3 concise bullets each).`;

    const schema = {
      type: 'object',
      properties: {
        conflictWarning: {
          type: 'string',
          description: 'Null-equivalent empty string if no conflict; otherwise state exact budget/deposit/bills gap first.',
        },
        summary: { type: 'string', description: 'Short 2-sentence overview of the best option and biggest trade-off.' },
        assumptions: {
          type: 'array',
          items: { type: 'string' },
          description: 'Explicit assumptions used for utility estimates, commute, and upfront cash.',
        },
        recommendedAdjustments: {
          type: 'array',
          items: { type: 'string' },
          description: 'Concrete adjustments if budget or requirements are tight.',
        },
        rankedMatches: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              roomId: { type: 'string' },
              roomTitle: { type: 'string' },
              fitScore: { type: 'integer', description: '0 to 100 realistic match score.' },
              estimatedTrueMonthly: { type: 'number' },
              upfrontCashNeeded: { type: 'number' },
              verdict: {
                type: 'string',
                enum: ['Strong Fit', 'Good Fit', 'Stretch', 'Budget Conflict'],
              },
              pros: { type: 'array', items: { type: 'string' } },
              tradeoffs: { type: 'array', items: { type: 'string' } },
              hiddenCostWarnings: { type: 'array', items: { type: 'string' } },
              fitExplanation: { type: 'string' },
            },
            required: [
              'roomId',
              'roomTitle',
              'fitScore',
              'estimatedTrueMonthly',
              'upfrontCashNeeded',
              'verdict',
              'pros',
              'tradeoffs',
              'hiddenCostWarnings',
              'fitExplanation',
            ],
          },
        },
      },
      required: ['conflictWarning', 'summary', 'assumptions', 'recommendedAdjustments', 'rankedMatches'],
    };

    const result = await runStructuredGemini<{
      conflictWarning: string;
      summary: string;
      assumptions: string[];
      recommendedAdjustments: string[];
      rankedMatches: Array<Record<string, unknown>>;
    }>({ prompt, schema, thinkingLevel: 'low' });

    res.json({
      ...result,
      conflictWarning: result.conflictWarning?.trim() ? result.conflictWarning.trim() : null,
    });
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 2. Fair Rent & Split-Bill Estimator
app.post('/api/estimate-rent', async (req: Request, res: Response) => {
  try {
    const input = req.body as Partial<CostInputs>;
    const baseRent = toFiniteNumber(input.baseRent, 0, 0, 100000);
    const securityDeposit = toFiniteNumber(input.securityDeposit, 0, 0, 200000);
    const electricity = toFiniteNumber(input.electricity, 0, 0, 10000);
    const gas = toFiniteNumber(input.gas, 0, 0, 10000);
    const internet = toFiniteNumber(input.internet, 0, 0, 2000);
    const waterTrash = toFiniteNumber(input.waterTrash, 0, 0, 5000);
    const otherFees = toFiniteNumber(input.otherFees, 0, 0, 5000);
    const roommates = Math.max(1, Math.round(toFiniteNumber(input.roommates, 1, 1, 20)));
    const leaseMonths = Math.max(1, Math.round(toFiniteNumber(input.leaseMonths, 12, 1, 60)));
    const billsIncluded = Boolean(input.billsIncluded);
    const monthlyBudget = input.monthlyBudget ? toFiniteNumber(input.monthlyBudget, 0, 0, 100000) : undefined;
    const neighborhood = toSafeString(input.neighborhood, 120) || 'General urban area';
    const roomTitle = toSafeString(input.roomTitle, 140) || 'Target rental';

    if (baseRent <= 0) {
      res.status(400).json({ error: 'Base monthly rent must be greater than $0.' });
      return;
    }

    const totalMonthlyUtilities = billsIncluded
      ? otherFees
      : electricity + gas + internet + waterTrash + otherFees;
    const trueHouseholdMonthly = baseRent + totalMonthlyUtilities;
    const perPersonRent = baseRent / roommates;
    const perPersonUtilities = totalMonthlyUtilities / roommates;
    const perPersonMonthly = trueHouseholdMonthly / roommates;
    const upfrontMoveInTotal = baseRent + securityDeposit;
    const upfrontPerPerson = upfrontMoveInTotal / roommates;
    const totalLeaseCommitmentHousehold = trueHouseholdMonthly * leaseMonths + securityDeposit;
    const totalLeaseCommitmentPerPerson = totalLeaseCommitmentHousehold / roommates;
    const depositToRentRatio = Number((securityDeposit / baseRent).toFixed(2));

    const math: CostMathBreakdown = {
      totalHouseholdRent: Math.round(baseRent * 100) / 100,
      totalMonthlyUtilities: Math.round(totalMonthlyUtilities * 100) / 100,
      trueHouseholdMonthly: Math.round(trueHouseholdMonthly * 100) / 100,
      perPersonRent: Math.round(perPersonRent * 100) / 100,
      perPersonUtilities: Math.round(perPersonUtilities * 100) / 100,
      perPersonMonthly: Math.round(perPersonMonthly * 100) / 100,
      upfrontMoveInTotal: Math.round(upfrontMoveInTotal * 100) / 100,
      upfrontPerPerson: Math.round(upfrontPerPerson * 100) / 100,
      totalLeaseCommitmentHousehold: Math.round(totalLeaseCommitmentHousehold * 100) / 100,
      totalLeaseCommitmentPerPerson: Math.round(totalLeaseCommitmentPerPerson * 100) / 100,
      depositToRentRatio,
    };

    const budgetGap =
      monthlyBudget && monthlyBudget > 0 && perPersonMonthly > monthlyBudget
        ? Math.round((perPersonMonthly - monthlyBudget) * 100) / 100
        : 0;

    const prompt = `Provide a practical fair-rent sanity check and negotiation playbook for this exact room cost calculation.
Do NOT alter the calculated math—reference these verified totals accurately:
- Listing / scenario: ${roomTitle} (${neighborhood})
- Roommates splitting costs: ${roommates}
- Lease length: ${leaseMonths} months
- Bills included in base rent?: ${billsIncluded ? 'Yes (other fees still counted)' : 'No'}
- Total household base rent: $${math.totalHouseholdRent}/mo
- Total monthly utilities & extra fees: $${math.totalMonthlyUtilities}/mo (elec $${electricity}, gas $${gas}, net $${internet}, water/trash $${waterTrash}, other $${otherFees})
- True household monthly total: $${math.trueHouseholdMonthly}/mo
- Per-person true monthly cost: $${math.perPersonMonthly}/mo (rent $${math.perPersonRent} + utilities/fees $${math.perPersonUtilities})
- Security deposit: $${securityDeposit} (${depositToRentRatio}x monthly rent)
- Total upfront cash required at move-in: $${math.upfrontMoveInTotal} ($${math.upfrontPerPerson}/person)
- Full lease commitment incl. deposit: $${math.totalLeaseCommitmentPerPerson}/person
${budgetGap > 0 ? `- BUDGET CONFLICT: User target budget is $${monthlyBudget}/person/mo, which is $${budgetGap}/mo BELOW true per-person monthly cost.` : monthlyBudget ? `- User target budget is $${monthlyBudget}/person/mo.` : ''}

State market assumptions transparently (note that actual rates vary by city/season), check deposit ratio risk (anything over 1.0x–1.5x rent warrants scrutiny), mention hidden costs to verify, and give concrete polite negotiation talking points.`;

    const schema = {
      type: 'object',
      properties: {
        conflictFlag: {
          type: 'string',
          description: 'Empty string if no budget or deposit conflict; otherwise state exact gap first.',
        },
        marketFairnessRating: {
          type: 'string',
          enum: ['Below Market', 'Fair Value', 'Slightly Above Market', 'Overpriced / Verify'],
        },
        fairnessSummary: { type: 'string' },
        estimatedMonthlyRange: {
          type: 'object',
          properties: {
            low: { type: 'number', description: 'Conservative per-person typical urban room range low.' },
            high: { type: 'number', description: 'Typical urban room range high.' },
          },
          required: ['low', 'high'],
        },
        assumptions: { type: 'array', items: { type: 'string' } },
        hiddenCostReminders: { type: 'array', items: { type: 'string' } },
        negotiationPoints: { type: 'array', items: { type: 'string' } },
        budgetAdjustmentTip: { type: 'string' },
      },
      required: [
        'conflictFlag',
        'marketFairnessRating',
        'fairnessSummary',
        'estimatedMonthlyRange',
        'assumptions',
        'hiddenCostReminders',
        'negotiationPoints',
        'budgetAdjustmentTip',
      ],
    };

    const aiAnalysis = await runStructuredGemini<{
      conflictFlag: string;
      marketFairnessRating: string;
      fairnessSummary: string;
      estimatedMonthlyRange: { low: number; high: number };
      assumptions: string[];
      hiddenCostReminders: string[];
      negotiationPoints: string[];
      budgetAdjustmentTip: string;
    }>({ prompt, schema, thinkingLevel: 'low' });

    res.json({
      math,
      ...aiAnalysis,
      conflictFlag: aiAnalysis.conflictFlag?.trim() ? aiAnalysis.conflictFlag.trim() : null,
    });
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 3. Lease & Listing Red-Flag Auditor
app.post('/api/audit-lease', async (req: Request, res: Response) => {
  try {
    const text = toSafeString(req.body?.text, 12000);
    const sourceType = req.body?.sourceType === 'listing' ? 'listing' : 'lease';

    if (text.length < 25) {
      res.status(400).json({ error: 'Please paste at least a short clause or room description (25+ characters) to audit.' });
      return;
    }

    const prompt = `Audit the following ${sourceType === 'lease' ? 'rental agreement / lease text' : 'landlord room listing description'} for financial traps, legal ambiguities, unfair terms, and missing protections.
Remember: You are a practical rental-housing analyst, NOT a lawyer. Highlight ambiguities clearly without giving formal legal advice.

Check specifically for:
- Deposit amount, return timeline, normal wear-and-tear, and forfeiture risks
- Utility caps, vague "excessive usage" surcharges, hidden building/trash fees
- Notice period to vacate and entry notice requirements for landlord
- Lock-in periods, early termination fees, subletting/lease transfer rules
- Maintenance/repair responsibility, guest restrictions, unilateral rule changes
- Missing clauses that a renter should clarify in writing before paying anything

Text to audit:
"""
${text}
"""`;

    const schema = {
      type: 'object',
      properties: {
        overallRisk: { type: 'string', enum: ['Low', 'Medium', 'High'] },
        executiveSummary: { type: 'string' },
        clauses: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              excerpt: { type: 'string', description: 'Short direct quote or paraphrase from the pasted text.' },
              topic: { type: 'string', description: 'E.g. Security Deposit, Entry Rights, Utilities, Early Exit.' },
              severity: { type: 'string', enum: ['Low', 'Medium', 'High'] },
              plainEnglish: { type: 'string', description: 'Clear plain-English obligation or hidden risk.' },
              recommendation: { type: 'string', description: 'Practical edit or clarification to request.' },
            },
            required: ['excerpt', 'topic', 'severity', 'plainEnglish', 'recommendation'],
          },
        },
        missingClauses: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              clause: { type: 'string' },
              whyItMatters: { type: 'string' },
              questionToAsk: { type: 'string' },
            },
            required: ['clause', 'whyItMatters', 'questionToAsk'],
          },
        },
        followUpQuestions: {
          type: 'array',
          items: { type: 'string' },
          description: 'Polite, concise ready-to-send questions to ask the landlord.',
        },
        disclaimer: {
          type: 'string',
          description: 'Brief plain-language note that this is practical screening, not formal legal advice.',
        },
      },
      required: ['overallRisk', 'executiveSummary', 'clauses', 'missingClauses', 'followUpQuestions', 'disclaimer'],
    };

    const result = await runStructuredGemini({ prompt, schema, thinkingLevel: 'low' });
    res.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 4. Inquiry & Listing Generator
app.post('/api/generate-draft', async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as Partial<RenterDraftInputs> | Partial<LandlordDraftInputs>;
    const mode = body.mode;

    if (mode === 'renter') {
      const renterBody = body as Partial<RenterDraftInputs>;
      const roomTitle = toSafeString(renterBody.roomTitle, 140);
      if (!roomTitle) {
        res.status(400).json({ error: 'Please choose or enter a room title before drafting an inquiry.' });
        return;
      }

      const payload = {
        roomTitle,
        neighborhood: toSafeString(renterBody.neighborhood, 100),
        monthlyRent: toFiniteNumber(renterBody.monthlyRent, 0, 0, 50000),
        deposit: toFiniteNumber(renterBody.deposit, 0, 0, 100000),
        billsNote: toSafeString(renterBody.billsNote, 300),
        focusGoal: renterBody.focusGoal === 'negotiate' || renterBody.focusGoal === 'clarify' ? renterBody.focusGoal : 'viewing',
        tone: renterBody.tone === 'direct' || renterBody.tone === 'professional' ? renterBody.tone : 'warm',
        moveInDate: toSafeString(renterBody.moveInDate, 60) || 'Flexible',
        leaseLength: toSafeString(renterBody.leaseLength, 60) || '12 months',
        userBackground: toSafeString(renterBody.userBackground, 400),
        customNotes: toSafeString(renterBody.customNotes, 600),
      };

      const prompt = `Write a concise, credible, human-sounding renter message for this room listing. Avoid robotic templates or pushy language.
Goal: ${payload.focusGoal} (viewing = request a tour; negotiate = politely explore flexibility on rent/deposit/bills; clarify = ask key missing terms before viewing).
Tone: ${payload.tone}.
Room details & renter context:
${JSON.stringify(payload, null, 2)}

Keep the message crisp (~100–160 words), easy to send on email/WhatsApp/listing portals, with clear placeholders only if absolutely needed.`;

      const schema = {
        type: 'object',
        properties: {
          subject: { type: 'string' },
          message: { type: 'string' },
          keyPointsIncluded: { type: 'array', items: { type: 'string' } },
          checklistBeforeSending: { type: 'array', items: { type: 'string' } },
          negotiationTip: { type: 'string' },
        },
        required: ['subject', 'message', 'keyPointsIncluded', 'checklistBeforeSending', 'negotiationTip'],
      };

      const draft = await runStructuredGemini<Record<string, unknown>>({ prompt, schema, thinkingLevel: 'low' });
      res.json({ mode: 'renter', ...draft });
      return;
    }

    if (mode === 'landlord') {
      const landlordBody = body as Partial<LandlordDraftInputs>;
      const roughNotes = toSafeString(landlordBody.roughNotes, 3000);
      if (roughNotes.length < 15) {
        res.status(400).json({ error: 'Please paste a few rough bullet notes about the room (15+ characters).' });
        return;
      }

      const payload = {
        roughNotes,
        neighborhood: toSafeString(landlordBody.neighborhood, 120) || 'Not specified',
        monthlyRent: toFiniteNumber(landlordBody.monthlyRent, 0, 0, 50000),
        deposit: toFiniteNumber(landlordBody.deposit, 0, 0, 100000),
        billsSummary: toSafeString(landlordBody.billsSummary, 300),
        furnished: toSafeString(landlordBody.furnished, 30),
        leaseLength: toSafeString(landlordBody.leaseLength, 80),
        houseRules: toSafeString(landlordBody.houseRules, 400),
      };

      const prompt = `Turn these rough landlord notes into a polished, transparent, fair-housing-compliant room listing.
CRITICAL:
- Remove or rewrite any discriminatory or non-compliant phrasing (e.g., preferences for gender, age, ethnicity, nationality, family status) and explain the exact change in complianceNotes.
- Flag risky informal habits (e.g., demanding cash-only deposits, vague utility splits) and suggest transparent written alternatives.
- Do not invent amenities not implied by the notes; stay honest about minor flaws (e.g. wobbly desk, street parking).
- Provide a brief pricing & transparency check based on the stated rent, deposit ratio, and bills clarity.

Landlord input:
${JSON.stringify(payload, null, 2)}`;

      const schema = {
        type: 'object',
        properties: {
          title: { type: 'string' },
          headline: { type: 'string' },
          description: { type: 'string' },
          structuredHighlights: { type: 'array', items: { type: 'string' } },
          includedAndExcluded: { type: 'array', items: { type: 'string' } },
          houseRulesSection: { type: 'array', items: { type: 'string' } },
          complianceNotes: {
            type: 'array',
            items: { type: 'string' },
            description: 'Any fair-housing rewrites, cash-deposit cautions, or missing details landlords must disclose.',
          },
          pricingCheck: { type: 'string' },
        },
        required: [
          'title',
          'headline',
          'description',
          'structuredHighlights',
          'includedAndExcluded',
          'houseRulesSection',
          'complianceNotes',
          'pricingCheck',
        ],
      };

      const draft = await runStructuredGemini<Record<string, unknown>>({ prompt, schema, thinkingLevel: 'low' });
      res.json({ mode: 'landlord', ...draft });
      return;
    }

    res.status(400).json({ error: 'Draft mode must be either "renter" or "landlord".' });
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RoomPulse AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

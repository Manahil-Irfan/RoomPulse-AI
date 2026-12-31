import { GoogleGenAI } from '@google/genai';

export const GEMINI_MODEL = 'gemini-helium';

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    (err as Error & { statusCode?: number }).statusCode = 500;
    throw err;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

export const SYSTEM_BASE_PROMPT = `You are RoomPulse AI, a practical, analytical rental-housing analyst.
Follow these strict operating rules on every response:
- State assumptions clearly whenever utility bills, local taxes, deposit norms, or market rates are estimated.
- Highlight financial and legal ambiguities (deposits, notice periods, maintenance, lock-in clauses, guest policies) clearly without giving formal legal advice.
- Keep comparisons crisp, scannable, and concrete with bullet points and exact numeric totals.
- If user inputs conflict (for example, monthly budget below rent + mandatory bills, or upfront move-in cash below first month + deposit), flag the exact dollar gap FIRST and propose realistic adjustments.
- Avoid hype, filler phrases, or generic chatbot pleasantries. Be direct, practical, and balanced for both renters and landlords.`;

interface JsonRequestOptions {
  prompt: string;
  systemInstruction?: string;
  schema: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseJsonSafe<T>(raw: string): T {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate) as T;
}

export async function runStructuredGemini<T>({
  prompt,
  systemInstruction = SYSTEM_BASE_PROMPT,
  schema,
  thinkingLevel = 'low',
}: JsonRequestOptions): Promise<T> {
  const ai = getGeminiClient();
  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: thinkingLevel,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      });

      const text = interaction.output_text;
      if (!text || !text.trim()) {
        throw new Error('Model returned an empty response.');
      }

      return parseJsonSafe<T>(text);
    } catch (error) {
      lastError = error;
      const errObj = error as { status?: number; statusCode?: number; message?: string };
      const status = errObj?.status ?? errObj?.statusCode;
      const isRetryable = status === 429 || (typeof status === 'number' && status >= 500);
      if (isRetryable && attempt < maxAttempts) {
        await sleep(350 * Math.pow(2, attempt - 1));
        continue;
      }
      break;
    }
  }

  throw lastError;
}

export function mapGeminiError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; statusCode?: number; message?: string };
  const msg = err?.message || 'Unexpected AI service error.';
  const status = err?.status ?? err?.statusCode ?? 500;

  if (msg.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 500,
      message: 'The server API key is not configured. Please check Settings > Secrets and set GEMINI_API_KEY.',
    };
  }
  if (status === 401 || status === 403 || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API authentication failed. Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached for the Gemini API. Wait a moment and retry, or check your billing tier in Settings > Secrets.',
    };
  }
  if (error instanceof SyntaxError) {
    return {
      status: 502,
      message: 'The AI response could not be parsed as structured JSON. Please retry the request.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: msg.length > 260 ? `${msg.slice(0, 260)}...` : msg,
  };
}

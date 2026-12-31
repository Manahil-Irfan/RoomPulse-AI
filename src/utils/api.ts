import {
  CostEstimatorResponse,
  CostInputs,
  LandlordDraftInputs,
  LandlordDraftResponse,
  LeaseAuditResponse,
  MatcherInputs,
  MatcherResponse,
  RenterDraftInputs,
  RenterDraftResponse,
  RoomListing,
} from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const payload = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(payload?.error || `Request failed (${res.status}). Please retry.`);
  }
  return payload as T;
}

export function runRoomMatcher(preferences: MatcherInputs, rooms: RoomListing[]): Promise<MatcherResponse> {
  return postJson<MatcherResponse>('/api/match-rooms', { preferences, rooms });
}

export function runCostEstimate(inputs: CostInputs): Promise<CostEstimatorResponse> {
  return postJson<CostEstimatorResponse>('/api/estimate-rent', inputs);
}

export function runLeaseAudit(text: string, sourceType: 'lease' | 'listing'): Promise<LeaseAuditResponse> {
  return postJson<LeaseAuditResponse>('/api/audit-lease', { text, sourceType });
}

export function runDraftGenerator(
  inputs: RenterDraftInputs
): Promise<RenterDraftResponse>;
export function runDraftGenerator(
  inputs: LandlordDraftInputs
): Promise<LandlordDraftResponse>;
export function runDraftGenerator(
  inputs: RenterDraftInputs | LandlordDraftInputs
): Promise<RenterDraftResponse | LandlordDraftResponse> {
  return postJson<RenterDraftResponse | LandlordDraftResponse>('/api/generate-draft', inputs);
}

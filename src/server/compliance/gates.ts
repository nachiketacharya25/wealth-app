import "server-only";
import { complianceConfig, GATE_REQUIREMENTS, type FeatureGate } from "@/config/compliance.config";

export class GateClosedError extends Error {
  constructor(public gate: FeatureGate) {
    super(`Feature "${gate}" is not enabled for this deployment.`);
  }
}

/**
 * A gate is open only when (a) it is switched on in config and (b) for regulated gates,
 * a matching, currently valid registration exists. Config alone can never unlock ADVISORY.
 */
export function isGateOpen(gate: FeatureGate, now = new Date()): boolean {
  if (!complianceConfig.features[gate]) return false;
  const required = GATE_REQUIREMENTS[gate];
  if (!required) return true;
  const today = now.toISOString().slice(0, 10);
  return complianceConfig.registrations.some(
    (r) => required.includes(r.type) && r.validFrom <= today && (!r.validUntil || r.validUntil >= today),
  );
}

export function assertGate(gate: FeatureGate): void {
  if (!isGateOpen(gate)) throw new GateClosedError(gate);
}

export function gateStates() {
  return (Object.keys(complianceConfig.features) as FeatureGate[]).map((gate) => ({
    gate,
    enabled: isGateOpen(gate),
    configured: complianceConfig.features[gate],
    requires: GATE_REQUIREMENTS[gate] ?? [],
  }));
}

/** Public, non-secret subset for the Legal & Disclosures UI. */
export function publicComplianceConfig() {
  const c = complianceConfig;
  return {
    productName: c.productName,
    entityName: c.entityName,
    entityType: c.entityType,
    cin: c.cin,
    registeredAddress: c.registeredAddress,
    registrations: c.registrations,
    grievance: c.grievance,
    documents: c.documents,
    disclosures: c.disclosures,
    riskDisclosures: c.riskDisclosures,
    dataRetention: c.dataRetention,
    processors: c.processors,
    gates: gateStates(),
  };
}

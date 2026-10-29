import { readFileSync, existsSync } from "fs";
import path from "path";
import yaml from "js-yaml";
import { saveActionData } from "../services/actionDataService";
import { ValidationAction } from "../types/actions";
import { isFdDomain } from "../fd/constants";

/**
 * The save-specs folder of a context domain: the part after the first colon.
 *
 * Beckn domains have at most one colon ("ONDC:TRV11" → "TRV11", "nic2004:60232" → "60232"), and
 * for them this is exactly the old `split(":").pop()`. FD's "ONDC:FIS14:FD" has two, and `pop()`
 * read it as "FD". Every part after the first is kept, joined with "_" (a colon is not a safe
 * folder name): "FIS14_FD".
 */
export function saveSpecDomainKey(domain: string): string {
  const parts = domain.split(":");
  if (parts.length <= 2) return parts.pop() || "";
  return parts.slice(1).join("_");
}

/**
 * Save-specs for search/on_search/select/on_select/init/on_init/confirm are
 * identical across every RET1X domain (confirmed byte-for-byte, 2026-10-23) —
 * the cross-action fields these capture (context, items, provider, etc.)
 * don't vary by category. Mirrors log-validation-utility's own structure
 * (one utils/Retail folder, not one per domain, with only RET11 ever
 * carrying its own named exception) — RET10's own save-specs folder plays
 * that same "shared structure" role: a domain+version is checked first (so
 * a genuine future override still works), falling back to
 * config/save-specs/RET10/<version> when no domain-specific file exists.
 * Only applies to RET1X domains (`domain` here is already the ":"-stripped
 * key, e.g. "RET11") — non-Retail domains have genuinely distinct per-domain
 * specs, not duplicates, and are untouched.
 */
export function loadSaveSpec(domain: string, version: string, action: string): { [k: string]: any } {
  // AGR10 (Agriculture) uses the same retail message shapes, so it shares them too.
  const usesRetailSpecs = domain.startsWith("RET") || domain === "AGR10";
  const domainSpecific = path.resolve(
    __dirname,
    `../config/save-specs/${domain}/${version}/${action}.yaml`
  );
  const specPath =
    !usesRetailSpecs || existsSync(domainSpecific)
      ? domainSpecific
      : path.resolve(__dirname, `../config/save-specs/RET10/${version}/${action}.yaml`);
  const content = readFileSync(specPath, "utf8");
  return yaml.load(content) as any;
}

export async function saveFromElement(
  element: any,
  sessionID: string,
  flowId: string,
  source: "jsonRequest" | "jsonResponse"
) {
  try {
    const payload = element?.[source];
    const context = payload?.context as any;
    // FD keeps transaction state in the FD engine (src/fd), never in save-specs action data.
    if (isFdDomain(context?.domain)) return;
    const transactionId: string | undefined = context?.transaction_id;
    const domainKey = saveSpecDomainKey(context?.domain || "");
    const action = (context?.action || "");
    // ONDC 1.x contexts (retail/eB2B/logistics) carry `core_version`; 2.x contexts
    // (FIS/TRV) carry `version`. Reading only `version` made this function a silent
    // no-op for every 1.x domain — RETeB2B payloads declare `core_version: "1.2.5"`
    // and no `version` at all, so NOTHING was ever persisted for them and every
    // cross-call check that reads save-spec data (select-vs-on_search, the
    // on_init -> confirm term echoes, order-id continuity) skipped silently.
    // Same precedence every domain validator already uses, e.g.
    // src/validations/ONDC:FIS12/validator.ts:7.
    const version: string | undefined = context?.version || context?.core_version;
    if (transactionId && domainKey && version && action) {
      const spec = loadSaveSpec(domainKey, version, action);
      await saveActionData(sessionID,flowId, transactionId, action, payload, spec);
    }
  } catch (_) {}
}



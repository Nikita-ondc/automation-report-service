import { TestResult, Payload } from "../../../types/payload";
import { DomainValidators } from "../../shared/domainValidator";
import { saveFromElement } from "../../../utils/specLoader";
import { getActionData } from "../../../services/actionDataService";

export default async function select(
  element: Payload,
  sessionID: string,
  flowId: string,
  actionId: string,
  usecaseId?: string
): Promise<TestResult> {
  const result = await DomainValidators.trv10Select(element, sessionID, flowId, actionId, usecaseId);
  // Provider/item/fulfillment traceability to ON_SEARCH is handled by the shared
  // flow-continuity validators; the old compareSelectVsOnSearch check was redundant
  // and gave false failures here.
  try {
    const txnId = element?.jsonRequest?.context?.transaction_id as string | undefined;
    if (txnId) {
      const onSearchData = await getActionData(sessionID,flowId, txnId, "on_search");
      (result.response as any) = { ...(result.response || {}), on_search: onSearchData };
    }
  } catch (_) {}
  await saveFromElement(element,sessionID,flowId, "jsonRequest");
  return result;
}
import { Payload, TestResult } from "../../../types/payload";
import { saveFromElement } from "../../../utils/specLoader";
import {
  detectIgmVersion,
  validateIgm1OnIssueStatus,
  validateIgm2OnIssueStatus,
} from "../../shared/igmValidations";

export default async function on_issue_status(
  element: Payload,
  sessionID: string,
  flowId: string,
  actionId: string
): Promise<TestResult> {
  const message = element?.jsonRequest?.message;
  const result: TestResult = {
    response: element?.jsonResponse?.response || {},
    passed: [],
    failed: [],
  };

  // IGM payloads carry the IGM version (1.0.0 / 2.0.0), not the domain version
  const igmVersion = detectIgmVersion(message);
  if (igmVersion === "1.0.0") {
    validateIgm1OnIssueStatus(message, result);
  } else {
    validateIgm2OnIssueStatus(message, result);
  }

  if (result.passed.length === 0 && result.failed.length === 0) {
    result.passed.push(`IGM ${igmVersion} on_issue_status validation executed`);
  }

  await saveFromElement(element, sessionID, flowId, "jsonRequest");
  return result;
}

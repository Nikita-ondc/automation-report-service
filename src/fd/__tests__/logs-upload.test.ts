/**
 * FD never reaches the Beckn validators: the live report hands FD to src/fd first
 * (reportService.routing.test.ts), and a log upload refuses it here.
 */
import { generateReportFromLogs } from "../../services/logsReportService";
import { LogsInputError } from "../../utils/logsAdapter";

const fdEntry = {
  req: { context: { domain: "ONDC:FIS14:FD", version: "0.1.4", action: "quote_request", transaction_id: "t", message_id: "m" } },
  res: { message: { ack: { status: "ACK" } } },
};

describe("log upload and FD", () => {
  it("refuses an FD log before any validator runs", async () => {
    const run = generateReportFromLogs("fd_booking", [fdEntry]);
    await expect(run).rejects.toBeInstanceOf(LogsInputError);
    await expect(generateReportFromLogs("fd_booking", [fdEntry])).rejects.toThrow(/do not cover FD/);
  });
});

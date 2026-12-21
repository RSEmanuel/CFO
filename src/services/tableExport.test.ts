import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCsv, csvEscape } from "@/services/tableExport";

describe("CSV export", () => {
  it("neutraliza textos que Excel ejecutaría como fórmula", () => {
    assert.equal(csvEscape("=HYPERLINK(\"http://x\",\"clic\")"), "\"'=HYPERLINK(\"\"http://x\"\",\"\"clic\"\")\"");
    assert.equal(csvEscape("+52 55"), "'+52 55");
    assert.equal(csvEscape("-cuenta"), "'-cuenta");
    assert.equal(csvEscape("@SUM(A1)"), "'@SUM(A1)");
  });

  it("deja igual los números y los textos normales", () => {
    assert.equal(csvEscape(-1200.5), "-1200.5");
    assert.equal(csvEscape("Cliente ejemplo norte"), "Cliente ejemplo norte");
    assert.equal(csvEscape(null), "");
    assert.equal(buildCsv(["a"], [["x,y"]]), "\uFEFFa\n\"x,y\"");
  });
});

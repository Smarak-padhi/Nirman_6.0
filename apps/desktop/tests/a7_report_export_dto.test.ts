import assert from "node:assert/strict";
import existsSync from "node:fs";
import fs from "node:fs/promises";
import { register } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  assertRedactedAuditResult,
  isRedactedAuditResult,
  type RedactedAuditResult
} from "../src/shared/types.ts";
import { SidecarManager } from "../src/main/sidecar.ts";
import { WorkspaceManager } from "../src/main/workspace.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");

let nextSaveDialogResult: { canceled: boolean; filePath?: string } = { canceled: true };

const electronLoaderSource = `
export async function load(url, context, nextLoad) {
  if (url.endsWith("/node_modules/electron/index.js")) {
    return {
      format: "module",
      shortCircuit: true,
      source: \`
        export const ipcMain = globalThis.__docureadyTestIpcMain;
        export const ipcRenderer = globalThis.__docureadyTestIpcRenderer;
        export const contextBridge = globalThis.__docureadyTestContextBridge;
        export const BrowserWindow = { getFocusedWindow: () => null, getAllWindows: () => [] };
        export const dialog = { showSaveDialog: (...args) => globalThis.__docureadyTestSaveDialog(...args) };
        export const IpcMainInvokeEvent = undefined;
        export const IpcRendererEvent = undefined;
      \`
    };
  }
  return nextLoad(url, context);
}
`;

register(`data:text/javascript,${encodeURIComponent(electronLoaderSource)}`);

const ipcHandlers = new Map<string, (event: unknown, ...args: unknown[]) => Promise<unknown>>();

(globalThis as Record<string, unknown>).__docureadyTestIpcMain = {
  handle: (channel: string, handler: (event: unknown, ...args: unknown[]) => Promise<unknown>) => {
    ipcHandlers.set(channel, handler);
  }
};
(globalThis as Record<string, unknown>).__docureadyTestIpcRenderer = {
  invoke: async () => {},
  on: () => {},
  removeListener: () => {}
};
(globalThis as Record<string, unknown>).__docureadyTestContextBridge = {
  exposeInMainWorld: () => {}
};
(globalThis as Record<string, unknown>).__docureadyTestSaveDialog = async () => nextSaveDialogResult;

const { IpcHandlerRegistry } = await import("../src/main/ipc.ts");

function makeValidRedactedResult(): RedactedAuditResult {
  return {
    packet_id: "pkt-12345678",
    scheme_name: "odisha.subhadra",
    readiness_score: 75,
    overall_status: "NEEDS_CHECKS",
    readiness: "NEEDS_CHECKS",
    as_of: "2026-11-29",
    demo_snapshot_disclaimer: {
      title: "DEMO SNAPSHOT — FY 2024–25 REFERENCE MATERIALS",
      body: "Historical demonstration only."
    },
    slot_statuses: [
      {
        slot_id: "aadhaar_card",
        display_name: "Aadhaar Card",
        scheme_id: "odisha.subhadra",
        required: true,
        state: "VALID",
        satisfied: true,
        assigned_document: "aadhaar.pdf",
        detected_type: "AADHAAR",
        duplicate_documents: [],
        reason_code: null,
        reason: "Valid",
        needs_review: false,
        action_required: false
      }
    ],
    findings: [
      {
        rule_id: "RULE-01",
        rule_name: "Sample Check",
        status: "REVIEW",
        severity: "REVIEW",
        penalty: 10,
        field: "NAME",
        documents_involved: ["AADHAAR"],
        message: "Masked '[REDACTED]'",
        remediation: "Confirm with applicant.",
        reason_code: "CANNOT_CONFIRM",
        evidence: [
          {
            document_type: "AADHAAR",
            file_name: "aadhaar.pdf",
            page_number: 1,
            bounding_box: [10, 20, 30, 40],
            raw_snippet: "[REDACTED EVIDENCE SNIPPET]",
            extracted_field: "NAME",
            extraction_method: "NATIVE_VECTOR",
            ocr_confidence: 0.99,
            ocr_lang: "eng"
          }
        ]
      }
    ],
    summary_counts: { REVIEW: 1 }
  };
}

test("DTO runtime guard validates redacted payloads and rejects unredacted or malformed payloads", () => {
  const valid = makeValidRedactedResult();
  assert.strictEqual(isRedactedAuditResult(valid), true);
  assert.strictEqual(assertRedactedAuditResult(valid), valid);
  assert.strictEqual("documents" in valid, false);

  const unredacted = makeValidRedactedResult();
  unredacted.findings[0].evidence![0].raw_snippet = "RAW PII 2345 6789 0123";
  assert.strictEqual(isRedactedAuditResult(unredacted), false);
  assert.throws(() => assertRedactedAuditResult(unredacted), /Invalid or unredacted/);

  assert.strictEqual(isRedactedAuditResult({ ...valid, overall_status: "BOGUS" }), false);
  assert.strictEqual(isRedactedAuditResult({ ...valid, findings: [{ ...valid.findings[0], status: "BOGUS" }] }), false);
  assert.strictEqual(isRedactedAuditResult(null), false);
});

test("Desktop report:export validates format, missing results, cancellation, sender, and exports JSON & Markdown safely", async () => {
  const tmpWs = await fs.mkdtemp(path.join(os.tmpdir(), "docuready-a7-export-"));
  const workspace = new WorkspaceManager(tmpWs);
  await workspace.initialize();

  const sourcePdf = path.join(tmpWs, "income_cert.pdf");
  await fs.writeFile(sourcePdf, Buffer.from("%PDF-1.4\n%test\n%%EOF\n"));
  const doc = await workspace.registerDocument(sourcePdf);
  assert.ok(doc);
  const packet = await workspace.createPacket([doc.id], "generic.demo", "2026-11-29");

  const validResult = makeValidRedactedResult();
  validResult.packet_id = packet.packetId;

  const stubSidecar = {
    on: () => {},
    executeAudit: async () => ({
      jobId: `job-${packet.packetId}`,
      packetId: packet.packetId,
      status: "completed",
      result: validResult
    })
  };

  ipcHandlers.clear();
  const registry = new IpcHandlerRegistry(
    workspace,
    stubSidecar as unknown as ConstructorParameters<typeof IpcHandlerRegistry>[1],
    true,
    "http://localhost:5173"
  );
  registry.registerAll();

  const validEvent = { senderFrame: { url: "http://localhost:5173/" } };
  const evilEvent = { senderFrame: { url: "https://evil.example/phish.html" } };

  try {
    const exportHandler = ipcHandlers.get("report:export")!;
    const startHandler = ipcHandlers.get("audit:start")!;

    // Sender origin rejection
    await assert.rejects(
      () => exportHandler(evilEvent, { packetId: packet.packetId, format: "json" }),
      /Unauthorized IPC origin/i
    );

    // Invalid format rejected
    await assert.rejects(
      () => exportHandler(validEvent, { packetId: packet.packetId, format: "xml" }),
      /Invalid export format/i
    );

    // Missing audit result fails closed
    await assert.rejects(
      () => exportHandler(validEvent, { packetId: "pkt-missing", format: "json" }),
      /No completed audit result/i
    );

    // Populate auditResults via audit:start
    await startHandler(validEvent, packet.packetId);

    // Save dialog cancelled writes nothing
    nextSaveDialogResult = { canceled: true };
    const cancelRes = (await exportHandler(validEvent, {
      packetId: packet.packetId,
      format: "json"
    })) as { ok: boolean; cancelled?: boolean };
    assert.strictEqual(cancelRes.ok, false);
    assert.strictEqual(cancelRes.cancelled, true);

    // JSON export
    const jsonOut = path.join(tmpWs, "out.json");
    nextSaveDialogResult = { canceled: false, filePath: jsonOut };
    const jsonRes = (await exportHandler(validEvent, {
      packetId: packet.packetId,
      format: "json"
    })) as { ok: boolean; filePath?: string };
    assert.strictEqual(jsonRes.ok, true);
    const parsedJson = JSON.parse(await fs.readFile(jsonOut, "utf-8"));
    assert.strictEqual(isRedactedAuditResult(parsedJson), true);

    // Markdown export
    const mdOut = path.join(tmpWs, "out.md");
    nextSaveDialogResult = { canceled: false, filePath: mdOut };
    const mdRes = (await exportHandler(validEvent, {
      packetId: packet.packetId,
      format: "markdown"
    })) as { ok: boolean; filePath?: string };
    assert.strictEqual(mdRes.ok, true);
    const mdText = await fs.readFile(mdOut, "utf-8");
    assert.match(mdText, /applicant-side clerical pre-flight check/i);
    assert.match(mdText, /Confirm with applicant\./);
  } finally {
    await workspace.clearAll();
    await fs.rm(tmpWs, { recursive: true, force: true });
  }
});

test("Cross-layer: Python sidecar audit_packet produces valid RedactedAuditResult without embedded documents summary", async () => {
  const synthClean = path.join(repoRoot, "synthetic_data", "pkt_01_clean");
  if (!existsSync.existsSync(synthClean)) {
    return;
  }

  const tmpWs = await fs.mkdtemp(path.join(os.tmpdir(), "docuready-a7-xlayer-"));
  const workspace = new WorkspaceManager(tmpWs);
  await workspace.initialize();

  const venvPython = path.join(path.dirname(repoRoot), "DocuReady", ".venv", "Scripts", "python.exe");
  const prevPython = process.env.PYTHON_EXECUTABLE;
  const prevPythonPath = process.env.PYTHONPATH;
  if (existsSync.existsSync(venvPython)) {
    process.env.PYTHON_EXECUTABLE = venvPython;
  }
  process.env.PYTHONPATH = path.join(repoRoot, "src");

  const sidecarScript = path.join(repoRoot, "sidecar", "docuready_sidecar.py");
  const sidecar = new SidecarManager(tmpWs, sidecarScript);

  try {
    const docIds: string[] = [];
    for (const fileName of (await fs.readdir(synthClean)).sort()) {
      if (fileName.endsWith(".pdf")) {
        const desc = await workspace.registerDocument(path.join(synthClean, fileName));
        if (desc) docIds.push(desc.id);
      }
    }
    const packet = await workspace.createPacket(docIds, "generic.demo", "2026-11-13");
    const stored = workspace.getStoredPacket(packet.packetId);
    assert.ok(stored);

    const status = await sidecar.executeAudit(stored.workspaceDir, packet.packetId, "2026-11-13", "generic.demo");
    assert.strictEqual(status.status, "completed");
    assert.ok(status.result);
    const validated = assertRedactedAuditResult(status.result);
    assert.strictEqual("documents" in validated, false);
    assert.ok(Array.isArray(validated.slot_statuses));
    assert.strictEqual(validated.readiness, validated.overall_status);
  } finally {
    await sidecar.shutdown().catch(() => {});
    await workspace.clearAll();
    await fs.rm(tmpWs, { recursive: true, force: true }).catch(() => {});
    if (prevPython === undefined) delete process.env.PYTHON_EXECUTABLE;
    else process.env.PYTHON_EXECUTABLE = prevPython;
    if (prevPythonPath === undefined) delete process.env.PYTHONPATH;
    else process.env.PYTHONPATH = prevPythonPath;
  }
});

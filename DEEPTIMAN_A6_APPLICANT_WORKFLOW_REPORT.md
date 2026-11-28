# DEEPTIMAN A6 — COMPLETE APPLICANT WORKFLOW QUALIFICATION REPORT

**Date:** 2026-11-29 (IST)
**Repository:** `https://github.com/Smarak-padhi/Nirman_6.0.git`
**Branch:** `Deeptiman`
**Starting SHA:** `73a2c29a4c470d99d8bbd7007946beef564fe7bd`
**Prior CI Evidence:** Fast CI [`46191995925`](https://github.com/Smarak-padhi/Nirman_6.0/actions/runs/46191995925) (`completed`/`success` on `46044de`); `CI Tests` [`46192343931`](https://github.com/Smarak-padhi/Nirman_6.0/actions/runs/46192343931) (`completed`/`success` on `73a2c29`).

---

## 1. Scope & Product Boundaries

DocuReady remains an **applicant-side preparation and review assistant**. It is **not** a government sanctioning authority, official eligibility oracle, legal adviser, automatic fraud verdict system, or portal-acceptance guarantee.

---

## 2. Evidence Separation Matrix

### A. Verified Dynamic Connected Workspace / Sidecar / Python Integration (`apps/desktop/tests/a6_workflow_e2e.test.ts`)
- **Scope:** Exercises `WorkspaceManager -> SidecarManager -> sidecar/docuready_sidecar.py -> ApplicantWorkflowManager -> AuditPipeline / PackExecutionEngine` across all 6 workflow operations (`startApplication`, `selectScheme`, `stageWorkflowDocuments` + `addWorkflowDocuments`, `validateWorkflowDocuments`, `executeWorkflowScheme`, `getWorkflowSession`) plus sidecar restart `SESSION_EXPIRED` rejection. **Does not execute React renderer, `preload.ts`, or `ipcMain`.**
- **Result:** **`1 passed, 0 failed`** (`22181.55 ms`, exit `0`).

### B. Verified Dynamic Electron IPC & Preload Boundary (`apps/desktop/tests/a6_ipc_preload.test.ts`)
- **Scope:** Uses `node:module` `register()` ESM loader stubbing `electron` (`ipcMain`, `ipcRenderer`, `contextBridge`, `BrowserWindow`, `dialog`) to dynamically import `src/preload.ts` and `src/main/ipc.ts` (`IpcHandlerRegistry`) with real `WorkspaceManager` and a stub `SidecarManager`.
- **Verified:**
  1. All 6 `preload.ts` methods invoke `workflow:start`, `workflow:select-scheme`, `workflow:add-documents`, `workflow:validate`, `workflow:execute`, `workflow:get-session` with exact payload shapes.
  2. `validateIpcSender` rejects untrusted origins (`/Unauthorized IPC origin/i`) across all 6 channels before business logic.
  3. Argument validation rejects invalid/empty `schemeId`, `appId`, and `documentIds`.
  4. `workflow:add-documents` stages copies via `WorkspaceManager.stageWorkflowDocuments` and cleans up on success.
  5. `finally` cleanup still deletes the staging directory and propagates the original error when `SidecarManager.addWorkflowDocuments` fails.
- **Result:** **`1 passed, 0 failed`** (`1189.02 ms`, exit `0`).

### C. Renderer Behaviour & `NOT RUN` Items
- **Static Code-Inspection Evidence (`apps/desktop/src/renderer/main.tsx`):** `main.tsx:322-325` and `main.tsx:346-349` inspect caught error messages for `"expired"` or `"not found"` and reset `appSession -> null`, `auditResult -> null`, `workflowStage -> "NO_APPLICATION"`.
- **Live Electron Renderer Runtime (`main.tsx` UI click-through):** **`NOT RUN`** (no live Electron window test harness; pure-React component render tests `document_nav.test.ts` and `finding_panel.test.ts` cover `DocumentNav` and `FindingPanel`).
- **Windows Tier 2 Release Qualification (`Windows Desktop Release Qualification` / `windows-release-qualification.yml`):** **`NOT RUN`** on current SHA (awaiting user's manual `workflow_dispatch` on `Deeptiman`).

### D. Secure Staging Coverage Summary
- Invalid `appId` & external unstaged paths: `a6_workflow_e2e.test.ts`, `workspace.test.ts`, `tests/test_a6_applicant_workflow.py`
- Symlink escape & path containment (`_workspace_file_path`): `tests/test_a6_applicant_workflow.py`
- File magic signatures, size limits, empty files, unsupported extensions: `security.test.ts`, `workspace.test.ts`, `tests/test_a6_applicant_workflow.py`
- Cleanup on success & failure, original `synthetic_data/` untouched: `a6_workflow_e2e.test.ts`, `a6_ipc_preload.test.ts`

---

## 3. Focused Test Results

- **Python A6 & Sidecar (`tests/test_a6_applicant_workflow.py`, `test_loop08_desktop_workflow_integrity.py`, `test_desktop_sidecar_protocol.py`):** **`22 passed in 33.77s`** (exit `0`).
- **Desktop `npm run lint:types` + strict `tsc --noEmit` on `a6_ipc_preload.test.ts` & `a6_workflow_e2e.test.ts`:** **0 errors** (exit `0`).
- **Desktop `npm run test:fast` (13 files):** **`34 passed, 0 failed`** (`54947.43 ms`, exit `0`).

---

## 4. Final A6 Status & Protected Ownership

- **A6 Status:** **`IMPLEMENTED — NOT VERIFIED`** — Connected workspace/sidecar/Python integration (`a6_workflow_e2e.test.ts`), dynamic preload/IPC boundary (`a6_ipc_preload.test.ts`), and `test:fast` (`34/34`) pass; live Electron renderer runtime (`NOT RUN`) and Windows Tier 2 `Windows Desktop Release Qualification` (`NOT RUN`, pending manual `workflow_dispatch`) remain unverified.
- **Protected Ownership Preserved:** A1–A5 remain `VERIFIED`; A7/A8 remain `IN PROGRESS`; `src/docuready/normalize/field_utils.py` (untracked, SHA-256 `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855`), `week2/validation-engine-migration`, `origin/algoryxz`, `C:\Users\AYUSH\OneDrive\Desktop\DocuReady`, `eval/`, `synthetic_data/`, `tests/golden/legacy_v0/GOLDEN_BASELINE.json`, `LICENSING_DECISION.md`, and `PRIVACY_NETWORK_AUDIT.md` remain untouched.

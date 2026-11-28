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
- **Windows Tier 2 Release Qualification (`Windows Desktop Release Qualification` / `windows-release-qualification.yml`):**
  - Prior Run [`46194244166`](https://github.com/Smarak-padhi/Nirman_6.0/actions/runs/46194244166) on `6141b00`: Steps 1–15 passed; Step 16 (Loop 09/10) failed (`7 failed, 13 passed`) because pre-A4 tests omitted `"use_legacy_validator": True` while asserting legacy `DocuReadyValidator` outputs.
  - **Loop 09/10 Reconciliation (`01a01854f6a52b094c451afc97a0a1d00fc28e60`):** Updated `tests/test_loop09_release_integrity.py` and `tests/test_loop10_demo_reliability.py` to pass `"use_legacy_validator": True` explicitly for legacy demo parity tests, and added separate packaged-sidecar default `PackExecutionEngine` tests (`test_packaged_sidecar_default_pack_engine` and `test_packaged_default_pack_engine_demo_contract` verifying `generic.demo`, `NEEDS_CHECKS`, `70`, `RULE-DOC-01`/`RULE-NAME-01`, and absence of `RULE-NAME-PASS`).
  - **Passing Tier 2 Run [`46195934776`](https://github.com/Smarak-padhi/Nirman_6.0/actions/runs/46195934776) on `01a01854f6a52b094c451afc97a0a1d00fc28e60` (`push` on `Deeptiman`):** **`completed` / `success`** (`7m 23s`, Steps 1–18 all `success`, incl. full Python suite, PyInstaller build, bundled Tesseract, `packaged_sidecar.test.ts`, Squirrel installer + portable ZIP, Loop 09 & Loop 10, clean-machine install/launch/smoke-test/uninstall, and artifact `docuready-windows-qualification-8` `681,289,839` bytes).
  - **Concurrent CI Runs on `01a01854f6a52b094c451afc97a0a1d00fc28e60`:** `Deeptiman Fast Engineering CI` [`46195934933`](https://github.com/Smarak-padhi/Nirman_6.0/actions/runs/46195934933) (`completed`/`success`, `3m 08s`) and `CI Tests` 3.11–3.14 [`46195934769`](https://github.com/Smarak-padhi/Nirman_6.0/actions/runs/46195934769) (`completed`/`success`, `5m 19s`).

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

- **A6 Status:** **`VERIFIED`** — Connected workspace/sidecar/Python integration (`a6_workflow_e2e.test.ts`), dynamic preload/IPC boundary (`a6_ipc_preload.test.ts`), `test:fast` (`34/34`), `Deeptiman Fast Engineering CI` (`46195934933`), `CI Tests` 3.11–3.14 (`46195934769`), and `Windows Desktop Release Qualification` (`46195934776`, incl. Loop 09/10 and clean-machine install/uninstall) all **passed** on `01a01854f6a52b094c451afc97a0a1d00fc28e60`. *(Live Electron renderer UI click-through remains `NOT RUN`; `main.tsx` `SESSION_EXPIRED` reset is verified by static inspection.)*
- **Protected Ownership Preserved:** A1–A5 remain `VERIFIED`; A7/A8 remain `IN PROGRESS`; `src/docuready/normalize/field_utils.py` (untracked, SHA-256 `E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855`), `week2/validation-engine-migration`, `origin/algoryxz`, `C:\Users\AYUSH\OneDrive\Desktop\DocuReady`, `eval/`, `synthetic_data/`, `tests/golden/legacy_v0/GOLDEN_BASELINE.json`, `LICENSING_DECISION.md`, and `PRIVACY_NETWORK_AUDIT.md` remain untouched.

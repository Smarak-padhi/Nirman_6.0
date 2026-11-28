# DEEPTIMAN A7 PHASE 2 — DESKTOP IPC, PRELOAD, RENDERER & CONTRACT HARDENING REPORT

**Contributor:** Deeptiman (Lane A — Engineering)  
**Branch:** `Deeptiman`  
**Work Package:** `A7` (Phase 2 of multi-phase delivery; **status remains `IN PROGRESS`**)  
**Date:** 2026-11-29 (IST)

---

## 1. Files Changed

- **Backend Contract Hardening:**
  - `src/docuready/workflow.py`
  - `tests/test_a7_phase1_document_replacement.py`
- **Desktop Main, Preload & Shared Types:**
  - `apps/desktop/src/shared/types.ts`
  - `apps/desktop/src/main/sidecar.ts`
  - `apps/desktop/src/main/ipc.ts`
  - `apps/desktop/src/preload.ts`
- **Desktop Renderer & Styling:**
  - `apps/desktop/src/renderer/components/DocumentReplacementPanel.tsx`
  - `apps/desktop/src/renderer/main.tsx`
  - `apps/desktop/src/renderer/styles.css`
- **Desktop Tests & Scripts:**
  - `apps/desktop/tests/a7_replacement_ipc_preload.test.ts`
  - `apps/desktop/tests/document_replacement.test.ts`
  - `apps/desktop/tests/packaged_sidecar.test.ts`
  - `apps/desktop/package.json`
- **Scope & Assessment Docs:**
  - `DEEPTIMAN_PROJECT_SCOPE.md`
  - `DEEPTIMAN_DOCUREADY_INTEGRATION_ASSESSMENT.md`

---

## 2. Main, Preload & Renderer Architecture

1. **Shared DTOs (`apps/desktop/src/shared/types.ts`):**
   - Added `DocumentLifecycleState` (`"ACTIVE" | "SUPERSEDED"`), `DocumentVersionRecord`, `ReplacementEvent`, and `ReplaceWorkflowDocumentOptions`.
   - Extended `ApplicantSessionState` with `documents`, `replacement_history`, and `audit_stale`, and added `replaceWorkflowDocument` to `DocuReadyBridge`.
2. **Electron Main Process (`apps/desktop/src/main/ipc.ts`, `sidecar.ts`):**
   - Added `workflow:replace-document` IPC handler enforcing `validateIpcSender()`, `appId` format validation, `doc-` ID validation, **strict mutual-exclusion** of `targetDocId` vs `slotId`, **strict boolean** `reaudit` validation (no `Boolean()` coercion), and managed workspace staging via `WorkspaceManager.stageWorkflowDocuments()`.
   - Calls `SidecarManager.replaceWorkflowDocument()` (`workflow_replace_document`) and cleans up temporary staged files in a `finally` block on both success and failure without deleting active or archived applicant documents.
3. **Preload Bridge (`apps/desktop/src/preload.ts`):**
   - Exposed `replaceWorkflowDocument(options)` through `contextBridge` with argument validation and zero Node/filesystem exposure.
4. **React Renderer (`DocumentReplacementPanel.tsx`, `main.tsx`, `styles.css`):**
   - Added `DocumentReplacementPanel` allowing applicants to select an `ACTIVE` document target (never `SUPERSEDED`), pick a replacement file via `documents:select`, review the target/candidate summary, toggle immediate re-audit, prevent duplicate submissions while running, view `ACTIVE` vs `SUPERSEDED` versions and `replacement_history` (preserved on failed re-audit), see `audit_stale` warnings, and handle `SESSION_EXPIRED` cleanly.
   - Ensures failed replacement/re-audit clears `auditResult` so stale results are never displayed as current, and explicitly states that replacement checks local clerical readiness only and does not establish authenticity, eligibility, legal correctness, or government approval.

---

## 3. Replacement Correctness & Slot Assignment Consistency

1. **Missing Original Active File (`src/docuready/workflow.py`):**
   - `replace_document()` now verifies `old_active_path.is_file()` before any filesystem movement or state mutation, rejecting missing active files without modifying `documents`, `replacement_history`, `audit_result`, `slot_statuses`, or `stage`, and without creating false `.superseded/` records.
2. **Slot Identity vs Engine Assignment (`src/docuready/workflow.py`):**
   - `DocumentVersionRecord` tracks `requested_slot_id`, `assigned_slot_id`, and `slot_assignment_status` (`PENDING`, `MATCHED`, `DISAGREES`, `UNRESOLVED`).
   - `_sync_slot_bindings_from_audit()` reconciles active documents against `PackExecutionEngine`'s `slot_statuses` (`assigned_document` and `duplicate_documents`). If engine assignment disagrees with `requested_slot_id` or is unresolved, `slot_id` is not falsely bound to the requested slot and `stage` transitions to `WorkflowStage.REVIEW_REQUIRED`.

---

## 4. Verification Results

- **Python Focused & Regression Tests:**
  - `tests/test_a7_phase1_document_replacement.py`: **10 passed** (includes missing-original-file and slot-identity/inconsistent-content regressions).
  - Combined regression run (`test_a7_phase1_document_replacement.py`, `test_replacement_rerun.py`, `test_a6_applicant_workflow.py`, `test_a4_pack_default_pipeline.py`, `test_a5_document_slots.py`, `test_desktop_sidecar_protocol.py`, `test_loop08_desktop_workflow_integrity.py`, `test_loop09_release_integrity.py`, `test_package_contract.py`): **60 passed, 9 skipped** (local Loop 09 packaged-artifact skips).
- **Desktop Typecheck, Fast Suite & Build:**
  - `npm run lint:types`: **0 errors**.
  - `npm run test:fast`: **39 passed, 0 failed** (`88.46s`), including `a7_replacement_ipc_preload.test.ts` (IPC validation + real connected `Preload -> IPC -> WorkspaceManager -> SidecarManager -> Python -> PackExecutionEngine` chain) and `document_replacement.test.ts` (3 renderer tests via `renderToStaticMarkup`).
  - `npx vite build --config vite.renderer.config.ts`: **built in 1.86s**.
- **Packaged Sidecar Test:**
  - `tests/packaged_sidecar.test.ts` extended with `workflow_replace_document` success + recoverable failure cases; skipped locally because `sidecar/dist/docuready_sidecar/docuready_sidecar.exe` is built in `Windows Desktop Release Qualification` CI.

---

## 5. Limitations & Open A7 Scope

- **Not dynamically tested locally:** Live Electron BrowserWindow interactive UI click-through (`main.tsx` rendered via `DocumentReplacementPanel` unit tests + static inspection; IPC/preload/sidecar/Python chain tested dynamically via Node test harness).
- **Persistence:** Sessions remain in-memory + workspace-backed; persistence across application restarts is out of scope.
- **Remaining A7 Phase(s):** `src/docuready/report/exporter.py` (`f.remediation` redaction consistency) and `AuditResult` / `RedactedAuditResult` export DTO alignment remain pending; **A7 remains `IN PROGRESS`**.

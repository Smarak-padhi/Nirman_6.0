# DEEPTIMAN A7 PHASE 1 — BACKEND DOCUMENT REPLACEMENT & RE-AUDIT REPORT

**Contributor:** Deeptiman (Lane A — Engineering)  
**Branch:** `Deeptiman`  
**Work Package:** `A7` (Phase 1 of multi-phase delivery; **status remains `IN PROGRESS`**)  
**Date:** 2026-11-29 (IST)

---

## 1. Scope Implemented (Phase 1 Only)

A7 Phase 1 implements the backend document replacement, replacement traceability, explicit `SUPERSEDED` lifecycle state, stale-result invalidation, and re-audit lifecycle:

1. **Canonical Document Lifecycle Vocabulary (`src/docuready/domain/enums.py`):**
   - Added `DocumentLifecycleState` with explicit `ACTIVE` and `SUPERSEDED` states.

2. **Versioned Document & Replacement Traceability (`src/docuready/workflow.py`):**
   - Added `DocumentVersionRecord` (`doc_id`, `file_name`, `stored_name`, `slot_id`, `version`, `state`, `sha256`, `size_bytes`, `staged_at`, `superseded_at`, `replaces_doc_id`, `replaced_by_doc_id`, `archived_path`).
   - Added `ReplacementEvent` (`event_id`, `slot_id`, `replaced_doc_id`, `replacement_doc_id`, `replaced_file_name`, `replacement_file_name`, `timestamp`, `reaudited`).
   - Extended `ApplicantSessionState` with `documents`, `replacement_history`, and `audit_stale` while keeping `staged_documents` synced to current `ACTIVE` filenames for A6 backward compatibility.

3. **Transactional Replacement, Security Checks & Re-audit (`ApplicantWorkflowManager.replace_document`):**
   - Resolves target active document by `target_doc_id` or `slot_id`, rejecting unknown IDs/slots, ambiguous duplicate slots, or already-`SUPERSEDED` documents before mutating state.
   - Enforces file existence, supported extensions (`.pdf`, `.png`, `.jpg`, `.jpeg`), `0 < size <= 50 MB`, magic-byte file signatures, and optional `allowed_source_root` containment/symlink-escape checks.
   - Stages replacements through a `.staging` temporary directory with `finally` cleanup, collision-safe `stored_name` disambiguation, and rollback if file movement fails.
   - Archives superseded files under `.superseded/<doc_id>_<file_name>` inside the session workspace so prior versions are preserved without triggering duplicate-slot detection in `AuditPipeline.load_and_audit_packet()`.
   - Immediately invalidates stale `audit_result` and `slot_statuses` (`audit_result = None`, `slot_statuses = []`, `audit_stale = True`) upon replacement commit so a failed re-audit never exposes stale results.
   - Executes re-audit through `PackExecutionEngine` (`AuditPipeline`) by default with zero silent legacy fallback.

4. **Sidecar Protocol Handler (`sidecar/docuready_sidecar.py`):**
   - Added `workflow_replace_document` under the existing `_workspace_file_path()` boundary (enforcing `DOCUREADY_WORKSPACE_ROOT` containment and symlink-escape rejection).

---

## 2. Focused Verification & Regression Coverage

- **`tests/test_a7_phase1_document_replacement.py` (8 tests):**
  - Active document replacement (`SUPERSEDED` transition, archived original preserved, `replaces_doc_id` / `replaced_by_doc_id` linkage, re-audit recomputing `RULE-DOB-01` FAIL -> PASS and score increase).
  - Stale-result invalidation (`reaudit=False` clears `audit_result` / `slot_statuses` and sets `audit_stale=True`).
  - Successive replacement chain (`A -> B -> C` across versions `1 -> 2 -> 3` with both `A` and `B` archived and `SUPERSEDED`).
  - Failed replacement (invalid file signature, unsupported extension) leaving active document and prior `audit_result` untouched and cleaning `.staging`.
  - Failed re-audit clearing `audit_result = None`, setting `audit_stale = True` and `WorkflowStage.RECOVERABLE_ERROR`, never exposing stale results.
  - Rejection of unknown `doc_id`, unknown `slot_id`, and already-`SUPERSEDED` `doc_id`.
  - Workspace containment and symlink-escape rejection via both `ApplicantWorkflowManager` and `sidecar._handle("workflow_replace_document")`.
  - Collision-safe replacement when replacement filename matches another active document.

---

## 3. Future Interface Notes (Deferred to Later A7 / A8 Phases)

The following items are intentionally **not** implemented in Phase 1 and remain open for subsequent A7/A8 phases:
- Electron IPC (`apps/desktop/src/main/ipc.ts`), preload (`apps/desktop/src/main/preload.ts`), and React replacement UI components.
- Persistent database-backed replacement history across app restarts (sessions remain in-memory + workspace-backed).
- `src/docuready/report/exporter.py` (`f.remediation` redaction consistency) and `AuditResult` / `RedactedAuditResult` DTO alignment.
- Formal `INTERFACE_CONTRACTS.md` documentation (A8).

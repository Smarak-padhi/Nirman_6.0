# DEEPTIMAN A7 PHASE 3 — REPORT REDACTION, SAFE EXPORT & AUDIT DTO ALIGNMENT REPORT

**Contributor:** Deeptiman (Lane A — Engineering)  
**Branch:** `Deeptiman`  
**Starting SHA:** `8558d7ae0e063fe9b80ffc51920ab9a21c928ae3`  
**Work Package:** `A7` (Phase 3 of multi-phase delivery; **status remains `IN PROGRESS`**)  
**Date:** 2026-11-29 (IST)

---

## 1. Files Changed

- **Python Report Exporter:**
  - `src/docuready/report/exporter.py`
- **Desktop Shared Contracts, Sidecar & IPC Export:**
  - `apps/desktop/src/shared/types.ts`
  - `apps/desktop/src/main/sidecar.ts`
  - `apps/desktop/src/main/ipc.ts`
  - `apps/desktop/package.json`
- **Tests:**
  - `tests/test_a7_phase3_report_redaction.py`
  - `apps/desktop/tests/a7_report_export_dto.test.ts`
  - `apps/desktop/tests/a7_replacement_ipc_preload.test.ts` (warm `getHealth()` before `workflow_start`)
- **Documentation:**
  - `DEEPTIMAN_A7_PHASE3_REPORT_REDACTION_DTO_REPORT.md`
  - `DEEPTIMAN_PROJECT_SCOPE.md`
  - `DEEPTIMAN_DOCUREADY_INTEGRATION_ASSESSMENT.md`

---

## 2. Original Markdown Redaction Defect & Correction

- **Before (`src/docuready/report/exporter.py:110`):** `generate_readiness_summary_markdown()` sanitized `f.message` via `_sanitize_message` (`redact_text_pii`) and masked `ev.raw_snippet` when `redact=True`, but interpolated `f.remediation` raw. JSON export (`export_audit_report_json()`) already sanitized `remediation` via `redact_audit_result_dict()`.
- **After:** When `redact=True` (default), `generate_readiness_summary_markdown()` passes `f.remediation` through `_sanitize_message(f.remediation)` (`redact_text_pii`), aligning Markdown and JSON privacy guarantees while preserving raw `f.remediation` when `redact=False` is explicitly requested.

---

## 3. Public `AuditResult` Projection & Redacted DTO Contract

- **`AuditResult.to_public_dict(canonical: bool = False)` (`src/docuready/domain/models.py`):**
  - **Required top-level fields:** `packet_id`, `scheme_name`, `readiness_score`, `overall_status`, `readiness`, `findings`, `summary_counts`.
  - **Conditional top-level fields:** `execution_time_ms` & `timestamp` (omitted when `canonical=True`), `as_of` (when set), `demo_snapshot_disclaimer` (when `pack_status == "demo_snapshot"`), `slot_statuses` (when non-empty).
  - **Excluded internal fields:** `pack_status`, `legacy_overall_status_snapshot`, `legacy_readiness_score_snapshot`, finding `legacy_status_snapshot` / `legacy_penalty_snapshot`, `_reason_code`, `_raw_result`.
- **`redact_audit_result_dict()` (`src/docuready/report/redact.py`):**
  - Produces a deep-copied dictionary without mutating `AuditResult` or the input dict; sanitizes `message`, `remediation`, and `evidence[].file_name`, and masks `evidence[].raw_snippet` to `"[REDACTED EVIDENCE SNIPPET]"`.
- **Sidecar-to-Desktop Contract Mapping (`apps/desktop/src/shared/types.ts`):**
  - Removed phantom `RedactedAuditResult.documents` (the sidecar returns `documents` as a sibling of `audit` in `audit_packet`, never inside `audit`) and phantom `RedactedFinding.evidence_details`.
  - Replaced loose `string` unions with finite `Readiness`, `FindingStatus`, and `FindingSeverity` unions; added `readiness?`, `demo_snapshot_disclaimer?`, and `EvidenceProvenanceDTO.ocr_lang?`.
  - Added runtime guards `isRedactedAuditResult()` and `assertRedactedAuditResult()`, enforced in `SidecarManager.executeAudit()`, `SidecarManager.executeWorkflowScheme()`, `SidecarManager.replaceWorkflowDocument()`, and `ipc.ts` `report:export`.

---

## 4. JSON & Markdown Export Safety (`apps/desktop/src/main/ipc.ts`)

- `report:export` now strictly rejects any `format` other than `"json"` or `"markdown"`, validates `statusResponse.result` via `assertRedactedAuditResult()` before opening the save dialog or writing files, preserves cancellation handling (`{ ok: false, cancelled: true }`), and retains the offline clerical pre-flight disclaimer.

---

## 5. Verification Results

- **Python (`tests/test_a7_phase3_report_redaction.py` + `test_redaction_safe_logging.py` + A4–A7 + Loop 08–10):** `79 passed, 21 skipped in 97.21s` (21 local skips are Loop 09/10 packaged-artifact checks).
- **Desktop (`npm run lint:types`, `npm run test:fast`, `vite build`):** `0` TypeScript errors, `42 passed, 0 failed` in `33.94s` (including `a7_report_export_dto.test.ts` cross-layer sidecar test), Vite renderer built in `444ms`.
- **Remaining Limitations:** Live Electron `BrowserWindow` interactive UI click-through was not run locally; **A7 remains `IN PROGRESS`** until final integrated review across Phases 1–3.

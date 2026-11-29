# DEEPTIMAN A7 PHASE 3 — DTO HARDENING & EXACT PYTHON-TO-TYPESCRIPT CONTRACT REPORT

**Contributor:** Deeptiman (Lane A — Engineering)  
**Branch:** `Deeptiman`  
**Starting SHA:** `ece3ee7d7c4590ce97e340ce23bf6e0e87e7c61c`  
**Work Package:** `A7` (Phase 3 corrective hardening; **status remains `IN PROGRESS`**)  
**Date:** 2026-11-29 (IST)

---

## 1. Files Changed

- `apps/desktop/src/shared/types.ts`
- `apps/desktop/src/renderer/components/FindingPanel.tsx`
- `apps/desktop/src/main/ipc.ts`
- `apps/desktop/src/shared/evidence.ts`
- `apps/desktop/tests/a7_report_export_dto.test.ts`
- `DEEPTIMAN_A7_PHASE3_DTO_HARDENING_REPORT.md`
- `DEEPTIMAN_PROJECT_SCOPE.md`
- `DEEPTIMAN_DOCUREADY_INTEGRATION_ASSESSMENT.md`

*(Related integration file: `apps/desktop/src/renderer/main.tsx` consumes `RedactedAuditResult`; it was not modified in `8b7ff4d`.)*

---

## 2. Enum Mismatch Discovered & Corrected

- **Finding Status (`src/docuready/domain/enums.py::Status`):**
  - Canonical wire statuses emitted by `AuditResult.to_public_dict()` are strictly:
    `"FAIL" | "WARN" | "REVIEW" | "PASS" | "MISSING" | "NOT_APPLICABLE"`.
  - Removed legacy `"MANUAL_REVIEW"` from `CanonicalFindingStatus` / `FindingStatus` in `apps/desktop/src/shared/types.ts` and cleaned up dead `=== "MANUAL_REVIEW"` comparisons on `finding.status` in `FindingPanel.tsx`, `ipc.ts`, and `evidence.ts`.
- **Finding Severity (`src/docuready/domain/models.py::Severity`):**
  - Canonical severities are strictly:
    `"FATAL" | "CRITICAL" | "REVIEW" | "WARNING" | "INFO"`.
  - Removed `"MAJOR"` from `FindingSeverity` in `apps/desktop/src/shared/types.ts` and `SEVERITY_WEIGHTS` in `apps/desktop/src/shared/evidence.ts`.
- **MatchGrade (`src/docuready/domain/enums.py::MatchGrade`):**
  - Added exact union `"EXACT" | "COMPATIBLE" | "CONFLICT" | "AMBIGUOUS"`.

---

## 3. Runtime Guard Hardening (`isRedactedAuditResult` / `assertRedactedAuditResult`)

Gaps fixed in `apps/desktop/src/shared/types.ts`:
- **Required vs Conditional Top-Level Fields:** `readiness` is now required on `RedactedAuditResult` and validated to be a valid `Readiness` equal to `overall_status`; `summary_counts` is validated to contain non-negative integer counts for all 6 canonical `Status` keys; `execution_time_ms` (finite number), `timestamp` (string), `as_of` (string), `demo_snapshot_disclaimer` (`{ title: string, body: string }`), and `slot_statuses` are validated when present.
- **Boundary Isolation:** Explicitly rejects embedded `documents` property (returned separately by sidecar `audit_packet`) and internal-only fields (`pack_status`, `legacy_overall_status_snapshot`, `legacy_readiness_score_snapshot`, `legacy_status_snapshot`, `legacy_penalty_snapshot`).
- **Findings & Evidence Provenance:** Validates all required finding fields (`rule_id`, `rule_name`, `status`, `severity`, `penalty`, `field`, `documents_involved`, `message`, `evidence`, `remediation`, `statutory_reference`, `reason_code`) and optional `match_grade` against exact enums; validates `EvidenceProvenanceDTO` (`document_type`, `file_name`, `page_number: number | null`, `bounding_box: number[] | null`, `raw_snippet` equal to `""` or `"[REDACTED EVIDENCE SNIPPET]"`, `extracted_field`, `extraction_method`, `ocr_confidence: number | null`, optional `ocr_lang: string`).
- **Slot Status Summaries:** Validates all `SlotStatusSummary` fields (`slot_id`, `display_name`, `scheme_id`, `required`, `state` against 7 `SlotState` values, `satisfied`, `assigned_document`, `detected_type`, `duplicate_documents`, `reason_code`, `reason`, `needs_review`, `action_required`) with strict boolean and nullable checks.

---

## 4. Verification Results

- **Desktop Typecheck (`npm run lint:types`):** `0` errors.
- **Desktop Fast Suite (`npm run test:fast`):** **43 passed, 0 failed** (`74.12s`), including:
  - 6 legitimate DTO cases (minimal canonical, non-canonical with telemetry, demo disclaimer, valid slot statuses, empty evidence array, empty `raw_snippet`).
  - All 13 explicit negative DTO rejection cases (`MANUAL_REVIEW`, `MAJOR`, arbitrary severity, missing `readiness`, inconsistent `readiness`, missing/non-numeric `summary_counts`, embedded `documents`, malformed evidence, unredacted `raw_snippet`, invalid slot `state`, non-boolean slot fields, invalid nullable types, invalid `MatchGrade`).
  - Cross-layer `SidecarManager.executeAudit()` against `synthetic_data/pkt_01_clean` validated by `assertRedactedAuditResult()`.
- **Renderer Production Build (`npx vite build --config vite.renderer.config.ts`):** `built in 270ms`.
- **Remaining Limitations:** Live Electron `BrowserWindow` interactive click-through was not run locally; **A7 remains `IN PROGRESS`** until final integrated review.

# Engineering Guardrails — LAPHAR QW

> **Status:** mandatory project development rules · 15 December 2026  
> **Scope:** source code, user interface, calculations, exports, WhatsApp narratives, tests, and documentation.

## 1. Core invariant: observed ≠ required

The uploaded Posko Excel workbook is a **report of observed submissions**, not a complete authoritative schedule or per-unit obligation register.

- **Observed** means a subcode appears in the selected source data for a unit and period.
- **Not observed** means a subcode is absent relative to the *explicitly identified comparison set*.
- **Required / overdue / late / rejected** are different claims and MUST NOT be inferred from absence.
- No code may be added to a missing-report narrative solely because another organization reported it.
- Do not treat the 41-code QW catalogue as 41 daily obligations for every unit.
- Zero is a valid numeric observation; missing/invalid/unavailable values must remain distinct.

Any wording equivalent to “wajib”, “terlambat”, “menunggak”, “gagal”, “tidak melaksanakan”, or a compliance percentage REQUIRES independently verified obligation scope, reporting window, deadline and status rules.

## 2. Source authority and evidence

Priority for obligation classification: **official per-activity Posko schedule and explicit mandate**, then corroborating ANEV slot definitions, then reporting history (observations only). A program-level heading like “setiap hari” does NOT override the cadence of all child subcodes.

Maintain an evidence record with at least: `code`, `level` (Polda/Polres/Polsek), `responsible_role`, `cadence`, `period_start/end` or recurrence rule, `source`, `verified_on`, `confidence/status`. If any mandatory field is unknown, expose “perlu verifikasi”; do not invent defaults.

When credible sources conflict, preserve BOTH findings and mark **CONFLICT**. In particular, the ANEV `week` assignments for QW 4.1–4.3 and `stage` for QW 4.4 conflict with their presence on the Posko Harian tab; this does NOT establish whether their target is daily.

## 3. Cadence and window rules

- **Daily:** compare by `Tanggal kegiatan` and correct unit; use the actual acceptance and cutoff policy, not a fixed guessed 20:00 deadline.
- **Fixed weekday:** check only its assigned weekday, per correct level/role.
- **Flexible weekly:** one fulfilled reporting window is NOT seven daily deficits; establish the true week boundaries.
- **Monthly:** use Posko's explicit period, not necessarily calendar month. QW 1.14 has been seen with 7 Dec 2026–3 Jan 2027.
- **Fixed week of month:** distinguish QW 2.1 (week 1), QW 8.1 (week 3), QW 3.4 (week 4) from daily requirements.
- **Stage / event-driven:** no automatic daily deficit without explicit source.
- The presence of a code on a tab does not alone establish eligibility or mandatory reporting for *every* unit at that level.

Verified screenshot/ANEV working evidence (not a universal policy): QW 1.1/1.2 Mon, 1.4 Wed, 1.3 Thu, 1.5/1.6 Fri, 1.7 Sat, 1.8 Sun; QW 1.12/1.13 flexible weekly; QW 1.14 monthly. Direct screenshots classify certain child activities at Polres/Polsek differently; record those distinctions rather than silently overriding ANEV.

## 4. Source integrity / privacy

1. NEVER alter original workbook values, formulas, rows, units, or date fields.
2. Separate `Tanggal kegiatan` from `Tanggal lapor (WIB)`; do not silently merge dates or periods.
3. Preserve individual unit reports versus reports from its descendants.
4. Make comparison denominators explicit by level; one Polres's observed catalogue cannot be imposed on each Polsek.
5. Count distinct `ID laporan utama` separately from activity rows.
6. Distinguish `Tepat waktu`, `Tertolak`, unknown/missing status; verify whether rejected items count as fulfilled before any compliance claim.
7. Do not push raw operational reports, officer names, citizen details, uploaded XLSX, extracted content, or sensitive WhatsApp narratives to the PUBLIC repository.
8. Keep processing browser-side unless a documented, consented architecture change is approved. Do not add silent data uploads or third-party tracking.

## 5. WhatsApp narratives — protected interface

There are three distinct outputs: (1) schedule, (2) Satker Polda, (3) Polres/Polsek.

**Do not rewrite output (2) or (3)** without explicit operator request. Existing approved conventions:
- Polres enumeration `1.`, `2.`; Polsek prefix `- `.
- Codes in parentheses separated by spaces, meaning codes **not observed**, not codes already reported.
- Include “belum ada laporan sama sekali” only when the source verifies zero own reports in the selected scope.
- Keep the existing formal opening and closing. No engineering jargon, fake certainty, or presumed sanction in the output.
- An optional verification banner in the UI must NOT accidentally become part of copied WhatsApp text.

## 6. Change management / release gate

- Audit current behavior before editing. A documentation or cosmetic request must NOT modify `core.mjs`, `schedule.mjs`, or narrative-generation logic.
- Make the smallest change. Never rename headings, reformat approved narasi, remove features or overwrite documented decisions as a side effect.
- For logic changes, add synthetic tests for multiple levels, missing units, rejected status, calendar rollover, weekdays, monthly boundaries and source conflicts.
- Run `node --test`; check GitHub Actions, PWA asset versions and smoke-test on mobile before claiming production readiness.
- Do not claim a commit, deployment or successful test without tool evidence.
- Report **known limitations**, source provenance, and differences between **currently implemented** versus **planned** rules.
- Keep internal source data out of screenshots/test fixtures/commits.

## 7. Outstanding classification verification (15 Dec 2026)

Frequency not independently established from supplied per-card screenshots: **QW 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 8.4**.

Potential cadence conflict: **QW 4.1, 4.2, 4.3, 4.4**.

The implementation in `core.mjs` currently compares observed codes on selected date and level; it does NOT yet run authoritative weekly/monthly obligation-based compliance. `schedule.mjs` holds only an incomplete verified working schedule. **Neither should be represented as a fully audited obligation engine.**

## 8. Mandatory reviewer checklist

Before release answer YES with evidence to each applicable item:

- [ ] Source, level and date/period are shown to the user.
- [ ] Absence is not presented as obligation without an authoritative obligation mapping.
- [ ] No cross-date or cross-level leakage.
- [ ] Status/ID/zero semantics preserved.
- [ ] Screenshots and Excel not committed.
- [ ] Approved two unit narratives unchanged unless explicitly requested.
- [ ] New/changed logic covered by synthetic regression tests.
- [ ] Node tests, Actions and deployment separately verified.
- [ ] Documentation and handover reflect real implemented state.

If any required item is NO/UNKNOWN, the release must preserve an explicit limitation rather than assert compliance.


## 9. Posko schedule correction (18 Dec 2026)

Operator screenshot shows QW4 on agenda for 15–17 Dec and lists QW4.1–4.4 under Ka SPKT Polda. Operator confirms daily operational reminders: use Posko for QW 4.1–4.4 in the schedule narrative, while preserving historical ANEV slot conflict in the UI/evidence notes. This decision is scoped to reminders and does not infer mandatory frequency or eligibility for every unit, nor change compliance calculations.


## 10. Operator-supplied schedule reference (18 Dec 2026; supersedes earlier reminder classification)

Use the 41-code rule catalogue in schedule.mjs; QW4.1–4.4 and QW6.1–6.3 are event-driven, as are all QW2–QW8. Only QW1.9–1.11 daily; QW1.1–1.8 fixed weekly, QW1.12–1.13 flexible weekly, QW1.14 monthly. H+1 from activity date; don't invent cut-off clock or interpret thematic weeks as exclusive windows. Schedule rules do not establish unit eligibility or accepted-report compliance. No raw source PDF in public repo.


## 11. Daily reporting versus activity cadence (operator clarification, 18 Dec 2026)

QW2–QW8 are event-driven as activities, but daily reporting reminders include them; operator confirms NIHIL may be submitted if no activity occurred. This does not infer that a missing row is a NIHIL submission, that a unit performed or failed to perform an activity, or that a specific NIHIL cutoff applies. Preserve PDF H+1 for actual activities and the existing unit status analysis.

## 12. Full schedule checklist (operator request, 18 Dec 2026)

The web defaults to the verified schedule catalogue as a **verification checklist**, including codes not observed anywhere in the uploaded data. Fixed weekdays appear only for the selected activity date(s); daily reporting and flexible/monthly reminders appear in the checklist. Each unit is compared against its own observed codes. This is NOT a verified per-unit obligation register or periodic fulfilment assessment; the UI and narrative explicitly call for verification according to unit authority, source coverage and reporting period. The observed-only comparison remains selectable for filtered exports. Actual report counts, dates, source rows, roster, and observed code sets remain unchanged.

## 13. Excel-only unit comparison (operator correction, 18 Dec 2026)

Supersedes section 12 for web unit reminders and status output. The schedule tab remains based on the official catalogue; Polda/Polres/Polsek comparison is explicitly observed-only in the UI. The Polda reference set is the union of observed codes across the uploaded selected date scope, Polres and Polsek use their respective levels. Codes not observed in the comparator are not classified as missing. Keep the report counts, actual dates and user narrative exclusions intact. The internal schedule checklist is retained for testing but is not a selectable unit status mode in the web. No per-unit obligations or periodic compliance inferred.

## 14. Strict level isolation (operator correction, 18 Dec 2026)

Supersedes the Polda union rule in section 13. Comparator for each level must derive from its own level only. Never use a Polres or Polsek report to infer a missing Polda code. A single Polda aggregate entity in the workbook does not establish its complete obligation set: report observed codes and explicitly flag unknown missing-code coverage; do not infer compliance. A verified Polda/role-specific obligation register or historical scope is necessary for definitive missing-code identification.

## 15. Provisional Polda historical comparison (18 Dec 2026)

Operator requests useful Polda reminders despite only one aggregate Polda entity in current data. Use the independently observed Polda-level program codes from the operator's 12, 13 and 15 December Excel exports as a provisional reference, filtered by the schedule for the selected activity date; add Polda codes directly observed in the current upload. No Polres/Polsek codes are copied into the reference. This is not an official obligation matrix. The older Excel rows are not imported into current report counts, and only the aggregate activity-code catalogue is stored. Current missing lists are date-scope observations, not periodic fulfilment or overdue claims. Do not treat absent QW7 records as an official exemption. No historical source workbook, roles, names or raw rows are committed.

## 16. PDF export (21 Dec 2026)

Do not hardcode a sample report's dates, units, or missing codes. Export the selected analysis scope, all regions, and the current shared exclusions and hide-Polsek controls. Preserve distinct Polda, Polres and Polsek comparators; no cross-level inferred obligations. A completed Polres is only complete relative to its own selected comparison codes, not all descendants. No comparator or missing roster must not imply universal completeness. Show source time from Excel, not device time. Keep headings with rows where possible; wrap both columns and paginate without truncating units or codes. The PDF generator and font assets run in the client; do not transmit or commit user data, exports or private test fixtures.

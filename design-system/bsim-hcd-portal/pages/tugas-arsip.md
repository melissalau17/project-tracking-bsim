# Tugas arsip

Overrides Master only where this queue needs extra rules.

- Title, confirmation context, search, then stage tabs, then the work cards, then archive.
- Row primary is the stage action. Detail stays last. Tolak uses danger color and sits apart.
- Search has a visible label. SLA and archive status keep a text badge.
- Receive, dispatch, assign, PIC terima, forward, handoff, and PAID open `ConfirmDialog` that names the berkas, amount, and outcome. Cancel is focused. Escape closes.
- Reject reason starts unselected. Empty reject or reopen submit stays in the dialog with a focusable summary and field errors.
- A dirty reject or reopen dialog asks before discarding unsaved isian. Tetap di dialog is focused.
- Stage 2 unit keeps an existing unit if present, otherwise starts unselected. PIC starts unselected. Empty unit or PIC is reported on the card.
- Only the active row locks while a request runs. Other rows stay usable.
- Empty queue without data offers Muat ulang. Reset appears only after a filter or search is applied on a non-empty queue.
- Archive empty state explains that rejected letters appear after a reject.

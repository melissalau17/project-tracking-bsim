# Review FSG

Overrides Master only where this queue needs extra rules.

- Primary row action is Ajukan ke FSG or Tandai sudah cair. Kembalikan ke Tahap 9 uses danger styling and sits after the primary action.
- Hand off, return to Tahap 9, mark PAID, and Baiqcore commit open `ConfirmDialog` that names berkas, amount, and outcome.
- Import stays two-step. Pratinjau is the next action until preview succeeds. Terapkan impor stays hidden until then. Closing a filled import dialog asks before discarding the CSV.
- Empty queue without filters explains that no Tahap 10 berkas exist. Reset appears only after a filter is applied.
- Only the active row locks while a status request runs. Other rows stay usable.
- Status errors stay in `InlineAlert`. Success uses `.ui-toast`.
- Footer Kembali ke dashboard is a text link, not a primary button.

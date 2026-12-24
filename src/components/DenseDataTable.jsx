import React from "react";
import "../styles/primitives.css";

export function TableCell({ primary, caption, children }) {
  if (children) return children;
  return (
    <div className="ui-cell-stack">
      {primary != null ? <div className="ui-cell-primary">{primary}</div> : null}
      {caption ? <div className="ui-cell-caption">{caption}</div> : null}
    </div>
  );
}

export function Pagination({
  page = 1,
  pageCount = 1,
  onPageChange,
  previousLabel = "Sebelumnya",
  nextLabel = "Berikutnya",
}) {
  const safeCount = Math.max(1, pageCount);
  const safePage = Math.min(Math.max(1, page), safeCount);
  const pages = Array.from({ length: safeCount }, (_, index) => index + 1);

  return (
    <nav className="ui-pagination" aria-label="Navigasi halaman">
      <button
        type="button"
        className="ui-page-btn"
        disabled={safePage <= 1}
        onClick={() => onPageChange?.(safePage - 1)}
      >
        {previousLabel}
      </button>
      {pages.map((item) => (
        <button
          key={item}
          type="button"
          className={`ui-page-btn${item === safePage ? " is-active" : ""}`}
          aria-current={item === safePage ? "page" : undefined}
          onClick={() => onPageChange?.(item)}
        >
          {item}
        </button>
      ))}
      <button
        type="button"
        className="ui-page-btn"
        disabled={safePage >= safeCount}
        onClick={() => onPageChange?.(safePage + 1)}
      >
        {nextLabel}
      </button>
    </nav>
  );
}

/**
 * Dense table card with 2-line cells, selected-row mint tint, and a footer
 * that can host `Menampilkan X dari Y` plus Pagination.
 */
export default function DenseDataTable({
  columns = [],
  rows = [],
  getRowId = (row, index) => row.id ?? index,
  selectedId,
  onRowSelect,
  getRowClassName,
  summary,
  pagination,
  empty,
}) {
  return (
    <div className="ui-dense-table-card">
      <div className="ui-dense-table-scroll" tabIndex={0}>
        <table className="ui-dense-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} scope="col">
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={Math.max(columns.length, 1)}>{empty || "Belum ada data."}</td>
              </tr>
            ) : (
              rows.map((row, index) => {
                const rowId = getRowId(row, index);
                const selected = selectedId != null && String(selectedId) === String(rowId);
                const extraClass = getRowClassName?.(row, index);
                const rowClass = [selected ? "is-selected" : "", extraClass || ""]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <tr
                    key={rowId}
                    className={rowClass || undefined}
                    onClick={onRowSelect ? () => onRowSelect(rowId, row) : undefined}
                  >
                    {columns.map((column) => (
                      <td key={column.key}>
                        {column.render
                          ? column.render(row, index)
                          : row[column.key]}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {summary || pagination ? (
        <div className="ui-table-footer">
          {summary ? <div className="ui-table-footer-summary">{summary}</div> : <span />}
          {pagination}
        </div>
      ) : null}
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [5, 10, 15, 25],
}) {
  const totalPages = Math.max(1, Math.ceil((totalItems || 0) / (pageSize || 1)))
  const safePage = Math.min(Math.max(1, page || 1), totalPages)

  const canPrev = safePage > 1
  const canNext = safePage < totalPages

  return (
    <div className="pagination">
      <div className="pagination-left">
        <button
          type="button"
          className="btn small"
          onClick={() => onPageChange(1)}
          disabled={!canPrev}
        >
          «
        </button>
        <button
          type="button"
          className="btn small"
          onClick={() => onPageChange(safePage - 1)}
          disabled={!canPrev}
        >
          Anterior
        </button>
        <span className="muted small">
          Página <strong>{safePage}</strong> de <strong>{totalPages}</strong>
        </span>
        <button
          type="button"
          className="btn small"
          onClick={() => onPageChange(safePage + 1)}
          disabled={!canNext}
        >
          Siguiente
        </button>
        <button
          type="button"
          className="btn small"
          onClick={() => onPageChange(totalPages)}
          disabled={!canNext}
        >
          »
        </button>
      </div>

      <div className="pagination-right">
        <label className="muted small">
          Filas:
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            style={{ marginLeft: 8 }}
          >
            {pageSizeOptions.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <span className="muted small" style={{ marginLeft: 12 }}>
          Total: <strong>{totalItems || 0}</strong>
        </span>
      </div>
    </div>
  )
}


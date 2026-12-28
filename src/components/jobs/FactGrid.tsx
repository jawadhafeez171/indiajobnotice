import React from "react";

/**
 * A small grid inside a section of the job page (29 Dec, owner's choice): posts, exam pattern, physical standards.
 * The first column names the row and stays put when the grid scrolls sideways on a phone. Numbers are right-aligned.
 * A column marked `phone: false` is not shown on phones (its content is given another way there).
 */
export type GridCol = { head: string; num?: boolean; phone?: boolean; min?: string };
export type GridRow = {
  key: string;
  cells: React.ReactNode[];
  /** a heading across the grid ("Government", "Paper I") instead of cells */
  sub?: React.ReactNode;
  /** extra attributes for the <tr>: data-more / data-fold / id, so "Show all" and phone folds reach it */
  attrs?: Record<string, unknown>;
  /** phones only: a line across the grid under the row (what a column hidden on phones holds) */
  note?: React.ReactNode;
};

/** the note row folds with its row: same data attributes, no id (ids are the row's own) */
const noteAttrs = (a?: Record<string, unknown>) => { const rest = { ...a }; delete rest.id; return rest; };

const dash = <span className="text-faint">–</span>;
const filled = (c: React.ReactNode) => c !== null && c !== undefined && c !== "" && c !== false;

export function FactGrid({ cols, rows, total, swipe = false }: { cols: GridCol[]; rows: GridRow[]; total?: React.ReactNode[]; swipe?: boolean }) {
  const phoneOff = (c: GridCol) => (c.phone === false ? "max-sm:hidden" : "");
  const cell = (c: GridCol, i: number) =>
    i === 0
      ? "sticky left-0 z-10 bg-surface py-2 pr-3 max-sm:pr-2 text-left align-top shadow-[1px_0_0_rgb(var(--c-line))]"
      : `py-2 px-2 max-sm:px-1.5 align-top ${c.num ? "text-right tabular-nums whitespace-nowrap" : "text-left"} ${phoneOff(c)}`;
  return (
    <div>
      {swipe && <p className="mb-2 text-[13px] text-muted sm:hidden">Swipe the table sideways for every column.</p>}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-[12px] font-semibold text-muted align-bottom">
              {cols.map((c, i) => (
                <th key={i} scope="col" className={`${i === 0 ? "sticky left-0 z-10 bg-surface pr-3 text-left" : `px-2 ${c.num ? "text-right" : "text-left"} ${phoneOff(c)}`} py-2`}>{c.head}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line-soft">
            {rows.map((r) => r.sub ? (
              <tr key={r.key} {...r.attrs}>
                <th colSpan={cols.length} scope="colgroup" className="bg-subtle px-2 py-1.5 text-left text-[13px] font-bold text-ink">{r.sub}</th>
              </tr>
            ) : (
              <React.Fragment key={r.key}>
              <tr {...r.attrs} className={r.note ? "max-sm:[&>*]:pb-1" : ""}>
                {cols.map((c, i) => i === 0 ? (
                  <th key={i} scope="row" lang="en" className={`${cell(c, i)} font-medium text-ink ${c.min || "min-w-[8.5rem]"} hyphens-auto`}>{r.cells[i]}</th>
                ) : (
                  <td key={i} className={`${cell(c, i)} text-ink ${c.min || ""}`}>{filled(r.cells[i]) ? r.cells[i] : dash}</td>
                ))}
              </tr>
              {r.note && (
                <tr {...noteAttrs(r.attrs)} className="sm:hidden !border-t-0">
                  <td colSpan={cols.length} className="pb-2 pt-0 text-[13px] leading-snug text-ink-2">{r.note}</td>
                </tr>
              )}
              </React.Fragment>
            ))}
          </tbody>
          {total && (
            <tfoot>
              <tr className="border-t-2 border-line">
                {cols.map((c, i) => i === 0 ? (
                  <th key={i} scope="row" className={`${cell(c, i)} font-bold text-ink`}>{total[0]}</th>
                ) : (
                  <td key={i} className={`${cell(c, i)} font-bold text-ink`}>{filled(total[i]) ? total[i] : null}</td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

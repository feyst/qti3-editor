/**
 * The column heads of a table of numbers and choices in Properties ("At most", "At least"): a row of
 * numbers without a head does not say what it is for. The inputs keep their longer names for a screen
 * reader (`aria-label`); the first cell is the name of the row, so its head is empty.
 */
export function ItemsHead({
  columns,
  named = true,
  trailing = false,
}: {
  columns: readonly string[];
  /** The first cell is the name of the row (default); a table of points has none. */
  named?: boolean;
  /** A last column of buttons, without a head. */
  trailing?: boolean;
}) {
  return (
    <thead>
      <tr>
        {named ? <td /> : null}
        {columns.map((c) => (
          <th key={c} scope="col">
            {c}
          </th>
        ))}
        {trailing ? <td /> : null}
      </tr>
    </thead>
  );
}

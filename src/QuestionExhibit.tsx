import type { Exhibit } from "./course/model";

function DataTable({
  caption,
  columns,
  rows,
}: Extract<Exhibit, { columns: string[] }>) {
  return (
    <div className="exhibit-scroll">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((label) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, ...cells]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {cells.map((cell, index) => (
                <td key={index}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function QuestionExhibit({ exhibit }: { exhibit: Exhibit }) {
  if ("columns" in exhibit) return <DataTable {...exhibit} />;
  const { caption, xLabel, yLabel, x, series } = exhibit;
  const largest = Math.max(...series.flatMap((line) => line.values));
  const scale = largest <= 1 ? 1 : Math.ceil(largest / 4) * 4;
  const plotX = (value: number) =>
    46 + (260 * (value - x[0])) / (x[x.length - 1] - x[0]);
  const plotY = (value: number) => 166 - (135 * value) / scale;
  return (
    <figure className="quiz-exhibit">
      <figcaption>{caption}</figcaption>
      <svg
        viewBox="0 0 322 207"
        role="img"
        aria-label={
          caption + ": " + yLabel + " by " + xLabel + ". Data table follows."
        }
      >
        <text x="46" y="18">
          {yLabel}
        </text>
        {[0, 1, 2, 3, 4].map((quarter) => {
          const value = (scale * quarter) / 4;
          return (
            <g key={quarter}>
              <line
                x1="46"
                x2="306"
                y1={plotY(value)}
                y2={plotY(value)}
                className="plot-grid"
              />
              <text x="40" y={plotY(value) + 4} textAnchor="end">
                {value}
              </text>
            </g>
          );
        })}
        {x.map((value) => (
          <text key={value} x={plotX(value)} y="184" textAnchor="middle">
            {value}
          </text>
        ))}
        <text x="176" y="203" textAnchor="middle">
          {xLabel}
        </text>
        {series.map(({ label, values }, index) => (
          <g key={label} className={"plot-line plot-line-" + index}>
            <polyline
              points={values
                .map((value, i) => plotX(x[i]) + "," + plotY(value))
                .join(" ")}
            />
            {values.map((value, i) => (
              <circle key={x[i]} cx={plotX(x[i])} cy={plotY(value)} r="3" />
            ))}
          </g>
        ))}
      </svg>
      <ul className="plot-legend">
        {series.map(({ label }, index) => (
          <li key={label} className={"plot-line-" + index}>
            {label}
          </li>
        ))}
      </ul>
      <details>
        <summary>View graph data</summary>
        <DataTable
          caption={yLabel + " by " + xLabel}
          columns={[xLabel, ...series.map((line) => line.label)]}
          rows={x.map((value, i) => [
            String(value),
            ...series.map((line) => String(line.values[i])),
          ])}
        />
      </details>
    </figure>
  );
}

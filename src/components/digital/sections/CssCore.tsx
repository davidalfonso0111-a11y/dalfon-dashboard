/** Kern in CSS voor toestellen zonder WebGL (met WebGL staat de echte 3D-kern op deze plek). */
export function CssCore() {
  return (
    <div aria-hidden="true" className="dd-css-core pointer-events-none absolute left-1/2 top-[27%] -translate-x-1/2 -translate-y-1/2 lg:left-[70%] lg:top-1/2">
      <span className="dd-css-core-ring" />
      <span className="dd-css-core-ring" />
      <span className="dd-css-core-ring" />
    </div>
  );
}

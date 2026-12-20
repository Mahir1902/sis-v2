const ROWS = Array.from({ length: 60 }, (_, i) => `Row ${i + 1}`);

/** A page taller than the screen with a save bar like the attendance page's. */
export default function ShellFixturePage() {
  return (
    <div className="space-y-2">
      <h1 className="text-xl font-semibold">Shell fixture</h1>
      {ROWS.map((row) => (
        <p key={row} className="rounded border bg-white p-3">
          {row}
        </p>
      ))}
      <div
        data-testid="save-bar"
        className="sticky -bottom-6 -mx-6 border-t bg-white px-6 py-3"
      >
        Save bar
      </div>
    </div>
  );
}

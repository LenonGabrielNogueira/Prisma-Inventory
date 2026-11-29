export function ProgressoInventario({
  feitas,
  total,
  rotulo = "Linhas processadas",
}: {
  feitas: number;
  total: number;
  rotulo?: string;
}) {
  return (
    <div className="space-y-1 text-sm">
      <p>
        {rotulo}:{" "}
        <strong>
          {feitas}/{total}
        </strong>
      </p>
      <progress
        aria-label={rotulo}
        className="h-2 w-full accent-emerald-700"
        value={feitas}
        max={Math.max(1, total)}
      />
    </div>
  );
}

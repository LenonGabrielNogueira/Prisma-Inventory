import type { estoqueEntreUnidades } from "@/server/services/estoque-unidades";

type Estoque = Awaited<ReturnType<typeof estoqueEntreUnidades>>;
export function EstoqueOutrasUnidades({
  estoques,
  unidadeId,
  medida,
}: {
  estoques: Estoque;
  unidadeId: string;
  medida: string;
}) {
  const outras = estoques.filter((u) => u.id !== unidadeId);
  const atual = estoques.find((u) => u.id === unidadeId);
  const quantidade = (valor: string) => `${valor.replace(".", ",")} ${medida}`;
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <h2 className="text-lg font-bold">Estoque nas outras unidades</h2>
      {atual && (
        <p>Em trânsito para esta unidade · {quantidade(atual.emTransito)}</p>
      )}
      {!outras.length && (
        <p className="text-sm text-slate-600">Nenhuma outra unidade ativa.</p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {outras.map((u) => (
          <li key={u.id} className="rounded-lg border p-3">
            <h3 className="font-semibold">{u.nome}</h3>
            <p>Saldo total · {quantidade(u.total)}</p>
            <p>Em trânsito · {quantidade(u.emTransito)}</p>
            {u.posicoes.length > 0 && (
              <ul className="mt-2 text-sm text-slate-600">
                {u.posicoes.map((p) => (
                  <li key={p.codigo}>
                    {p.codigo} · {quantidade(p.quantidade)}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

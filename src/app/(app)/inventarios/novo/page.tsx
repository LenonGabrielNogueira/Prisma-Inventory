import Link from "next/link";
import { notFound } from "next/navigation";
import { InventarioForm } from "@/components/inventarios/inventario-form";
import { getContexto } from "@/server/contexto";
import { getUnidadeAtual } from "@/server/unidade-atual";
import { obterEscoposInventario } from "@/server/services/inventarios";
import { EstadoVazio } from "@/components/comum/estado-vazio";

import { listarItensProgramacao } from "@/server/services/programacoes";

export default async function NovoInventario() {
  const c = await getContexto();
  if (c.papel === "ESTOQUISTA") notFound();
  const unidade = await getUnidadeAtual(c);
  if (!unidade)
    return (
      <EstadoVazio texto="Selecione uma unidade ativa para criar um inventário." />
    );
  const [opcoes, itens] = await Promise.all([
    obterEscoposInventario(unidade),
    listarItensProgramacao(unidade, false),
  ]);
  return (
    <>
      <Link
        href="/inventarios"
        className="inline-flex min-h-11 items-center text-emerald-800"
      >
        ← Inventários
      </Link>
      <div className="titulo">
        <h1>Novo inventário</h1>
      </div>
      <InventarioForm {...opcoes} itens={itens} />
    </>
  );
}

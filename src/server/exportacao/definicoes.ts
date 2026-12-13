import { AppError, NaoEncontrado } from "@/lib/erros";
import { nomesEscopo, nomesInventario } from "@/lib/inventario-rotulos";
import { nomesMovimentacao } from "@/lib/movimentacao-regras";
import { filtrosSchema } from "@/lib/validacao/item";
import {
  filtrosEstoqueSchema,
  filtrosInventarioSchema,
  filtrosMovimentacao,
  filtrosProgramacaoSchema,
  type ParametrosLista,
} from "@/lib/validacao/filtros-listas";
import { nomesRecorrencia } from "@/lib/validacao/programacao";
import {
  filtrosTransferenciaSchema,
  nomesStatusTransferencia,
} from "@/lib/validacao/transferencia";
import { exigirPapel } from "@/server/permissoes";
import { listarCategorias } from "@/server/services/categorias";
import { listarInventarios } from "@/server/services/inventarios";
import { listarItens } from "@/server/services/itens";
import {
  arvoreLocalizacoes,
  type NoLocalizacao,
} from "@/server/services/localizacoes";
import { listarMotivosQuebra } from "@/server/services/motivos-quebra";
import { listarMovimentacoes } from "@/server/services/movimentacoes";
import { listarProgramacoes } from "@/server/services/programacoes";
import { listarEstoque } from "@/server/services/saldos";
import { listarTransferencias } from "@/server/services/transferencias";
import { listarUnidades } from "@/server/services/unidades";
import type { Contexto, ContextoUnidade } from "@/types";
import { formatarCelula, type Celula } from "./csv";
import { rotuloUsuario } from "@/lib/usuario-rotulos";

type Consulta = {
  contexto: Contexto;
  unidade: ContextoUnidade | null;
  query: ParametrosLista;
  limite: number;
};
type Resultado = { linhas: Celula[][]; filtros?: string };
type Definicao = {
  titulo: string;
  porUnidade: boolean;
  colunas: readonly string[];
  consultar: (entrada: Consulta) => Promise<Resultado>;
};

function unidade(entrada: Consulta) {
  if (
    !entrada.unidade ||
    entrada.unidade.empresaId !== entrada.contexto.empresaId
  )
    throw new NaoEncontrado("Selecione uma unidade ativa para exportar.");
  return entrada.unidade;
}

function filtros(...valores: (string | undefined | false)[]) {
  return valores.filter(Boolean).join(" · ") || "Sem filtros";
}

const rotulosLocalizacao = {
  SECAO: "Seção",
  MODULO: "Módulo",
  PRATELEIRA: "Prateleira",
  POSICAO: "Posição",
};
function* linhasLocalizacoes(nos: NoLocalizacao[]): Generator<Celula[]> {
  for (const no of nos) {
    yield [no.codigo, no.nome, rotulosLocalizacao[no.tipo], no.quantidade];
    yield* linhasLocalizacoes(no.filhos);
  }
}

export const definicoesExportacao = {
  itens: {
    titulo: "Itens",
    porUnidade: false,
    colunas: ["Código", "Item", "Categoria", "Unidade", "Situação"],
    async consultar({ contexto, query, limite }) {
      const resultado = filtrosSchema.safeParse(query);
      if (!resultado.success) throw new AppError("Filtros de itens inválidos.");
      const f = resultado.data;
      const { itens } = await listarItens(
        contexto,
        { ...f, pagina: 1 },
        limite,
      );
      return {
        linhas: itens.map((i) => [
          i.codigoInterno,
          i.nome,
          i.categoria?.nome ?? "Sem categoria",
          i.unidadeMedida,
          i.ativo ? "Ativo" : "Inativo",
        ]),
        filtros: filtros(
          f.q && `Busca ${f.q}`,
          f.categoriaId &&
            `Categoria ${itens[0]?.categoria?.nome ?? f.categoriaId}`,
          f.altoValor && `Alto valor ${f.altoValor}`,
          f.ordem === "data" ? "Ordem por data" : "Ordem por nome",
        ),
      };
    },
  },
  categorias: {
    titulo: "Categorias",
    porUnidade: false,
    colunas: ["Nome", "Descrição"],
    async consultar({ contexto, limite }) {
      return {
        linhas: (await listarCategorias(contexto, limite)).map((c) => [
          c.nome,
          c.descricao,
        ]),
      };
    },
  },
  estoque: {
    titulo: "Estoque",
    porUnidade: true,
    colunas: ["Código", "Item", "Saldo total", "Unidade"],
    async consultar(entrada) {
      const f = filtrosEstoqueSchema.parse(entrada.query);
      const itens = await listarEstoque(unidade(entrada), f, {
        limite: entrada.limite,
      });
      return {
        linhas: itens.map((i) => [
          i.codigoInterno,
          i.nome,
          i.total,
          i.unidadeMedida,
        ]),
        filtros: filtros(
          f.categoriaId && `Categoria ${f.categoriaId}`,
          f.comSaldo && "Apenas com saldo",
        ),
      };
    },
  },
  movimentacoes: {
    titulo: "Movimentações",
    porUnidade: true,
    colunas: [
      "Data",
      "Tipo",
      "Código",
      "Item",
      "Quantidade",
      "Unidade",
      "Origem",
      "Destino",
      "Saldo após",
      "Usuário",
      "Motivo",
      "Inventário",
    ],
    async consultar(entrada) {
      const f = filtrosMovimentacao(entrada.query);
      const { movimentacoes } = await listarMovimentacoes(
        unidade(entrada),
        { ...f, pagina: 1 },
        entrada.limite,
      );
      return {
        linhas: movimentacoes.map((m) => {
          const origem = m.saldoOrigemApos !== null;
          const destino = m.saldoDestinoApos !== null;
          const saldo = [
            origem && `Origem ${formatarCelula(m.saldoOrigemApos)}`,
            destino && `Destino ${formatarCelula(m.saldoDestinoApos)}`,
          ]
            .filter(Boolean)
            .join(" · ");
          return [
            m.criadoEm,
            nomesMovimentacao[m.tipo],
            m.item.codigoInterno,
            m.item.nome,
            origem && !destino ? m.quantidade.negated() : m.quantidade,
            m.item.unidadeMedida,
            origem ? (m.posicaoOrigem?.codigo ?? "Sem posição") : null,
            destino ? (m.posicaoDestino?.codigo ?? "Sem posição") : null,
            saldo,
            rotuloUsuario(m.usuario),
            m.motivoQuebra?.nome,
            m.inventario?.codigo,
          ];
        }),
        filtros: filtros(
          f.tipo && nomesMovimentacao[f.tipo],
          f.inicio && `De ${formatarCelula(f.inicio).slice(0, 10)}`,
          f.fim &&
            `Até ${formatarCelula(new Date(+f.fim - 86400000)).slice(0, 10)}`,
          f.itemId && `Item ${movimentacoes[0]?.item.nome ?? f.itemId}`,
          f.usuarioId &&
            `Usuário ${movimentacoes[0]?.usuario.nome ?? f.usuarioId}`,
          f.inventarioId &&
            `Inventário ${movimentacoes[0]?.inventario?.codigo ?? f.inventarioId}`,
          f.posicaoId === null
            ? "Sem posição"
            : f.posicaoId && `Posição ${f.posicaoId}`,
        ),
      };
    },
  },
  inventarios: {
    titulo: "Inventários",
    porUnidade: true,
    colunas: [
      "Código",
      "Nome",
      "Automático",
      "Escopo",
      "Status",
      "Rodada",
      "Processadas",
      "Total de linhas",
    ],
    async consultar(entrada) {
      const { status } = filtrosInventarioSchema.parse(entrada.query);
      const { inventarios } = await listarInventarios(
        unidade(entrada),
        status,
        1,
        entrada.limite,
      );
      return {
        linhas: inventarios.map((i) => [
          i.codigo,
          i.nome,
          i.automatico ? "Sim" : "Não",
          nomesEscopo[i.escopo],
          nomesInventario[i.status],
          i.rodadaAtual,
          i.processadas,
          i.total,
        ]),
        filtros: filtros(status && nomesInventario[status]),
      };
    },
  },
  programacoes: {
    titulo: "Programações",
    porUnidade: true,
    colunas: [
      "Nome",
      "Escopo",
      "Recorrência",
      "Próxima execução",
      "Situação",
      "Última execução",
    ],
    async consultar(entrada) {
      const { tipo } = filtrosProgramacaoSchema.parse(entrada.query);
      const programacoes = await listarProgramacoes(
        unidade(entrada),
        tipo,
        entrada.limite,
      );
      return {
        linhas: programacoes.map((p) => [
          p.nome,
          p.categoria?.nome ?? p.secao?.nome ?? nomesEscopo[p.escopo],
          nomesRecorrencia[p.recorrencia],
          p.ativa ? p.proximaExecucao : null,
          p.ativa ? "Ativa" : "Pausada",
          p.ultimaExecucaoEm,
        ]),
        filtros: tipo === "ROTATIVO" ? "Rotativos cíclicos" : "Programados",
      };
    },
  },
  transferencias: {
    titulo: "Transferências",
    porUnidade: true,
    colunas: ["Código", "Origem", "Destino", "Status", "Enviada em", "Itens"],
    async consultar(entrada) {
      const f = filtrosTransferenciaSchema.parse(entrada.query);
      const { transferencias } = await listarTransferencias(
        unidade(entrada),
        { ...f, pagina: 1 },
        entrada.limite,
      );
      const abas = {
        receber: "A receber",
        enviadas: "Enviadas",
        todas: "Todas",
      };
      return {
        linhas: transferencias.map((t) => [
          t.codigo,
          t.unidadeOrigem.nome,
          t.unidadeDestino.nome,
          nomesStatusTransferencia[t.status],
          t.enviadoEm,
          t._count.itens,
        ]),
        filtros: filtros(
          abas[f.aba],
          f.aba !== "receber" && f.status && nomesStatusTransferencia[f.status],
        ),
      };
    },
  },
  localizacoes: {
    titulo: "Localizações",
    porUnidade: true,
    colunas: ["Código", "Nome", "Tipo", "Quantidade de filhos"],
    async consultar(entrada) {
      const arvore = await arvoreLocalizacoes(unidade(entrada), entrada.limite);
      const linhas: Celula[][] = [];
      for (const linha of linhasLocalizacoes(arvore)) {
        linhas.push(linha);
        if (linhas.length >= entrada.limite) break;
      }
      return { linhas };
    },
  },
  unidades: {
    titulo: "Unidades",
    porUnidade: false,
    colunas: ["Nome", "CNPJ", "Situação"],
    async consultar({ contexto, limite }) {
      return {
        linhas: (await listarUnidades(contexto, limite)).map((u) => [
          u.nome,
          u.cnpj,
          u.ativa ? "Ativa" : "Desativada",
        ]),
      };
    },
  },
  "motivos-quebra": {
    titulo: "Motivos de quebra",
    porUnidade: false,
    colunas: ["Nome", "Descrição", "Situação"],
    async consultar({ contexto, limite }) {
      exigirPapel(contexto);
      return {
        linhas: (await listarMotivosQuebra(contexto, false, limite)).map(
          (m) => [m.nome, m.descricao, m.ativo ? "Ativo" : "Inativo"],
        ),
      };
    },
  },
} satisfies Record<string, Definicao>;

export type RecursoExportacao = keyof typeof definicoesExportacao;
export type FormatoExportacao = "pdf" | "csv";

export function ehRecursoExportacao(
  recurso: string,
): recurso is RecursoExportacao {
  return Object.hasOwn(definicoesExportacao, recurso);
}

export async function dadosExportacao(
  recurso: RecursoExportacao,
  formato: FormatoExportacao,
  entrada: Omit<Consulta, "limite">,
) {
  exigirPapel(entrada.contexto, ["ADMIN", "GERENTE", "ESTOQUISTA"]);
  const limite = formato === "csv" ? 20000 : 2000;
  const definicao = definicoesExportacao[recurso];
  const resultado: Resultado = await definicao.consultar({
    ...entrada,
    limite: limite + 1,
  });
  if (resultado.linhas.length > limite)
    throw new AppError(
      `A exportação em ${formato.toUpperCase()} permite até ${limite.toLocaleString("pt-BR")} linhas. Refine os filtros.`,
    );
  return { ...resultado, colunas: definicao.colunas, titulo: definicao.titulo };
}

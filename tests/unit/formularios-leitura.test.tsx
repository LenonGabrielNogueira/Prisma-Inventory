import type { ComponentProps, KeyboardEvent, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LeitorCamera } from "@/components/escanear/leitor-camera";
import {
  ContagemDialog,
  type LinhaContagem,
} from "@/components/inventarios/contagem-dialog";
import { ContagemLista } from "@/components/inventarios/contagem-lista";
import { ItemExtraDialog } from "@/components/inventarios/item-extra-dialog";
import { MovimentacaoForm } from "@/components/movimentacoes/movimentacao-form";
import { TransferenciaForm } from "@/components/transferencias/transferencia-form";

const { campo } = vi.hoisted(() => ({
  campo: vi.fn<(props: ComponentProps<"input">) => void>(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next-intl", async (original) => ({ ...(await original<typeof import("next-intl")>()), useLocale: () => "pt-BR" }));
vi.mock("@/app/(app)/inventarios/actions", () => ({
  lerQrContagem: vi.fn(),
  procurarItemCego: vi.fn(),
  salvarContagem: vi.fn(),
  salvarItemExtra: vi.fn(),
}));
vi.mock("@/app/(app)/movimentacoes/actions", () => ({
  consultarSaldo: vi.fn(),
  lerPosicao: vi.fn(),
  registrar: vi.fn(),
}));
vi.mock("@/app/(app)/transferencias/actions", () => ({ enviar: vi.fn() }));
vi.mock("@/components/ui/input", async (original) => {
  const { Input } = await original<typeof import("@/components/ui/input")>();
  return {
    Input: (props: ComponentProps<"input">) => {
      campo(props);
      return <Input {...props} />;
    },
  };
});
// O portal do diálogo só monta no navegador. Aqui a marcação interna é renderizada diretamente.
vi.mock("@/components/inventarios/dialogo-inventario", () => ({
  DialogoInventario: ({
    gatilho,
    children,
  }: {
    gatilho?: ReactNode;
    children: ReactNode;
  }) => (
    <section>
      {gatilho}
      {children}
    </section>
  ),
}));

const origem = { id: "origem", nome: "Origem" };
const posicoes = [{ id: "posicao", codigo: "A-01" }];
const item = {
  id: "item",
  nome: "Parafuso",
  codigoInterno: "123",
  unidadeMedida: "UN",
};
const linha: LinhaContagem = {
  id: "linha",
  origem: "ESPERADA",
  status: "PENDENTE",
  posicaoId: "posicao",
  posicao: posicoes[0],
  item: { ...item, codigosBarras: [] },
  quantidadeMinha: "1",
};
const inventario = { id: "inventario", rodada: 1 };
const mov = {
  tipoInicial: "ENTRADA",
  tipos: ["ENTRADA"],
  unidadeId: origem.id,
  posicaoInicial: null,
  posicoes,
  motivos: [],
  habilitarFotos: false,
} satisfies Omit<ComponentProps<typeof MovimentacaoForm>, "itemInicial">;
const extra = {
  ...inventario,
  unidadeId: origem.id,
  posicoes,
  exigePosicao: false,
  aoAbrir: () => {},
};

beforeEach(() => {
  campo.mockClear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function verificarFormularios(html: string, total: number) {
  let aberto = false;
  let formularios = 0;
  for (const [tag] of html.matchAll(/<\/?form\b[^>]*>|<button\b[^>]*>/g)) {
    if (tag.startsWith("<form")) {
      expect(aberto, "formulário aninhado").toBe(false);
      aberto = true;
      formularios++;
    } else if (tag.startsWith("</form")) {
      aberto = false;
    } else if (aberto) {
      expect(tag).toMatch(/\btype="(?:button|submit)"/);
    }
  }
  expect(aberto).toBe(false);
  expect(formularios).toBe(total);
}

function eventoTecla(key = "Enter", valor = "", isComposing = false) {
  const preventDefault = vi.fn();
  const stopPropagation = vi.fn();
  const evento = {
    key,
    currentTarget: { value: valor },
    nativeEvent: { isComposing },
    preventDefault,
    stopPropagation,
  };
  return {
    evento: evento as unknown as KeyboardEvent<HTMLInputElement>,
    preventDefault,
    stopPropagation,
  };
}

function verificarTeclasAuxiliares(total: number) {
  const auxiliares = campo.mock.calls.flatMap(([props]) =>
    props.onKeyDown ? [props.onKeyDown] : [],
  );
  expect(auxiliares).toHaveLength(total);
  for (const onKeyDown of auxiliares) {
    const enter = eventoTecla();
    onKeyDown(enter.evento);
    expect(enter.preventDefault).toHaveBeenCalledOnce();
    expect(enter.stopPropagation).toHaveBeenCalledOnce();
    const espaco = eventoTecla(" ");
    onKeyDown(espaco.evento);
    expect(espaco.preventDefault).not.toHaveBeenCalled();
  }
}

it("renderiza a transferência com os dois leitores dentro de um único formulário", () => {
  const html = renderToStaticMarkup(
    <TransferenciaForm
      origem={origem}
      destinos={[{ id: "destino", nome: "Destino" }]}
      posicoes={posicoes}
    />,
  );
  expect(html).toContain("Buscar item");
  expect(html).toContain("Posição de origem");
  expect(html.match(/Digitar ou colar código/g)).toHaveLength(2);
  verificarFormularios(html, 1);
  verificarTeclasAuxiliares(4);
});

it.each([null, item])(
  "renderiza cada etapa de seleção da movimentação sem formulário aninhado",
  (itemInicial) => {
    const html = renderToStaticMarkup(
      <form>
        <MovimentacaoForm {...mov} itemInicial={itemInicial} />
      </form>,
    );
    expect(html).toContain("Digitar ou colar código");
    verificarFormularios(html, 1);
    verificarTeclasAuxiliares(2);
  },
);

it("renderiza os formulários de contagem e item encontrado com botões explícitos", () => {
  verificarFormularios(
    renderToStaticMarkup(
      <ContagemDialog {...inventario} linha={linha} fechar={() => {}} />,
    ),
    1,
  );
  const html = renderToStaticMarkup(<ItemExtraDialog {...extra} />);
  expect(html.match(/Digitar ou colar código/g)).toHaveLength(2);
  verificarFormularios(html, 1);
  verificarTeclasAuxiliares(4);
});

it("intercepta Enter na busca da rodada de contagem", () => {
  const { id, rodada, unidadeId, posicoes, exigePosicao } = extra;
  const html = renderToStaticMarkup(
    <ContagemLista
      {...{ id, rodada, unidadeId, posicoes, exigePosicao }}
      linhas={[linha]}
    />,
  );
  expect(html).toContain("Buscar na rodada");
  verificarFormularios(html, 1);
  verificarTeclasAuxiliares(5);
});

it("aplica o código manual com Enter sem submeter um formulário", () => {
  const aoLer = vi.fn().mockResolvedValue(undefined);
  const html = renderToStaticMarkup(<LeitorCamera aoLer={aoLer} />);
  verificarFormularios(html, 0);
  expect(html).toMatch(
    /<button\b[^>]*type="button"[^>]*>Usar código<\/button>/,
  );
  const onKeyDown = campo.mock.calls[0][0].onKeyDown!;
  const composicao = eventoTecla("Enter", "123", true);
  onKeyDown(composicao.evento);
  expect(composicao.preventDefault).toHaveBeenCalledOnce();
  expect(aoLer).not.toHaveBeenCalled();

  vi.stubGlobal("window", { location: { origin: "http://localhost" } });
  const enter = eventoTecla("Enter", "123");
  onKeyDown(enter.evento);
  expect(enter.preventDefault).toHaveBeenCalledOnce();
  expect(enter.stopPropagation).toHaveBeenCalledOnce();
  expect(aoLer).toHaveBeenCalledExactlyOnceWith(
    { tipo: "ITEM", codigo: "123" },
    expect.any(AbortSignal),
  );
});

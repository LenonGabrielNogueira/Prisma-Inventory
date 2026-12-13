import React from "react";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import {
  dinheiroInventario,
  nomesAjuste,
  nomesEscopo,
  quantidadeInventario,
} from "@/lib/inventario-rotulos";
import type { RevisaoInventario } from "@/server/services/inventario-relatorio";

const s = StyleSheet.create({
  pagina: {
    paddingTop: 106,
    paddingBottom: 40,
    paddingHorizontal: 32,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: "#0f172a",
  },
  cabecalho: { position: "absolute", top: 23, left: 32, right: 32 },
  titulo: {
    fontSize: 19,
    fontFamily: "Helvetica-Bold",
    color: "#065f46",
    marginBottom: 6,
  },
  meta: { fontSize: 9, color: "#475569", marginBottom: 7, maxLines: 2 },
  resumo: { backgroundColor: "#ecfdf5", padding: 9, marginBottom: 10, gap: 4 },
  linha: {
    flexDirection: "row",
    borderBottom: "0.5pt solid #cbd5e1",
    paddingVertical: 6,
  },
  celula: { paddingHorizontal: 4 },
  rodape: {
    position: "absolute",
    bottom: 20,
    left: 32,
    right: 32,
    textAlign: "right",
    fontSize: 8,
    color: "#475569",
  },
});
const colunas = [
  ["Item / posição", 26],
  ["Esperado", 8],
  ["Contado", 8],
  ["Divergência", 9],
  ["Valor", 11],
  ["Ajuste e justificativa", 38],
] as const;

export function RelatorioInventarioPdf({
  revisao,
}: {
  revisao: RevisaoInventario;
}) {
  const { inventario: i, linhas, metricas: m } = revisao;
  const escopo = [nomesEscopo[i.escopo], i.categoria?.nome ?? i.secao?.nome]
    .filter(Boolean)
    .join(" / ");
  const data = i.criadoEm.toLocaleDateString(revisao.locale, {
    timeZone: revisao.fusoHorario,
  });
  return (
    <Document title={`Relatório de divergências ${i.codigo}`} language="pt-BR">
      <Page size="A4" orientation="landscape" style={s.pagina}>
        <View style={s.cabecalho} fixed>
          <Text style={s.titulo}>Relatório de divergências | {i.codigo}</Text>
          <Text style={s.meta}>
            {i.unidade.nome} | {escopo} | {data}
          </Text>
          <View
            style={[
              s.linha,
              { backgroundColor: "#f1f5f9", fontFamily: "Helvetica-Bold" },
            ]}
          >
            {colunas.map(([nome, largura]) => (
              <Text key={nome} style={[s.celula, { width: largura + "%" }]}>
                {nome}
              </Text>
            ))}
          </View>
        </View>
        <View style={s.resumo} wrap={false}>
          <Text>
            Linhas: {m.total} | Acurácia:{" "}
            {m.acuracia.toLocaleString(revisao.locale, { maximumFractionDigits: 1 })}%
            | Com divergência: {m.comDivergencia} | Rodadas: {m.rodadas}
          </Text>
          <Text>
            Positivas: {quantidadeInventario(m.positivas)} |{" "}
            {dinheiroInventario(m.valorPositivo, revisao.locale, revisao.moeda)} Negativas:{" "}
            {quantidadeInventario(m.negativas)} |{" "}
            {dinheiroInventario(m.valorNegativo, revisao.locale, revisao.moeda)}
          </Text>
        </View>
        {linhas.map((l) => {
          const dt = [
            `${l.item.nome} (#${l.item.codigoInterno})\n${l.posicao?.codigo ?? "Sem posição"} · ${l.item.unidadeMedida}${l.movimentadoDepois ? "\nMovimentado após a contagem" : ""}`,
            quantidadeInventario(l.esperado, revisao.locale, 3),
            quantidadeInventario(l.contado, revisao.locale, 3),
            quantidadeInventario(l.divergencia, revisao.locale, 3),
            dinheiroInventario(l.valor, revisao.locale, revisao.moeda),
            [
              l.status === "DISPENSADA"
                ? "Dispensada"
                : nomesAjuste[l.ajusteStatus],
              l.justificativa,
              l.erroAjuste,
            ]
              .filter(Boolean)
              .join("\n"),
          ];
          return (
            <View key={l.id} style={s.linha} wrap={false}>
              {dt.map((t, j) => (
                <Text
                  key={colunas[j][0]}
                  style={[s.celula, { width: colunas[j][1] + "%" }]}
                >
                  {t}
                </Text>
              ))}
            </View>
          );
        })}
        <Text
          style={s.rodape}
          fixed
          render={({ pageNumber, totalPages }) =>
            `Página ${pageNumber} de ${totalPages}`
          }
        />
      </Page>
    </Document>
  );
}

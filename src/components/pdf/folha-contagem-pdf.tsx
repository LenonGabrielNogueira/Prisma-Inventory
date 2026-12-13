import React from "react";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { nomesEscopo } from "@/lib/inventario-rotulos";
import type { dadosFolhaContagem } from "@/server/services/inventario-contagem";

type Folha = Awaited<ReturnType<typeof dadosFolhaContagem>>;
const s = StyleSheet.create({
  pagina: {
    paddingTop: 110,
    paddingBottom: 42,
    paddingHorizontal: 34,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: "#0f172a",
  },
  cabecalho: { position: "absolute", top: 24, left: 34, right: 34 },
  titulo: {
    fontSize: 19,
    fontFamily: "Helvetica-Bold",
    color: "#065f46",
    marginBottom: 6,
  },
  meta: { fontSize: 9, color: "#475569", marginBottom: 8, maxLines: 2 },
  grupo: {
    backgroundColor: "#dcfce7",
    padding: 6,
    marginTop: 7,
    fontFamily: "Helvetica-Bold",
  },
  linha: {
    flexDirection: "row",
    minHeight: 31,
    alignItems: "center",
    borderBottom: "0.5pt solid #cbd5e1",
    paddingVertical: 5,
  },
  celula: { paddingHorizontal: 5 },
  rodape: {
    position: "absolute",
    bottom: 21,
    left: 34,
    right: 34,
    textAlign: "right",
    color: "#475569",
    fontSize: 8,
  },
});
const colunas = [
  ["Item", 37],
  ["Cód. interno", 15],
  ["Cód. de barras", 23],
  ["Un.", 7],
  ["Contagem", 18],
] as const;

export function FolhaContagemPdf({ folha, locale = "pt-BR", fusoHorario = "UTC" }: { folha: Folha; locale?: string; fusoHorario?: string }) {
  const { inventario: i, linhas } = folha;
  const grupos = new Map<string, typeof linhas>();
  for (const linha of linhas) {
    const codigo = linha.posicao?.codigo ?? "Sem posição";
    if (!grupos.has(codigo)) grupos.set(codigo, []);
    grupos.get(codigo)!.push(linha);
  }
  const escopo = [nomesEscopo[i.escopo], i.categoria?.nome ?? i.secao?.nome]
    .filter(Boolean)
    .join(" / ");
  const data = i.criadoEm.toLocaleDateString(locale, {
    timeZone: fusoHorario,
  });
  return (
    <Document title={`Folha de contagem ${i.codigo}`} language="pt-BR">
      <Page size="A4" style={s.pagina}>
        <View style={s.cabecalho} fixed>
          <Text style={s.titulo}>Folha de contagem | {i.codigo}</Text>
          <Text style={s.meta}>
            {i.unidade.nome} | {escopo} | {data} | Rodada {i.rodadaAtual}
          </Text>
          <View
            style={[
              s.linha,
              {
                backgroundColor: "#f1f5f9",
                fontFamily: "Helvetica-Bold",
                minHeight: 22,
              },
            ]}
          >
            {colunas.map(([nome, largura]) => (
              <Text key={nome} style={[s.celula, { width: largura + "%" }]}>
                {nome}
              </Text>
            ))}
          </View>
        </View>
        {!linhas.length && (
          <Text>Nenhuma linha para imprimir nesta rodada.</Text>
        )}
        {[...grupos].map(([codigo, grupo]) => (
          <View key={codigo}>
            <Text style={s.grupo} minPresenceAhead={34}>
              {codigo}
            </Text>
            {grupo.map(({ item }) => (
              <View key={item.id} style={s.linha} wrap={false}>
                {[
                  item.nome,
                  item.codigoInterno,
                  item.codigosBarras[0]?.codigo ?? "",
                  item.unidadeMedida,
                ].map((texto, j) => (
                  <Text
                    key={colunas[j][0]}
                    style={[
                      s.celula,
                      { width: colunas[j][1] + "%", maxLines: 4 },
                    ]}
                  >
                    {texto}
                  </Text>
                ))}
                <View
                  style={{
                    width: "16%",
                    marginHorizontal: "1%",
                    height: 15,
                    borderBottom: "0.5pt solid #475569",
                  }}
                />
              </View>
            ))}
          </View>
        ))}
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

import React from "react";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatarCelula, type Celula } from "./csv";

type Props = {
  empresa: string;
  unidade?: string;
  titulo: string;
  filtros: string;
  usuario: string;
  data: Date;
  colunas: readonly string[];
  linhas: Celula[][];
  locale?: string;
  timeZone?: string;
};

const estilos = StyleSheet.create({
  pagina: {
    paddingTop: 129,
    paddingBottom: 36,
    paddingHorizontal: 30,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: "#182626",
  },
  cabecalho: { position: "absolute", top: 30, left: 30, right: 30 },
  titulo: { fontSize: 18, fontWeight: "bold", marginBottom: 5 },
  meta: { fontSize: 9, marginBottom: 4, maxLines: 1 },
  linha: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#d4dfda",
    minHeight: 17,
  },
  colunas: { marginTop: 8, backgroundColor: "#dfebe5", fontWeight: "bold" },
  alternada: { backgroundColor: "#f5f8f6" },
  celula: { flexGrow: 1, flexShrink: 1, flexBasis: 0, padding: 4, maxLines: 2 },
  rodape: {
    position: "absolute",
    right: 30,
    bottom: 19,
    fontSize: 8,
    color: "#4c6058",
  },
});

export function truncar(texto: string, limite: number) {
  const limpo = texto.replace(/\s+/g, " ").trim();
  return limpo.length > limite ? limpo.slice(0, limite - 1) + "â€¦" : limpo;
}

export function PdfTabela({
  empresa,
  unidade,
  titulo,
  filtros,
  usuario,
  data,
  colunas,
  linhas,
  locale = "pt-BR",
  timeZone = "UTC",
}: Props) {
  const larguraTexto = Math.max(24, Math.floor(185 / colunas.length));
  // Limita o trabalho de layout por pÃ¡gina mesmo nas maiores exportaÃ§Ãµes.
  const porPagina = 15;
  const paginas = Array.from(
    { length: Math.max(1, Math.ceil(linhas.length / porPagina)) },
    (_, i) => linhas.slice(i * porPagina, (i + 1) * porPagina),
  );
  return (
    <Document title={titulo} author={empresa}>
      {paginas.map((pagina, indice) => (
        <Page
          key={indice}
          size="A4"
          orientation="landscape"
          style={estilos.pagina}
        >
          <View fixed style={estilos.cabecalho}>
            <Text style={estilos.titulo}>{titulo}</Text>
            <Text style={estilos.meta}>
              {truncar(empresa + (unidade ? " Â· " + unidade : ""), 130)}
            </Text>
            <Text style={estilos.meta}>
              {formatarCelula(data, locale, timeZone)} Â· {truncar(usuario, 96)}
            </Text>
            <Text style={estilos.meta}>{truncar(filtros, 175)}</Text>
            <View style={[estilos.linha, estilos.colunas]}>
              {colunas.map((c) => (
                <Text key={c} style={estilos.celula}>
                  {c}
                </Text>
              ))}
            </View>
          </View>
          {pagina.length ? (
            pagina.map((linha, i) => (
              <View
                key={i}
                wrap={false}
                style={
                  i % 2 ? [estilos.linha, estilos.alternada] : estilos.linha
                }
              >
                {linha.map((v, j) => (
                  <Text key={j} style={estilos.celula}>
                    {truncar(formatarCelula(v, locale, timeZone), larguraTexto)}
                  </Text>
                ))}
              </View>
            ))
          ) : (
            <Text style={estilos.celula}>Nenhum registro encontrado.</Text>
          )}
          <Text
            fixed
            style={estilos.rodape}
            render={({ pageNumber, totalPages }) =>
              `PÃ¡gina ${pageNumber} de ${totalPages}`
            }
          />
        </Page>
      ))}
    </Document>
  );
}


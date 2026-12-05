import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatarCelula } from "@/server/exportacao/csv";
import { truncar } from "@/server/exportacao/pdf-tabela";
import type { obterTransferencia } from "@/server/services/transferencias";

type Transferencia = Awaited<ReturnType<typeof obterTransferencia>>;
const s = StyleSheet.create({
  pagina: {
    fontFamily: "Helvetica",
    paddingTop: 200,
    paddingHorizontal: 36,
    paddingBottom: 42,
    color: "#182626",
    fontSize: 10,
  },
  cabecalho: { position: "absolute", top: 36, left: 36, right: 36 },
  titulo: { fontSize: 20, fontWeight: "bold", marginBottom: 9 },
  meta: { marginBottom: 5, maxLines: 1 },
  linha: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#d4dfda",
    paddingVertical: 6,
  },
  destaque: { backgroundColor: "#dfebe5", marginTop: 12 },
  item: { width: "34%", paddingHorizontal: 4, maxLines: 2 },
  campo: { flexBasis: 0, flexGrow: 1, paddingHorizontal: 4, maxLines: 2 },
  assinaturas: { flexDirection: "row", gap: 32, marginTop: 45 },
  assinatura: {
    flexGrow: 1,
    borderTopWidth: 1,
    paddingTop: 5,
    textAlign: "center",
  },
  rodape: { position: "absolute", bottom: 21, right: 36, fontSize: 8 },
});

export function RomaneioTransferenciaPdf({
  transferencia: t,
  empresa,
}: {
  transferencia: Transferencia;
  empresa: string;
}) {
  const recebida = !!t.recebidoEm;
  return (
    <Document title={`Romaneio ${t.codigo}`} author={empresa}>
      <Page size="A4" style={s.pagina}>
        <View fixed style={s.cabecalho}>
          <Text style={s.titulo}>Romaneio {t.codigo}</Text>
          <Text style={s.meta}>{truncar(empresa, 80)}</Text>
          <Text style={s.meta}>
            Origem · {truncar(t.unidadeOrigem.nome, 75)}
          </Text>
          <Text style={s.meta}>
            Destino · {truncar(t.unidadeDestino.nome, 75)}
          </Text>
          <Text style={s.meta}>
            Envio · {formatarCelula(t.enviadoEm)}
            {recebida && `   Recebimento · ${formatarCelula(t.recebidoEm)}`}
          </Text>
          <Text style={s.meta}>
            Referência · {truncar(t.referencia ?? "Sem referência", 65)}
          </Text>
          <View style={[s.linha, s.destaque]}>
            <Text style={s.item}>Item</Text>
            <Text style={s.campo}>Código interno</Text>
            <Text style={s.campo}>Posição de origem</Text>
            <Text style={s.campo}>Enviada</Text>
            {recebida && <Text style={s.campo}>Recebida</Text>}
          </View>
        </View>
        {t.itens.map((l) => (
          <View key={l.id} wrap={false} style={s.linha}>
            <Text style={s.item}>{truncar(l.item.nome, 60)}</Text>
            <Text style={s.campo}>{l.item.codigoInterno}</Text>
            <Text style={s.campo}>
              {l.posicaoOrigem?.codigo ?? "Sem posição"}
            </Text>
            <Text style={s.campo}>
              {formatarCelula(l.quantidadeEnviada)} {l.item.unidadeMedida}
            </Text>
            {recebida && (
              <Text style={s.campo}>
                {formatarCelula(l.quantidadeRecebida)} {l.item.unidadeMedida}
              </Text>
            )}
          </View>
        ))}
        <View wrap={false} style={s.assinaturas}>
          <Text style={s.assinatura}>Assinatura de quem enviou</Text>
          <Text style={s.assinatura}>Assinatura de quem recebeu</Text>
        </View>
        <Text
          fixed
          style={s.rodape}
          render={({ pageNumber, totalPages }) =>
            `Página ${pageNumber} de ${totalPages}`
          }
        />
      </Page>
    </Document>
  );
}

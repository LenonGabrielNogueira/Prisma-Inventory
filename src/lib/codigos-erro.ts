export const codigosErro = {
  generico: "erro.generico",
  registroNaoEncontrado: "registro.nao_encontrado",
  permissaoNegada: "permissao.negada",
  conflito: "dados.conflito",
  entradaInvalida: "entrada.invalida",
} as const;

export type CodigoErro = (typeof codigosErro)[keyof typeof codigosErro];

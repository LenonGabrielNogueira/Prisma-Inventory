import { Prisma } from "@prisma/client";
import { AppError } from "@/lib/erros";
import { casasUnidade } from "@/lib/i18n/unidades-medida";

type Contagem = { quantidade: Prisma.Decimal; saldoSistema: Prisma.Decimal };

export function validarQuantidadeContagem(valor: string, unidade: string) {
  const texto = valor.trim();
  const casas = casasUnidade(unidade);
  if (!/^\d{1,11}(\.\d{1,3})?$/.test(texto))
    throw new AppError(
      "Informe uma quantidade de zero a 99.999.999.999,999 com até 3 casas decimais.",
    );
  if (casas === 0 && texto.includes("."))
    throw new AppError(`${unidade} exige quantidade inteira.`);
  const quantidade = new Prisma.Decimal(texto);
  return quantidade;
}

export function calcularDelta(
  contado: Prisma.Decimal,
  referencia: Prisma.Decimal,
) {
  return contado.minus(referencia);
}

export function confirmarContagem(ultima: Contagem) {
  const divergencia = calcularDelta(ultima.quantidade, ultima.saldoSistema);
  return {
    status: "CONFIRMADA" as const,
    quantidadeConfirmada: ultima.quantidade,
    saldoReferencia: ultima.saldoSistema,
    divergencia,
    ajusteStatus: divergencia.isZero()
      ? ("SEM_DIVERGENCIA" as const)
      : ("NAO_AVALIADO" as const),
  };
}

export function avaliarLinha(
  ultima: Contagem,
  anterior?: Pick<Contagem, "quantidade">,
) {
  if (
    ultima.quantidade.eq(ultima.saldoSistema) ||
    (anterior && ultima.quantidade.eq(anterior.quantidade))
  )
    return confirmarContagem(ultima);
  return { status: "PENDENTE" as const };
}

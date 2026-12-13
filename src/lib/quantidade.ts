import { Prisma } from "@prisma/client";
import { AppError } from "@/lib/erros";
import { casasUnidade } from "@/lib/i18n/unidades-medida";

export const MAX_QUANTIDADE = new Prisma.Decimal("999999999.999");

export function validarQuantidade(
  valor: string | Prisma.Decimal,
  unidadeMedida?: string,
) {
  const texto =
    typeof valor === "string"
      ? valor.trim()
      : valor.toFixed();
  const casas = casasUnidade(unidadeMedida ?? "UN");
  if (!/^\d+(\.\d{1,3})?$/.test(texto))
    throw new AppError(
      "Informe uma quantidade positiva com até 3 casas decimais.",
    );
  if (casas === 0 && texto.includes("."))
    throw new AppError(`${unidadeMedida ?? "Unidade"} exige quantidade inteira.`);
  const quantidade = new Prisma.Decimal(texto);
  if (quantidade.lte(0) || quantidade.gt(MAX_QUANTIDADE))
    throw new AppError(
      "A quantidade deve ser maior que zero e até 999.999.999,999.",
    );
  return quantidade;
}

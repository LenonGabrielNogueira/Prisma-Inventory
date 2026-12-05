import type { Papel } from "@prisma/client";
import {
  ArrowLeftRight,
  Boxes,
  Building2,
  ClipboardList,
  CalendarClock,
  LayoutDashboard,
  MapPin,
  Package,
  QrCode,
  ScanLine,
  Search,
  Settings,
  Store,
  Tags,
  type LucideIcon,
} from "lucide-react";

export const gruposNavegacao = [
  "Operação",
  "Cadastros",
  "Estrutura",
  "Configurações",
] as const;

type ItemNavegacao = {
  href: string;
  nome: string;
  icone: LucideIcon;
  grupo?: (typeof gruposNavegacao)[number];
  nomeMobile?: string;
  apenasMobile?: boolean;
  papeis?: readonly Papel[];
};

export const navegacao: readonly ItemNavegacao[] = [
  {
    href: "/dashboard",
    nome: "Visão geral",
    nomeMobile: "Dashboard",
    icone: LayoutDashboard,
    grupo: "Operação",
  },
  { href: "/itens", nome: "Itens", icone: Package, grupo: "Cadastros" },
  { href: "/estoque", nome: "Estoque", icone: Boxes, grupo: "Operação" },
  {
    href: "/transferencias",
    nome: "Transferências",
    icone: ArrowLeftRight,
    grupo: "Operação",
  },
  {
    href: "/movimentacoes",
    nome: "Movimentações",
    icone: ArrowLeftRight,
    grupo: "Operação",
  },
  {
    href: "/localizacoes",
    nome: "Localizações",
    icone: MapPin,
    grupo: "Estrutura",
  },
  { href: "/escanear", nome: "Escanear", icone: ScanLine, grupo: "Operação" },
  { href: "/qrcodes", nome: "QR Codes", icone: QrCode, grupo: "Estrutura" },
  { href: "/categorias", nome: "Categorias", icone: Tags, grupo: "Cadastros" },
  { href: "/unidades", nome: "Unidades", icone: Store, grupo: "Estrutura" },
  {
    href: "/empresas",
    nome: "Empresa",
    nomeMobile: "Empresas",
    icone: Building2,
    grupo: "Estrutura",
  },
  {
    href: "/configuracoes/motivos-quebra",
    nome: "Motivos de quebra",
    icone: Settings,
    grupo: "Configurações",
    apenasMobile: true,
    papeis: ["ADMIN", "GERENTE"],
  },
  {
    href: "/inventarios",
    nome: "Inventários",
    icone: ClipboardList,
    grupo: "Operação",
  },
  {
    href: "/programacoes",
    nome: "Programações",
    icone: CalendarClock,
    grupo: "Operação",
  },
  { href: "/busca", nome: "Busca", icone: Search, apenasMobile: true },
];

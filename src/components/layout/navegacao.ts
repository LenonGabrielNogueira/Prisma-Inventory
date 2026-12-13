import type { Papel } from "@prisma/client";
import {
  ArrowLeftRight, Boxes, Building2, ClipboardList, CalendarClock, ShieldCheck,
  LayoutDashboard, MapPin, Package, QrCode, ScanLine, Search, Settings,
  Store, Tags, Settings2, Users, type LucideIcon,
} from "lucide-react";

export const gruposNavegacao = [
  "Operacao", "Cadastros", "Estrutura", "Configuracoes",
] as const;

type ItemNavegacao = {
  href: string;
  nome: string;
  icone: LucideIcon;
  grupo?: (typeof gruposNavegacao)[number];
  apenasMobile?: boolean;
  papeis?: readonly Papel[];
};

export const navegacao: readonly ItemNavegacao[] = [
  { href: "/dashboard", nome: "VisaoGeral", icone: LayoutDashboard, grupo: "Operacao" },
  { href: "/itens", nome: "Itens", icone: Package, grupo: "Cadastros" },
  { href: "/estoque", nome: "Estoque", icone: Boxes, grupo: "Operacao" },
  { href: "/transferencias", nome: "Transferencias", icone: ArrowLeftRight, grupo: "Operacao" },
  { href: "/movimentacoes", nome: "Movimentacoes", icone: ArrowLeftRight, grupo: "Operacao" },
  { href: "/localizacoes", nome: "Localizacoes", icone: MapPin, grupo: "Estrutura" },
  { href: "/escanear", nome: "Escanear", icone: ScanLine, grupo: "Operacao" },
  { href: "/qrcodes", nome: "QRCodes", icone: QrCode, grupo: "Estrutura" },
  { href: "/categorias", nome: "Categorias", icone: Tags, grupo: "Cadastros" },
  { href: "/unidades", nome: "Unidades", icone: Store, grupo: "Estrutura" },
  { href: "/empresas", nome: "Empresas", icone: Building2, grupo: "Estrutura" },
  { href: "/configuracoes/motivos-quebra", nome: "MotivosQuebra", icone: Settings, grupo: "Configuracoes", apenasMobile: true, papeis: ["ADMIN", "GERENTE"] },
  { href: "/inventarios", nome: "Inventarios", icone: ClipboardList, grupo: "Operacao" },
  { href: "/programacoes", nome: "Programacoes", icone: CalendarClock, grupo: "Operacao" },
  { href: "/busca", nome: "Busca", icone: Search, apenasMobile: true },
  { href: "/preferencias", nome: "Preferencias", icone: Settings2, grupo: "Configuracoes" },
  { href: "/configuracoes/regional", nome: "Regional", icone: Settings, grupo: "Configuracoes", papeis: ["ADMIN"] },
  { href: "/privacidade", nome: "Privacidade", icone: ShieldCheck, grupo: "Configuracoes" },
  { href: "/usuarios", nome: "Usuarios", icone: Users, grupo: "Configuracoes", papeis: ["ADMIN"] },
];

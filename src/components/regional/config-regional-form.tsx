"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { salvar } from "@/app/(app)/configuracoes/regional/actions";
import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
export function ConfigRegionalForm({ idioma, moeda, temValores }: { idioma: string; moeda: string; temValores: boolean }) {
 const [i,setI]=useState(idioma),[m,setM]=useState(moeda),[confirmacao,setConfirmacao]=useState(""); const router=useRouter();const t=useTranslations("regional");const locale=useLocale();const frase=locale.startsWith("en")?"CHANGE CURRENCY":"ALTERAR MOEDA";
 return <form className="formulario max-w-xl" onSubmit={async e=>{e.preventDefault();const r=await salvar({idiomaPadrao:i,moeda:m,confirmarMoeda:confirmacao});if(r.ok){toast.success("Configuração salva.");router.refresh()}else toast.error(r.erro)}}>
 <label>{t("Idioma")}<select className="h-11 w-full rounded-md border px-3" value={i} onChange={e=>setI(e.target.value)}><option value="pt-BR">Português (Brasil)</option><option value="en">English</option></select></label>
 <label>{t("Moeda")}<select className="h-11 w-full rounded-md border px-3" value={m} onChange={e=>setM(e.target.value)}>{["BRL","USD","EUR","GBP","CAD","MXN","CHF"].map(x=><option key={x}>{x}</option>)}</select></label>
 {temValores&&m!==moeda&&<div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">{t("AvisoConversao")} {t("ConfirmarTroca",{frase})}<input className="mt-2 h-11 w-full rounded border px-3" value={confirmacao} onChange={e=>setConfirmacao(e.target.value)} /></div>}
 <Button>Salvar</Button></form>;
}

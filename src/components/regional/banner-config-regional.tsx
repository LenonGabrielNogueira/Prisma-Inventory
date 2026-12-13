"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { confirmar } from "@/app/(app)/configuracoes/regional/actions";
export function BannerConfigRegional(){const router=useRouter();return <div className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between"><p className="font-medium">Confira idioma, moeda e fuso.</p><div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link href="/configuracoes/regional">Configurações regionais</Link></Button><Button onClick={async()=>{const r=await confirmar();if(r.ok){toast.success("Configuração confirmada.");router.refresh()}else toast.error(r.erro)}}>Confirmar</Button></div></div>}

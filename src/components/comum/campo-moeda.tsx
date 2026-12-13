"use client";
import { useLocale } from "next-intl";
import { useState } from "react";
import { lerNumeroEstrito } from "@/lib/i18n/numero";
import { Input } from "@/components/ui/input";
export function CampoMoeda({name,value,onChange,moeda,locale:localeProp}:{name:string;value:string;onChange:(v:string)=>void;moeda:string;locale?:string}){const idioma=useLocale();const locale=localeProp??idioma;const initial=value?new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(Number(value)):"";const [raw,setRaw]=useState(initial);const sep=new Intl.NumberFormat(locale).formatToParts(1.1).find(p=>p.type==="decimal")?.value??".";return <label>Valor unitário ({moeda})<Input name={name} inputMode="decimal" value={raw} onChange={e=>{setRaw(e.target.value);onChange(e.target.value)}} onBlur={()=>{const n=lerNumeroEstrito(raw,locale,2);if(n!==null){onChange(n);setRaw(n.replace(".",sep))}}} /></label>}


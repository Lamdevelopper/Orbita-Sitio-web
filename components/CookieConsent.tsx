"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "./ui/button";
import { readStorage, writeStorage } from "../lib/safe-storage";

type Choice = "all" | "necessary";
const key = "orbita-cookie-consent";

export function CookieConsent(){
  const [open,setOpen]=useState<"notice" | "settings" | false>(false);
  // Último modo visible: permite que el panel salga por donde entró antes de desmontarse.
  const [shown,setShown]=useState(open);
  if(open && open!==shown)setShown(open);
  const dialogRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const frame=requestAnimationFrame(()=>{
      const saved = readStorage("local",key) || document.cookie.split(";").some((value) => /^orbita_consent=(?:all|necessary)$/.test(value.trim()));
      if (!saved) setOpen("notice");
    });
    const handler=()=>setOpen("settings");
    const buttons = document.querySelectorAll("[data-cookie-settings]");
    buttons.forEach(el=>el.addEventListener("click",handler));
    return()=>{cancelAnimationFrame(frame);buttons.forEach(el=>el.removeEventListener("click",handler));};
  },[]);
  // Gestión de foco del diálogo: moverlo al abrir, atrapar Tab dentro,
  // cerrar con Escape y devolver el foco al elemento que lo tenía antes.
  useEffect(()=>{
    if(open !== "settings")return;
    const previouslyFocused=document.activeElement instanceof HTMLElement?document.activeElement:null;
    dialogRef.current?.focus();
    function onKeyDown(event:KeyboardEvent){
      if(event.key==="Escape"){setOpen(false);return;}
      if(event.key!=="Tab"||!dialogRef.current)return;
      const focusables=dialogRef.current.querySelectorAll<HTMLElement>("button, a[href]");
      if(!focusables.length)return;
      const first=focusables[0];
      const last=focusables[focusables.length-1];
      if(event.shiftKey&&(document.activeElement===first || document.activeElement===dialogRef.current)){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
    document.addEventListener("keydown",onKeyDown);
    return()=>{document.removeEventListener("keydown",onKeyDown);previouslyFocused?.focus();};
  },[open]);
  function save(value:Choice){writeStorage("local",key,value);const secure=location.protocol==="https:"?"; Secure":"";document.cookie=`orbita_consent=${value}; Max-Age=31536000; Path=/; SameSite=Lax${secure}`;setOpen(false);window.dispatchEvent(new CustomEvent("orbita:consent",{detail:value}));}
  if(!shown)return null;
  const settings = shown === "settings";
  return <div className={settings ? "cookie-shell" : "cookie-shell cookie-notice"} role={settings ? "dialog" : "region"} aria-modal={settings || undefined} aria-labelledby="cookie-title" data-open={open !== false} inert={open === false}
    onTransitionEnd={(event) => { if (event.target === event.currentTarget && !open) setShown(false); }}>
    <div className="cookie-card" ref={dialogRef} tabIndex={settings ? -1 : undefined}>
      <div><h2 id="cookie-title">Tu privacidad</h2><p>Con tu permiso, medimos qué historias se leen y comparten.</p><a href="/privacidad">Ver detalles de privacidad</a></div>
      <div className="cookie-actions"><Button variant="outline" size="lg" onClick={()=>save("necessary")}>Solo necesarias</Button><Button size="lg" onClick={()=>save("all")}>Aceptar analítica</Button></div>
    </div>
  </div>;
}

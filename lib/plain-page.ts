import { SITE_SHORT_NAME } from "./site-config";

/** Página mínima para enlaces de correo: no carga scripts ni filtra la URL con el token. */
export function plainPage(title: string, message: string): Response {
  return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>${title} · ${SITE_SHORT_NAME}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;font:1.05rem/1.6 system-ui,sans-serif;color:#020202;background:#fdfdfd}main{max-width:32rem}h1{font:500 2.4rem/1.1 Georgia,serif;margin:0 0 .5em}a{color:#344a91;font-weight:700}</style></head><body><main><h1>${title}</h1><p>${message}</p><p><a href="/">Ir a ${SITE_SHORT_NAME}</a></p></main></body></html>`, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" },
  });
}

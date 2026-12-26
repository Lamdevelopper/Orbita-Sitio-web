import assert from "node:assert/strict";
import test from "node:test";
import { defaultSiteSettings, instagramHandle, parseSiteSettingsInput, resolveSiteSettings, SITE_SETTING_FIELDS, siteSettingKeys } from "../lib/site-settings-model.ts";

test("los valores de fábrica cumplen sus propias reglas", () => {
  for (const key of siteSettingKeys) {
    const { fallback, limit } = SITE_SETTING_FIELDS[key];
    assert.ok(fallback.trim() && fallback.length <= limit, key);
  }
  assert.ok(!("error" in parseSiteSettingsInput(defaultSiteSettings)));
});

test("lo guardado gana; claves viejas y valores inválidos no llegan al sitio", () => {
  const settings = resolveSiteSettings([
    { key: "latestTitle", value: "Recién publicado" },
    { key: "contactEmail", value: "sin-arroba" },
    { key: "claveVieja", value: "x" },
    { key: "aboutTitle", value: "   " },
  ]);
  assert.equal(settings.latestTitle, "Recién publicado");
  assert.equal(settings.contactEmail, defaultSiteSettings.contactEmail);
  assert.equal(settings.aboutTitle, defaultSiteSettings.aboutTitle);
  assert.equal("claveVieja" in settings, false);
});

test("un campo vacío o igual al original borra la personalización", () => {
  const { changes } = parseSiteSettingsInput({ latestTitle: "  ", topicsTitle: defaultSiteSettings.topicsTitle, footerTagline: " Nueva frase " });
  assert.deepEqual([...changes], [["latestTitle", null], ["topicsTitle", null], ["footerTagline", "Nueva frase"]]);
});

test("rechaza ajustes desconocidos, enlaces inseguros y textos largos", () => {
  assert.match(parseSiteSettingsInput({ otro: "x" }).error, /desconocido/);
  assert.match(parseSiteSettingsInput({ instagramUrl: "javascript:alert(1)" }).error, /https/);
  assert.match(parseSiteSettingsInput({ contactEmail: "nadie" }).error, /correo/);
  assert.match(parseSiteSettingsInput({ latestTitle: "x".repeat(200) }).error, /hasta 80/);
  assert.match(parseSiteSettingsInput({ latestTitle: 4 }).error, /texto/);
});

test("el usuario de Instagram sale del enlace", () => {
  assert.equal(instagramHandle("https://www.instagram.com/aerospaceaafi/"), "@aerospaceaafi");
  assert.equal(instagramHandle("roto"), "Instagram");
});

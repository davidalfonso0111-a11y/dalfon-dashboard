/**
 * Voorkomt een flits van de hero vóór de intro. Een klein inline script (vóór hydratatie) voegt een
 * stijlregel toe die de navbalk en de hero verbergt en het intro-scherm toont, behalve bij
 * "minder beweging". Lukt het JavaScript van de pagina niet, dan haalt het script die regel na
 * 9 seconden zelf weer weg, zodat de inhoud altijd zichtbaar wordt.
 */

import { DEFAULT_LANG, LANGS } from "./i18n/routes";

export const INTRO_STYLE_ID = "dd-intro-style";

export const INTRO_HIDE_CSS =
  "[data-navbar],[data-nav-logo],[data-hero-item],[data-hero-title],[data-hud],[data-assistant-orb]{visibility:hidden}" +
  "[data-intro-root]{display:block}html{overflow:hidden}";

/** De intro hoort alleen bij de homepage, in elke taal (/digital, /digital/nl, … of / op het eigen domein). */
const INTRO_PATH = new RegExp(`^/(digital(/(${LANGS.filter((l) => l !== DEFAULT_LANG).join("|")}))?/?)?$`);
export const isIntroPath = (path: string) => INTRO_PATH.test(path);

export const INTRO_BOOT_SCRIPT = `(function(){try{
if(!${INTRO_PATH}.test(location.pathname))return;
if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
var q=new URLSearchParams(location.search).get('intro');if(q==='uit')return;
var s=null;try{s=JSON.parse(localStorage.getItem('dalfon:settings')||'null')}catch(e){}
if(s&&s.reduceMotion===true)return;
var st=document.createElement('style');st.id=${JSON.stringify(INTRO_STYLE_ID)};st.textContent=${JSON.stringify(INTRO_HIDE_CSS)};
document.head.appendChild(st);
setTimeout(function(){if(window.__ddIntro)return;var e=document.getElementById(${JSON.stringify(INTRO_STYLE_ID)});if(e)e.remove();},9000);
}catch(e){}})();`;

/** Zet de stijlregel (opnieuw) als de intro speelt zonder dat het inline script liep. */
export function ensureIntroStyle() {
  if (document.getElementById(INTRO_STYLE_ID)) return;
  const st = document.createElement("style");
  st.id = INTRO_STYLE_ID;
  st.textContent = INTRO_HIDE_CSS;
  document.head.appendChild(st);
}

export function removeIntroStyle() {
  document.getElementById(INTRO_STYLE_ID)?.remove();
}

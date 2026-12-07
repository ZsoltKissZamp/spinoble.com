export const LANGS = ["hu", "ro", "en", "de"] as const;
export type Lang = (typeof LANGS)[number];

const hu = {
  "site.title": "Spinoble",
  "lobby.hint": "Kattints a garázsajtóra, a padlásfeljáróra vagy a könyvespolcra.",
  "lobby.loading": "Az előszoba betölt…",
  "hotspot.garage": "Garázs",
  "hotspot.garage.desc": "Csocsó – Fussball Simulator",
  "hotspot.attic": "Padlás",
  "hotspot.attic.desc": "Játékszerverek – munka alatt",
  "hotspot.info": "Információ",
  "hotspot.info.desc": "Mi ez a hely?",
  "attic.sign": "MUNKA ALATT",
  "attic.title": "Padlás",
  "attic.body": "Itt lesznek a játékszerverekhez tartozó tudnivalók. A padlás egyelőre munka alatt van.",
  "attic.back": "Vissza az előszobába",
  "info.title": "Információ",
  "info.body":
    "A Spinoble egy közösségi játéktér. Lent, a garázsban csocsózunk a Fussball Simulatorban; fent, a padláson készülnek a játékszerverek.",
  "info.close": "Bezár",
  "lang.label": "Nyelv",
} as const;

export type Key = keyof typeof hu;

const ro: Record<Key, string> = {
  "site.title": "Spinoble",
  "lobby.hint": "Dă clic pe ușa garajului, pe scara podului sau pe bibliotecă.",
  "lobby.loading": "Se încarcă holul…",
  "hotspot.garage": "Garaj",
  "hotspot.garage.desc": "Fotbal de masă – Fussball Simulator",
  "hotspot.attic": "Pod",
  "hotspot.attic.desc": "Servere de jocuri – în lucru",
  "hotspot.info": "Informații",
  "hotspot.info.desc": "Ce este acest loc?",
  "attic.sign": "ÎN LUCRU",
  "attic.title": "Pod",
  "attic.body": "Aici vor fi informațiile despre serverele de jocuri. Deocamdată podul este în lucru.",
  "attic.back": "Înapoi în hol",
  "info.title": "Informații",
  "info.body":
    "Spinoble este un spațiu de joacă comunitar. Jos, în garaj, jucăm fotbal de masă în Fussball Simulator; sus, în pod, se construiesc serverele de jocuri.",
  "info.close": "Închide",
  "lang.label": "Limbă",
};

const en: Record<Key, string> = {
  "site.title": "Spinoble",
  "lobby.hint": "Click the garage door, the attic ladder or the bookshelf.",
  "lobby.loading": "Loading the hall…",
  "hotspot.garage": "Garage",
  "hotspot.garage.desc": "Table football – Fussball Simulator",
  "hotspot.attic": "Attic",
  "hotspot.attic.desc": "Game servers – under construction",
  "hotspot.info": "Information",
  "hotspot.info.desc": "What is this place?",
  "attic.sign": "UNDER CONSTRUCTION",
  "attic.title": "Attic",
  "attic.body": "Information about the game servers will live here. The attic is under construction for now.",
  "attic.back": "Back to the hall",
  "info.title": "Information",
  "info.body":
    "Spinoble is a community play space. Downstairs in the garage we play table football in the Fussball Simulator; upstairs in the attic the game servers are being built.",
  "info.close": "Close",
  "lang.label": "Language",
};

const de: Record<Key, string> = {
  "site.title": "Spinoble",
  "lobby.hint": "Klicke auf das Garagentor, die Dachbodenleiter oder das Bücherregal.",
  "lobby.loading": "Der Flur wird geladen…",
  "hotspot.garage": "Garage",
  "hotspot.garage.desc": "Tischfußball – Fussball Simulator",
  "hotspot.attic": "Dachboden",
  "hotspot.attic.desc": "Spieleserver – im Aufbau",
  "hotspot.info": "Information",
  "hotspot.info.desc": "Was ist das hier?",
  "attic.sign": "IM AUFBAU",
  "attic.title": "Dachboden",
  "attic.body": "Hier entstehen die Infos zu den Spieleservern. Der Dachboden ist vorerst im Aufbau.",
  "attic.back": "Zurück in den Flur",
  "info.title": "Information",
  "info.body":
    "Spinoble ist ein gemeinsamer Spielort. Unten in der Garage spielen wir Tischfußball im Fussball Simulator; oben auf dem Dachboden entstehen die Spieleserver.",
  "info.close": "Schließen",
  "lang.label": "Sprache",
};

export const DICTS: Record<Lang, Record<Key, string>> = { hu, ro, en, de };

const STORAGE_KEY = "spinoble.lang.v1";

export function detectLang(stored: string | null, browser: readonly string[]): Lang {
  if (stored && (LANGS as readonly string[]).includes(stored)) return stored as Lang;
  for (const tag of browser) {
    const base = tag.toLowerCase().split("-")[0];
    if ((LANGS as readonly string[]).includes(base)) return base as Lang;
  }
  return "hu";
}

let current: Lang = detectLang(
  typeof localStorage === "undefined" ? null : localStorage.getItem(STORAGE_KEY),
  typeof navigator === "undefined" ? [] : navigator.languages,
);
const listeners = new Set<() => void>();

export const t = (key: Key): string => DICTS[current][key];
export const getLang = (): Lang => current;

export function setLang(lang: Lang): void {
  current = lang;
  localStorage.setItem(STORAGE_KEY, lang);
  document.documentElement.lang = lang;
  listeners.forEach((fn) => fn());
}

export function onLangChange(fn: () => void): void {
  listeners.add(fn);
}

/** Fills every element carrying data-i18n="key" with its text. */
export function applyTexts(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n as Key);
  });
  document.documentElement.lang = current;
}

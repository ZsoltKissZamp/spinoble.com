# spinoble.com – terv: 3D „Előszoba” + Plesk deploy

Állapot (2026-12-07): **új app kész helyben** (1. deploy + 2. szürke doboz-előszoba + 3. padlás). Hátravan: a repóba cserélés, push, Plesk-beállítás.

## 1. A régi állapot (amit az új app lecserél)

Saját git repó: `github.com/ZsoltKissZamp/spinoble-app`, `main` ág, 2 nem commitolt apró import-javítás
(`Header.tsx`, `Wellcome.tsx`).

| Rész | Tartalom |
|---|---|
| Alap | Egy starter template-ből (vite-react-redux-ts-starter): React 19, Vite 6, TS, Redux Toolkit, Tailwind 4, shadcn/ui, i18next (hu/en/de), react-router 7, ESLint/Prettier, Husky, Cypress, Vitest. Csomagkezelő: ~~yarn 4.9.1~~ → **npm** (2026-12-07). A README még a template-é. |
| Oldalak | `/` **Wellcome** – kártya: Zomboid link, GitHub (GigeMultiplayerMod), mod ZIP letöltés, Discord, Twitch. `/zomboid` – élő játékos-statisztika táblázat (SSE: `zomboid.spinoble.com:8843`). `Games.tsx` – félkész űrlap, nincs route-ja. |
| Layout | `RootLayout` = Header (eseményválasztó, téma, info) + tartalom + Footer. |
| Adat | `src/constants/*.yaml` (karakterek, szintek, stage-ek), `schema.json`. A `ws` / `api` script egy `src/api/wss-server.ts`-re hivatkozik, **ami nincs meg** (halott script). |
| Build | `vite build` → `build/` mappa, sourcemap-pel. `envDir: ./env` – ilyen mappa nincs. `mkcert` plugin (csak dev-hez kell). |
| Deploy most | `.github/workflows/ci.yml`: build + test, aztán **scp SSH-val** a `/var/www/vhosts/spinoble.com/httpdocs/`-ba (`PLASK_SSH_*` secretek, 2FA-mentes user kell). Dockerfile/compose csak dev szerverre. |

Hibák/kockázatok a mostani állapotban:
- `yarn install --frozen-lockfile` yarn 4-en nem létező kapcsoló (helyesen `--immutable`), ezért valószínűleg mindig az `|| npm install` ág fut.
- `createBrowserRouter`: a `/zomboid` frissítésnél Apache 404-et ad, mert nincs SPA-fallback (`.htaccess`).
- A régi fájlok (pl. törölt assetek) a httpdocs-ban maradnak, az scp nem töröl.

## 2. Plesk-deploy úgy, mint a többi app (play, macsok.org, sevent)

A spinoble.com **csak statikus oldal** (nincs saját API-ja – a Zomboid adat külső szerverről jön), így
a play-féle `app.js` nem kell, csak a `public/` rész.

1. **Új workflow** `.github/workflows/deploy.yml` (a play mintájára, a régi `ci.yml` helyett):
   - push `main`-re → `npm ci` → `npm test` → `npm run build` (a `.map` fájlok nem mennek ki)
   - a `build/` tartalmát force-pusholja a **`deploy`** ágra (`GITHUB_TOKEN`-nel, `permissions: contents: write`).
   - Az SSH-kulcsos secretek (`PLASK_SSH_*`) ezután törölhetők.
2. **Plesk** (spinoble.com → Git):
   - Repó: `https://github.com/ZsoltKissZamp/spinoble-app.git`, ág: `deploy`
   - Telepítési útvonal: `/httpdocs` (vagy dokumentumstamm `/httpdocs` marad)
   - Automatikus deploy bekapcsolva; a Plesk által adott **webhook URL**-t GitHubon felvenni → azonnal frissül.
   - Első alkalommal a httpdocs régi tartalmát kiüríteni (az scp-s maradékok miatt).
3. **SPA fallback**: `public/.htaccess` (bekerül a buildbe):
   ```apache
   RewriteEngine On
   RewriteCond %{REQUEST_FILENAME} !-f
   RewriteCond %{REQUEST_FILENAME} !-d
   RewriteRule . /index.html [L]
   ```
   (Alternatíva: HashRouter, mint a play-ben – de itt szép URL-ek kellenek: `/padlas`.)
4. Takarítás: `envDir` sor ki, `mkcert` csak `serve` módban, halott `api` script és `tsconfig.api.json` ki,
   README újraírása.

## 3. Az Előszoba – koncepció

A nyitóoldal egy **3D előszoba**, ugyanazzal a technikával, mint a Fussball Simulator garázsa
(Three.js, GLB modellek, Blender-pipeline). **Nem kell járkálás**: fix kamera, enyhe „lélegző”
mozgás az egér/telefon dőlése szerint, és kattintható tárgyak.

```
        ┌──────────────────────────────────────────────────┐
        │   ▲ PADLÁSFELJÁRÓ (létra + csapóajtó)            │
        │   ║  „Munka alatt” tábla lóg rajta               │
        │   ║                       ┌──────────┐           │
        │   ║    [ képkeret ]       │KÖNYVES-  │           │
        │   ║    (GitHub / mod)     │ POLC     │           │
 ┌──────┴──┐║                       │ ▤▤▤▤▤▤   │  ┌─────┐  │
 │ GARÁZS- │║   (fogas: Discord,    │ ▤▤▤▤▤▤   │  │ajtó │  │
 │  AJTÓ   │║    Twitch sapkák)     │ ▤▤▤▤▤▤   │  │(ki) │  │
 │ ⚽ zöld  │║                       └──────────┘  └─────┘  │
 │  fény    │ ═══════════ szőnyeg ═══════════               │
 └─────────┴────────────────────────────────────────────────┘
                     ▲ kamera (szemmagasság, enyhe ráhajlás)
```

### Kattintható tárgyak

| Tárgy | Hover | Kattintás |
|---|---|---|
| **Garázsajtó** (bal) | ajtó résnyire nyílik, kiszűrődik a fény + csocsógolyó koppanás | kamera 0,6 s-ig az ajtó felé „lép” → `https://fussball.spinoble.com` |
| **Padlásfeljáró** (létra, csapóajtó) | „Munka alatt” tábla meglendül | `/padlas` oldal: „Munka alatt” (később itt lesznek a játékszerverek tudnivalói) |
| **Könyvespolc** | egy könyv kicsit kicsúszik, felirat: *Információ* | felugró „könyv” panel: mi a Spinoble, kik vagyunk, elérhetőségek |
| Képkeret (opcionális) | megbillen | GitHub / mod ZIP |
| Fogas sapkákkal (opcionális) | sapka meglendül | Discord / Twitch |

Minden felugró szöveg sima HTML réteg a 3D vászon fölött (i18n-nel, hu/ro/en/de) – nem 3D szöveg.

### Hangulat
- Meleg, esti fény: egy függőlámpa + a garázsajtó réséből kiszűrődő hideg-zöld csík (a „játék” iránya).
- Padlás felől halvány, poros fénycsóva, „Munka alatt” szalag.
- Halk ambient (kikapcsolható, alapból néma).

## 4. Technikai felépítés (2026-12-07: új app, a régi sablon helyett)

A régi React/Redux/Tailwind sablon és a Zomboid rész teljesen kikerült. Az új app:
**Vite + TypeScript + Three.js, React nélkül** (mint a Fussball Simulator), npm.

```
index.html               ← előszoba-réteg (felirat, nyelvváltó, 3 gomb, info-„könyv” <dialog>) + padlás oldal
src/main.ts              ← útvonal (/ vagy /padlas), WebGL-ellenőrzés, gombok, akciók
src/hotspots.ts          ← garage / attic / info → mit csinál (külső link, oldal, panel)
src/i18n.ts              ← hu / ro / en / de szövegek, böngészőnyelv + localStorage
src/lobby/scene.ts       ← a 3D szoba egyszerű alakzatokból, kijelölés (raycaster), hover-animációk, kameralépés
src/style.css
public/.htaccess         ← SPA fallback Apache-nak
```

- A 3D rész külön chunkban, lazy-load-dal töltődik (~138 KB gzip).
- Hover: a garázsajtó felcsúszik és zölden világít; a „Munka alatt” tábla meglendül, a padlásfény erősödik; a könyvespolcon kicsúszik a sárga könyv.
- Kattintás: a kamera 0,75 s-ig a tárgy felé lép, majd: garázs → `https://fussball.spinoble.com`, padlás → `/padlas`, polc → információs panel.
- Enyhe parallaxis az egér szerint; `prefers-reduced-motion` esetén nincs mozgás.
- A lenti 3 gomb mindig látszik (billentyűzet, felolvasó, telefon); fókuszra a 3D tárgy is kiemelődik.
- WebGL nélkül: csak a név és a 3 gomb középen.
- Álló telefonon a látószög úgy nő, hogy a teljes hátsó fal látsszon.

## 5. Lépések

1. **Deploy átállítás** (fél nap): deploy.yml + `deploy` ág + Plesk Git + `.htaccess`. A mostani oldal megy ki változatlanul – ezzel ellenőrizzük a csatornát.
2. **Szürke doboz-előszoba**: dobozokból összerakott szoba, fix kamera, 3 hotspot működik (link, route, info panel), 2D fallback, i18n szövegek.
3. **`/padlas` oldal**: egyelőre csak „Munka alatt”.
4. **Modell**: Blenderben `entrance-v1.glb` (a simulator garázsának stílusában), nevesített tárgyakkal; dobozok cseréje.
5. **Finomítás**: hover animációk, fények, hang, mobil kamera, Lighthouse-mérés (cél: LCP < 2,5 s mobilon).

## 6. Döntések (2026-12-07)

- `fussball.spinoble.com` él (31.214.244.44) – a Garázsajtó oda linkel.
- A Padlásra egyelőre **nem kerül semmi**: csak „Munka alatt”. A Zomboid nem költözik oda.
- A mostani Wellcome-kártya **nem kell**. WebGL nélkül egy annál is egyszerűbb 2D változat jön
  (pl. három sima link: Garázs / Padlás / Információ).
- yarn helyett npm.
- A Zomboid rész egyelőre teljesen kikerül; teljesen új app készül a régi sablon helyett.

## 7. Nyitott kérdések

- A Könyvespolc „Információ” tartalma: mit írjunk bele (Spinoble bemutatkozás, kapcsolat, impresszum)?

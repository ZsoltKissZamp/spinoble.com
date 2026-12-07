import "./style.css";
import { ACTIONS, HOTSPOTS, LABELS, pageFor, type HotspotId } from "./hotspots";
import { LANGS, applyTexts, getLang, onLangChange, setLang, t } from "./i18n";
import type { Lobby } from "./lobby/scene";

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

function buildLangSwitch(): void {
  const box = document.querySelector<HTMLElement>(".langs");
  if (!box) return;
  box.setAttribute("aria-label", t("lang.label"));
  box.replaceChildren(
    ...LANGS.map((lang) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = lang.toUpperCase();
      b.setAttribute("aria-pressed", String(lang === getLang()));
      b.addEventListener("click", () => setLang(lang));
      return b;
    }),
  );
}

function startAttic(): void {
  document.getElementById("attic")!.hidden = false;
  document.title = `${t("attic.title")} · Spinoble`;
}

function startLobby(): void {
  document.getElementById("lobby")!.hidden = false;
  const stage = document.getElementById("stage")!;
  const loading = document.getElementById("loading")!;
  const tooltip = document.getElementById("tooltip")!;
  const dialog = document.getElementById("info") as HTMLDialogElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let lobby: Lobby | null = null;

  async function activate(id: HotspotId): Promise<void> {
    const action = ACTIONS[id];
    tooltip.hidden = true;
    if (action.kind === "dialog") {
      dialog.showModal();
      return;
    }
    await lobby?.stepTowards(id);
    window.location.href = action.kind === "leave" ? action.url : action.path;
  }

  function showTooltip(id: HotspotId | null, x: number, y: number): void {
    if (!id) {
      tooltip.hidden = true;
      return;
    }
    tooltip.querySelector("strong")!.textContent = t(LABELS[id].name);
    tooltip.querySelector("span")!.textContent = t(LABELS[id].desc);
    tooltip.style.transform = `translate(${x + 16}px, ${y + 16}px)`;
    tooltip.hidden = false;
  }

  document.querySelectorAll<HTMLButtonElement>("[data-hotspot]").forEach((btn) => {
    const id = btn.dataset.hotspot as HotspotId;
    btn.addEventListener("click", () => void activate(id));
    for (const ev of ["focus", "mouseenter"]) btn.addEventListener(ev, () => lobby?.highlight(id));
    for (const ev of ["blur", "mouseleave"]) btn.addEventListener(ev, () => lobby?.highlight(null));
  });

  if (!hasWebGL()) {
    document.body.classList.add("no-webgl");
    loading.hidden = true;
    return;
  }

  import("./lobby/scene")
    .then(({ createLobby }) => {
      lobby = createLobby(
        stage,
        { onHover: showTooltip, onActivate: (id) => void activate(id) },
        { reducedMotion, signText: t("attic.sign") },
      );
      loading.hidden = true;
      document.body.classList.add("ready");
      onLangChange(() => lobby?.setSignText(t("attic.sign")));
    })
    .catch(() => {
      document.body.classList.add("no-webgl");
      loading.hidden = true;
    });

  // Coming back with the browser's back button restores the page from cache with the camera
  // still at the door: start fresh instead.
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) window.location.reload();
  });
}

applyTexts();
buildLangSwitch();
onLangChange(() => {
  applyTexts();
  buildLangSwitch();
});

if (pageFor(window.location.pathname) === "attic") startAttic();
else startLobby();

// Keep the hotspot list and the buttons in step (a missing button is a bug).
if (import.meta.env.DEV) {
  for (const id of HOTSPOTS) {
    if (!document.querySelector(`[data-hotspot="${id}"]`)) console.warn(`No button for hotspot ${id}`);
  }
}

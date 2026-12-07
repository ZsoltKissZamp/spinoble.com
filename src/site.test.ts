import { describe, expect, it } from "vitest";
import { ACTIONS, ATTIC_PATH, GARAGE_URL, HOTSPOTS, LABELS, pageFor } from "./hotspots";
import { DICTS, LANGS, detectLang } from "./i18n";

describe("i18n", () => {
  it("every language has every key, none empty", () => {
    const keys = Object.keys(DICTS.hu).sort();
    for (const lang of LANGS) {
      expect(Object.keys(DICTS[lang]).sort()).toEqual(keys);
      for (const k of keys) expect(DICTS[lang][k as keyof typeof DICTS.hu].trim()).not.toBe("");
    }
  });

  it("picks the stored, then the browser language, else Hungarian", () => {
    expect(detectLang("de", ["en-US"])).toBe("de");
    expect(detectLang(null, ["fr-FR", "en-GB"])).toBe("en");
    expect(detectLang(null, ["ro-RO"])).toBe("ro");
    expect(detectLang("xx", ["fr"])).toBe("hu");
  });
});

describe("hotspots", () => {
  it("the garage leaves for the simulator, the attic opens its page, the shelf the panel", () => {
    expect(ACTIONS.garage).toEqual({ kind: "leave", url: GARAGE_URL });
    expect(ACTIONS.attic).toEqual({ kind: "page", path: ATTIC_PATH });
    expect(ACTIONS.info).toEqual({ kind: "dialog" });
    for (const id of HOTSPOTS) expect(LABELS[id]).toBeDefined();
  });

  it("routes /padlas to the attic and everything else to the hall", () => {
    expect(pageFor("/padlas")).toBe("attic");
    expect(pageFor("/padlas/")).toBe("attic");
    expect(pageFor("/")).toBe("lobby");
    expect(pageFor("/zomboid")).toBe("lobby");
  });
});

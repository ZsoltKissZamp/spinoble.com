import type { Key } from "./i18n";

/** The clickable things of the hall. The 3D objects carry the same id in userData.hotspot. */
export const HOTSPOTS = ["garage", "attic", "info"] as const;
export type HotspotId = (typeof HOTSPOTS)[number];

export const GARAGE_URL = "https://fussball.spinoble.com";
export const ATTIC_PATH = "/padlas";

export type HotspotAction =
  | { kind: "leave"; url: string } // to another site, after the camera steps towards it
  | { kind: "page"; path: string } // to another page of this site
  | { kind: "dialog" }; // opens the information panel

export const ACTIONS: Record<HotspotId, HotspotAction> = {
  garage: { kind: "leave", url: GARAGE_URL },
  attic: { kind: "page", path: ATTIC_PATH },
  info: { kind: "dialog" },
};

export const LABELS: Record<HotspotId, { name: Key; desc: Key }> = {
  garage: { name: "hotspot.garage", desc: "hotspot.garage.desc" },
  attic: { name: "hotspot.attic", desc: "hotspot.attic.desc" },
  info: { name: "hotspot.info", desc: "hotspot.info.desc" },
};

export type Page = "lobby" | "attic";

export function pageFor(pathname: string): Page {
  const path = pathname.replace(/\/+$/, "") || "/";
  return path === ATTIC_PATH ? "attic" : "lobby";
}

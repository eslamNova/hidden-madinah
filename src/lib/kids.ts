import hijra from "../../content/kids/hijra.json";
import qubaWells from "../../content/kids/quba-wells.json";
import uhud from "../../content/kids/uhud.json";
import khandaq from "../../content/kids/khandaq.json";
import ancientMosques from "../../content/kids/ancient-mosques.json";
import ummMabad from "../../content/kids/umm-mabad.json";

/**
 * The children's storybooks (content/kids, format in its README). Server
 * only: pages pass the parts they show to the client. A book the owner has
 * not reviewed is served in development only, marked as a draft; single pages
 * and pieces of advice can be set aside with "held" and are then never served.
 */

export type KidsSpeaker = "teacher" | "khadijah" | "omar" | "ruqayyah" | "nour" | "sufyan" | "juwayriyah";
export type KidsScene =
  | "tent" | "palms" | "mosque" | "well" | "mountain" | "garden" | "camel" | "trench" | "night" | "town" | "lantern" | "open-ground" | "wind";

export type KidsBlock =
  | { type: "tell" | "quote"; text: string }
  | { type: "say" | "ask"; who: KidsSpeaker; text: string }
  | { type: "words"; items: { word: string; meaning: string }[] };

export type KidsSource = {
  book: string;
  author?: string | null;
  vol?: number | string | null;
  page?: number | string | null;
  grading?: string | null;
};

export type KidsPage = {
  stop: number | null;
  title: string;
  scene: KidsScene;
  blocks: KidsBlock[];
  claims: number[];
  sources: KidsSource[];
  /** Why the page is set aside (a disputed or weak report): not on the live site. */
  held?: string;
};

export type KidsBook = {
  slug: string;
  journey: string | null;
  reviewed: boolean;
  title: string;
  subtitle: string;
  cover: KidsScene;
  pages: KidsPage[];
  advice: { title: string; text: string; held?: boolean }[];
};

const BOOKS = [ummMabad, hijra, qubaWells, uhud, khandaq, ancientMosques] as unknown as KidsBook[];

/** Books a visitor may read here: reviewed ones, and in development the drafts too. */
export function kidsBooks(): KidsBook[] {
  return BOOKS.filter((b) => b.reviewed || process.env.NODE_ENV === "development").map((b) => ({
    ...b,
    pages: b.pages.filter((p) => !p.held),
    advice: b.advice.filter((a) => !a.held),
  }));
}

export const kidsBook = (slug: string): KidsBook | undefined => kidsBooks().find((b) => b.slug === slug);

/** The storybook pages told at one stop of a journey. */
export function kidsPagesFor(journeySlug: string, stopOrder: number): KidsPage[] {
  return kidsBooks().find((b) => b.journey === journeySlug)?.pages.filter((p) => p.stop === stopOrder) ?? [];
}

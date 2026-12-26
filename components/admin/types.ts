import { ARTICLE_STATUS_LABELS, HOMEPAGE_SLOT_LABELS } from "../../lib/editorial-contract";
import type { ArticleStatus, HomepageSlot } from "../../lib/editorial-contract";

export {
  articleStatuses,
  homepageSlots,
} from "../../lib/editorial-contract";
export const articleStatusLabels = ARTICLE_STATUS_LABELS;
export const homepageSlotLabels = HOMEPAGE_SLOT_LABELS;
export type { ArticleStatus, HomepageSlot } from "../../lib/editorial-contract";

/** Lo que lista el catálogo (`view=list`): todo menos el texto y sus imágenes. */
export type ArticleSummary = {
  id: number;
  slug: string;
  title: string;
  dek: string;
  category: string;
  authorId: number | null;
  editionId: number | null;
  status: ArticleStatus;
  homepageSlot: HomepageSlot;
  homepageRank: number;
  heroUrl: string | null;
  heroCaption: string | null;
  readingMinutes: number;
  tags: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  /** Credits-box attribution; empty shows the default web-archive credit. */
  sourceLabel: string | null;
  /** Publication moment; for scheduled articles it is the go-live time. */
  publishedAt: string | null;
  updatedAt: string;
};
export type Article = ArticleSummary & {
  body: string;
  images: Array<{ ref: string; url: string; caption?: string }>;
};
/** Un rank ausente significa "al final". */
export type ArticleForm = Omit<Article, "id" | "updatedAt" | "homepageRank"> & { homepageRank?: number };
export type ArticleUpdates = Partial<Pick<ArticleSummary, "status" | "homepageSlot" | "homepageRank" | "publishedAt">>;
export type PlacementResult = {
  article: Article;
  displacedHeroCount: number;
  displacedHeroSlugs: string[];
  placements: Array<Pick<ArticleSummary, "id" | "homepageSlot" | "homepageRank">>;
};

export type Author = { id: number; name: string; slug: string; bio: string; area: string; avatarUrl: string | null };
export type Edition = { id: number; number: number; slug: string; title: string; summary: string; coverUrl: string | null; coverAlt: string | null; externalUrl: string | null; pdfUrl: string | null; color: string | null; isCurrent: boolean; publishedAt: string | null };

/** ISO instant -> value for <input type="datetime-local"> in the editor's own timezone. */
export function localDateTimeValue(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

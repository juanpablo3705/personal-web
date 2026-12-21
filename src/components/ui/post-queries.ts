import { cache } from "react";
import { sanitizePostHtml } from "@/lib/sanitize-html";
import { hasUsableSupabaseCredentials } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type { Post, PostType } from "@/lib/types/database";
import type { AdjacentPostLink } from "./post-neighbors";

export type { AdjacentPostLink };

export const POSTS_PER_PAGE = 20;
const MAX_PAGE_NUMBER = 1000;
const PUBLIC_POST_COLUMNS =
  "id, type, status, title, slug, summary, thumbnail_url, content, created_at, updated_at";

export type CatalogPostItem = Post;

export type PaginatedPostsResult = {
  posts: CatalogPostItem[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  hasPrevPage: boolean;
  hasNextPage: boolean;
};

export type CatalogForSlugResult = {
  catalog: PaginatedPostsResult;
  targetPost: Post;
};

function sanitizePostRecord(post: Post): Post {
  return {
    ...post,
    content: post.content ? sanitizePostHtml(post.content) : post.content,
  };
}

export function parsePageParam(
  rawPage: string | string[] | undefined
): number {
  const value = Array.isArray(rawPage) ? rawPage[0] : rawPage;
  const parsed = Number.parseInt(value ?? "1", 10);
  if (Number.isNaN(parsed) || parsed < 1) {
    return 1;
  }
  return Math.min(parsed, MAX_PAGE_NUMBER);
}

export async function getPublishedPostsPaginated(
  type: PostType,
  page: number,
  pageSize: number = POSTS_PER_PAGE
): Promise<PaginatedPostsResult> {
  if (!hasUsableSupabaseCredentials()) {
    return {
      posts: [],
      totalCount: 0,
      currentPage: 1,
      totalPages: 1,
      hasPrevPage: false,
      hasNextPage: false,
    };
  }

  const currentPage = Math.min(Math.max(1, page), MAX_PAGE_NUMBER);
  const from = (currentPage - 1) * pageSize;
  const to = from + pageSize - 1;

  const supabase = await createClient();

  const { data, count, error } = await supabase
    .from("posts")
    .select(PUBLIC_POST_COLUMNS, { count: "exact" })
    .eq("type", type)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);

  if (error || !data) {
    return {
      posts: [],
      totalCount: 0,
      currentPage: 1,
      totalPages: 1,
      hasPrevPage: false,
      hasNextPage: false,
    };
  }

  const totalCount = count ?? data.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  if (currentPage > totalPages && totalCount > 0) {
    const clampedFrom = (totalPages - 1) * pageSize;
    const clampedTo = clampedFrom + pageSize - 1;
    const { data: fallbackData } = await supabase
      .from("posts")
      .select(PUBLIC_POST_COLUMNS)
      .eq("type", type)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(clampedFrom, clampedTo);

    return {
      posts: ((fallbackData as Post[] | null) ?? []).map(sanitizePostRecord),
      totalCount,
      currentPage: totalPages,
      totalPages,
      hasPrevPage: totalPages > 1,
      hasNextPage: false,
    };
  }

  return {
    posts: (data as Post[]).map(sanitizePostRecord),
    totalCount,
    currentPage,
    totalPages,
    hasPrevPage: currentPage > 1,
    hasNextPage: currentPage < totalPages,
  };
}

export const getPublishedCatalogForSlug = cache(
  async (
    type: PostType,
    rawSlug: string
  ): Promise<CatalogForSlugResult | null> => {
    let slug: string;
    try {
      slug = decodeURIComponent(rawSlug);
    } catch {
      return null;
    }

    if (!hasUsableSupabaseCredentials()) {
      return null;
    }

    const supabase = await createClient();

    const { data: orderedSlugs, error } = await supabase
      .from("posts")
      .select("slug")
      .eq("type", type)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });

    if (error || !orderedSlugs || orderedSlugs.length === 0) {
      return null;
    }

    const targetIndex = orderedSlugs.findIndex((item) => item.slug === slug);
    if (targetIndex === -1) {
      return null;
    }

    const targetPage = Math.floor(targetIndex / POSTS_PER_PAGE) + 1;
    const catalog = await getPublishedPostsPaginated(type, targetPage);
    const targetPost = catalog.posts.find((item) => item.slug === slug);

    if (!targetPost) {
      return null;
    }

    return {
      catalog,
      targetPost,
    };
  }
);

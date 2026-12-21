import { buildBlogRssXml, type RssFeedPost } from "@/lib/seo";
import { createPublicSupabaseClient } from "@/lib/supabase/public";

const RSS_MAX_ITEMS = 50;
const RSS_CONTENT_TYPE = "application/rss+xml; charset=utf-8";
const RSS_CACHE_CONTROL_OK =
  "public, s-maxage=3600, stale-while-revalidate=86400";
const RSS_CACHE_CONTROL_FALLBACK =
  "public, s-maxage=300, stale-while-revalidate=600";

export async function GET(): Promise<Response> {
  let posts: RssFeedPost[] = [];
  let isFallback = false;

  try {
    const supabase = createPublicSupabaseClient();
    if (!supabase) {
      isFallback = true;
    } else {
      const { data, error } = await supabase
        .from("posts")
        .select("title, slug, summary, created_at, updated_at")
        .eq("type", "blog")
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(RSS_MAX_ITEMS);

      if (error || !data) {
        isFallback = true;
      } else {
        posts = data as RssFeedPost[];
      }
    }
  } catch {
    isFallback = true;
  }

  const xml = buildBlogRssXml(posts);

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": RSS_CONTENT_TYPE,
      "Cache-Control": isFallback
        ? RSS_CACHE_CONTROL_FALLBACK
        : RSS_CACHE_CONTROL_OK,
    },
  });
}

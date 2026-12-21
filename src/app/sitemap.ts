import type { MetadataRoute } from "next";
import { getPostCanonicalUrl, SITE_URL } from "@/lib/seo";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import type { PostType } from "@/lib/types/database";

export const revalidate = 3600;

type PublishedSitemapRow = {
  type: PostType;
  slug: string;
  updated_at: string;
  created_at: string;
};

export function getStaticSitemapEntries(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/proyectos`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/blog`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/ideas`,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/contacto`,
      changeFrequency: "yearly",
      priority: 0.6,
    },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries = getStaticSitemapEntries();

  try {
    const supabase = createPublicSupabaseClient();
    if (!supabase) {
      return staticEntries;
    }

    const { data, error } = await supabase
      .from("posts")
      .select("type, slug, updated_at, created_at")
      .eq("status", "published")
      .order("updated_at", { ascending: false });

    if (error || !data) {
      return staticEntries;
    }

    const dynamicEntries: MetadataRoute.Sitemap = (
      data as PublishedSitemapRow[]
    )
      .filter((row) => Boolean(row.slug))
      .map((row) => {
        const parsedDate = new Date(row.updated_at || row.created_at);
        const hasValidDate = !Number.isNaN(parsedDate.getTime());

        return {
          url: getPostCanonicalUrl(row.type, row.slug),
          ...(hasValidDate ? { lastModified: parsedDate } : {}),
          changeFrequency: "monthly",
          priority: 0.8,
        };
      });

    return [...staticEntries, ...dynamicEntries];
  } catch {
    return staticEntries;
  }
}

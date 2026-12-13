import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { preconnect } from "react-dom";
import { PostDetailView } from "@/components/ui/PostDetailView";
import { getPublishedPostWithNeighbors } from "@/components/ui/post-queries";

type ProyectoDetallePageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: ProyectoDetallePageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublishedPostWithNeighbors("project", slug);
  if (!result) {
    return { title: "Proyecto no encontrado" };
  }
  return {
    title: result.post.title,
    description: result.post.summary ?? undefined,
  };
}

export default async function ProyectoDetallePage({
  params,
}: ProyectoDetallePageProps) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (supabaseUrl) {
    preconnect(supabaseUrl, { crossOrigin: "anonymous" });
  }

  const { slug } = await params;
  const result = await getPublishedPostWithNeighbors("project", slug);

  if (!result) {
    notFound();
  }

  return (
    <PostDetailView
      post={result.post}
      prevPost={result.prevPost}
      nextPost={result.nextPost}
      basePath="/proyectos"
    />
  );
}

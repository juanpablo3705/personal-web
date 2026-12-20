import { notFound, redirect } from "next/navigation";
import PostEditorForm from "@/components/admin/PostEditorForm";
import { getAuthenticatedAdmin } from "@/lib/supabase/admin-auth";
import type { Post, PostType } from "@/lib/types/database";

type EditorPageProps = {
  searchParams: Promise<{
    id?: string;
    type?: string;
  }>;
};

export default async function DashboardEditorPage({
  searchParams,
}: EditorPageProps) {
  const { supabase, user, isAuthorized } = await getAuthenticatedAdmin();

  if (!isAuthorized || !user) {
    redirect("/login");
  }

  const params = await searchParams;
  const postId = params.id?.trim();
  const requestedType: PostType =
    params.type === "project" ? "project" : "blog";

  let initialPost: Post | null = null;

  if (postId) {
    const { data, error } = await supabase
      .from("posts")
      .select("*")
      .eq("id", postId)
      .maybeSingle();

    if (error || !data) {
      notFound();
    }

    initialPost = data as Post;
  }

  return (
    <div className="pt-8 pb-12 sm:pt-10">
      <PostEditorForm
        key={initialPost?.id ?? requestedType}
        initialPost={initialPost}
        defaultType={requestedType}
      />
    </div>
  );
}

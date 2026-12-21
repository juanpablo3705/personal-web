import type { Metadata } from "next";
import { IdeasChoreography } from "@/components/ui/IdeasChoreography";
import { buildSectionMetadata } from "@/lib/seo";

export const metadata: Metadata = buildSectionMetadata(
  "/ideas",
  "Música, apuntes sonoros y proyectos personales fuera del desarrollo de software."
);

export default function IdeasPage() {
  return <IdeasChoreography />;
}

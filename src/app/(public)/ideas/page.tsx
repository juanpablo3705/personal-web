import type { Metadata } from "next";
import { IdeasChoreography } from "@/components/ui/IdeasChoreography";

export const metadata: Metadata = {
  title: "Ideas",
  description:
    "Música, apuntes sonoros y proyectos personales fuera del desarrollo de software.",
};

export default function IdeasPage() {
  return <IdeasChoreography />;
}

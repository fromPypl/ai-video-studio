import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { listProjects } from "@/lib/projects/queries";
import { Button } from "@/components/ui/button";
import { ProjectList } from "@/components/projects/project-list";

export default async function ProjectsPage() {
  const supabase = await createClient();
  const projects = await listProjects(supabase);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Project一覧</h1>
        <Button asChild>
          <Link href="/projects/new">新規Project</Link>
        </Button>
      </div>
      <ProjectList initialProjects={projects} />
    </div>
  );
}

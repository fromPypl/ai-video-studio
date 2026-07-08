import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProjectWizard } from "@/components/projects/project-wizard";

export default function NewProjectPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">新規Project作成</h1>
      <Card>
        <CardHeader>
          <CardTitle>動画設定を入力してください</CardTitle>
        </CardHeader>
        <CardContent>
          <ProjectWizard />
        </CardContent>
      </Card>
    </div>
  );
}

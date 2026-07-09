"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { runStyleAnalysis, type StyleAnalysisResult } from "@/lib/revisions/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function StyleAnalysisPanel({ projectId }: { projectId: string }) {
  const [result, setResult] = useState<StyleAnalysisResult | null>(null);

  const mutation = useMutation({
    mutationFn: () => runStyleAnalysis(projectId),
    onSuccess: (analysis) => setResult(analysis),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>スタイル分析</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          参考情報から、構成・テンポ・トーンなどの抽象的な傾向を分析します。映像そのものは取得しません。
        </p>
        <Button onClick={() => mutation.mutate()} disabled={mutation.isPending} className="w-fit">
          {mutation.isPending ? "分析中..." : "スタイル分析を実行"}
        </Button>

        {mutation.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {(mutation.error as Error).message}
          </p>
        ) : null}

        {result ? (
          <div className="flex flex-col gap-2 rounded-md border border-border p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium">要約</span>
              <span className="text-muted-foreground">
                信頼度: {Math.round(result.confidence * 100)}%
              </span>
            </div>
            <p>{result.summary}</p>
            <p>フック方式: {result.hookStyle}</p>
            <p>推定テンポ: {result.estimatedTempo}</p>

            {result.missingInformation.length > 0 ? (
              <div>
                <p className="font-medium text-destructive">情報不足の項目</p>
                <ul className="list-disc pl-5">
                  {result.missingInformation.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {result.reproducibleAbstractElements.length > 0 ? (
              <div>
                <p className="font-medium">模倣してよい抽象要素</p>
                <ul className="list-disc pl-5">
                  {result.reproducibleAbstractElements.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {result.nonReproducibleSpecificElements.length > 0 ? (
              <div>
                <p className="font-medium">複製してはいけない固有要素</p>
                <ul className="list-disc pl-5">
                  {result.nonReproducibleSpecificElements.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

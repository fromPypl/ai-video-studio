"use client";

import { useId, useState } from "react";

// The three confirmations from SECURITY_AND_RIGHTS.md §1. All three must be
// checked before the caller enables its submit button — but the API itself
// is the actual enforcement point (rightsAttested: z.literal(true)), this
// is just the UI-side reflection of that requirement.
const STATEMENTS = [
  "私はアップロード素材を利用する権利を保有しています",
  "第三者の肖像、音声、ロゴ、音楽等の許諾を確認しています",
  "参考動画の複製ではなくオリジナル制作を目的としています",
] as const;

export function RightsAttestationCheckboxes({
  onAllCheckedChange,
}: {
  onAllCheckedChange: (allChecked: boolean) => void;
}) {
  const idPrefix = useId();
  const [checked, setChecked] = useState<boolean[]>(STATEMENTS.map(() => false));

  function toggle(index: number) {
    const next = checked.map((v, i) => (i === index ? !v : v));
    setChecked(next);
    onAllCheckedChange(next.every(Boolean));
  }

  return (
    <fieldset className="flex flex-col gap-2 rounded-md border border-border p-3">
      <legend className="px-1 text-sm font-medium">権利確認</legend>
      {STATEMENTS.map((statement, index) => {
        const id = `${idPrefix}-${index}`;
        return (
          <label key={id} htmlFor={id} className="flex items-start gap-2 text-sm">
            <input
              id={id}
              type="checkbox"
              className="mt-1"
              checked={checked[index]}
              onChange={() => toggle(index)}
            />
            <span>{statement}</span>
          </label>
        );
      })}
    </fieldset>
  );
}

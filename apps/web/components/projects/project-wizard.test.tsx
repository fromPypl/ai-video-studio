import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ProjectWizard } from "@/components/projects/project-wizard";
import { createProjectRequest } from "@/lib/projects/api-client";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

vi.mock("@/lib/projects/api-client", () => ({
  createProjectRequest: vi.fn(),
}));

function renderWizard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ProjectWizard />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  push.mockReset();
  vi.mocked(createProjectRequest).mockReset();
});

describe("ProjectWizard", () => {
  it("blocks moving to the next step when the project name is empty", async () => {
    const user = userEvent.setup();
    renderWizard();

    await user.click(screen.getByRole("button", { name: "次へ" }));

    expect(await screen.findByText("タイトルを入力してください")).toBeInTheDocument();
    // still on step 1, the duration step's controls are not rendered yet
    expect(screen.queryByText("カスタム")).not.toBeInTheDocument();
  });

  it("walks through all steps and submits the expected project payload", async () => {
    vi.mocked(createProjectRequest).mockResolvedValue({
      id: "new-project-id",
    } as never);

    const user = userEvent.setup();
    renderWizard();

    await user.type(screen.getByLabelText("project名"), "新商品紹介");
    await user.click(screen.getByRole("button", { name: "次へ" }));

    // duration step: default 30秒 preset is already selected, just advance
    await user.click(screen.getByRole("button", { name: "次へ" }));

    await user.type(screen.getByLabelText("動画の目的"), "商品理解");
    await user.type(screen.getByLabelText("対象者"), "20代会社員");
    await user.type(screen.getByLabelText("テーマ"), "新しいタスク管理アプリ");
    await user.click(screen.getByRole("button", { name: "作成する" }));

    await waitFor(() => expect(createProjectRequest).toHaveBeenCalledTimes(1));

    // react-query v5 calls mutationFn with (variables, context); only the
    // first argument is the payload our component builds.
    const [payload] = vi.mocked(createProjectRequest).mock.calls[0]!;
    expect(payload).toEqual(
      expect.objectContaining({
        title: "新商品紹介",
        targetDurationMs: 30_000,
        purpose: "商品理解",
        audience: "20代会社員",
        topic: "新しいタスク管理アプリ",
        prohibitedTerms: [],
      }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith("/projects/new-project-id"));
  });
});

import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Project } from "@ai-video-studio/schemas";
import { ProjectList } from "@/components/projects/project-list";
import { deleteProjectRequest, fetchProjects } from "@/lib/projects/api-client";

vi.mock("@/lib/projects/api-client", () => ({
  fetchProjects: vi.fn(),
  updateProjectRequest: vi.fn(),
  deleteProjectRequest: vi.fn(),
}));

const sampleProject: Project = {
  id: "11111111-1111-1111-1111-111111111111",
  userId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  title: "テストproject",
  platform: "tiktok",
  aspectRatio: "9:16",
  targetDurationMs: 30_000,
  language: "ja",
  purpose: "商品理解",
  audience: "20代会社員",
  topic: "新しいタスク管理アプリ",
  cta: "無料登録",
  brandTone: "率直で軽快",
  prohibitedTerms: [],
  status: "draft",
  currentRevisionId: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function renderList(initialProjects: Project[]) {
  // staleTime: Infinity keeps the seeded initialData in place; otherwise
  // react-query's default staleTime of 0 triggers an immediate background
  // refetch (mocked to resolve []) that races with the test's assertions.
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ProjectList initialProjects={initialProjects} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.mocked(fetchProjects).mockReset().mockResolvedValue([]);
  vi.mocked(deleteProjectRequest).mockReset().mockResolvedValue(undefined);
});

describe("ProjectList", () => {
  it("shows an empty state with a link to create a project", () => {
    renderList([]);

    expect(screen.getByText("まだprojectがありません")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "新しいprojectを作成" })).toHaveAttribute(
      "href",
      "/projects/new",
    );
  });

  it("renders each project's key settings", () => {
    renderList([sampleProject]);

    expect(screen.getByText("テストproject")).toBeInTheDocument();
    expect(screen.getByText(/TikTok/)).toBeInTheDocument();
    expect(screen.getByText(/30秒/)).toBeInTheDocument();
  });

  it("deletes a project after the user confirms", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    renderList([sampleProject]);

    await user.click(screen.getByRole("button", { name: "削除" }));

    await waitFor(() => expect(deleteProjectRequest).toHaveBeenCalledWith(sampleProject.id));
  });

  it("does not delete when the user cancels the confirmation", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    renderList([sampleProject]);

    await user.click(screen.getByRole("button", { name: "削除" }));

    expect(deleteProjectRequest).not.toHaveBeenCalled();
  });
});

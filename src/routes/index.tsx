import { createFileRoute } from "@tanstack/react-router";
import { Workbench } from "@/components/novel/Workbench";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NovelCraft AI · 我的小说创作工作台" },
      { name: "description", content: "面向网文作者的多作品创作工作台：独立书架、文档批量导入、云端同步与 AI 剧情推演。" },
      { property: "og:title", content: "NovelCraft AI · 创作工作台" },
      { property: "og:description", content: "AI 剧情推演与沉浸式码字工作台。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Workbench,
});

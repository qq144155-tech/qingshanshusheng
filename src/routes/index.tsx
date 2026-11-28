import { createFileRoute } from "@tanstack/react-router";
import { Workbench } from "@/components/novel/Workbench";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NovelCraft AI · 万界天尊 创作工作台" },
      { name: "description", content: "面向网文作者的 AI 交互式小说创作工作台：码字、剧情推演、导演指令一站完成。" },
      { property: "og:title", content: "NovelCraft AI · 创作工作台" },
      { property: "og:description", content: "AI 剧情推演与沉浸式码字工作台。" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Workbench,
});

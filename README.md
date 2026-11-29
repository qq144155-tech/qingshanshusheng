# Qingshanshusheng

请为我构建一个面向国内网络文学作者的 **AI 交互式小说创作工作台 (NovelCraft AI) - 第一阶段：核心创作闭环**。



【开发要求】：本阶段聚焦于核心码字与剧情推演流程，界面必须干净、交互必须全部真实可运行，绝不允许占位无响应按钮。



【功能清单】：

1. 桌面端深色三栏布局（深石墨黑 #111318 底色，玄青蓝 #38BDF8 强调色）：

   - 顶部栏：作品标题《万界天尊》、卷名“第一卷：青云风云”、章节切换（“第15章：青云剑冢惊变”）、字数统计与预计阅读时长。

   - 左侧栏：目录大纲树，支持展开/收起章节。

   - 中间主编辑区：宽屏舒适的富文本排版，支持字号调整与全屏专注模式；底部悬浮【导演指令输入框】（输入提示：“输入导演指令，如：让反派长老突然闯入”）。

   - 右侧 AI 智囊面板：核心为【剧情走向 3 选 1 卡牌组】（包含【稳扎稳打】、【突发险境】、【神级反转】3 张卡片）。

2. 真实可交互逻辑：

   - 本地实时防丢：编辑器内容实时保存至 LocalStorage，刷新页面文字绝不丢失。

   - 剧情推演闭环：点击右侧任意走向卡片、或在底部输入导演指令后点击【推演】，正文以流式打字机动效追加对应剧情段落，字数统计实时联动更新。

3. 开箱即用演示数据：

   - 预置第15章正文开头（约 600 字：主角林轩在剑冢深处遭遇煞气暴动与师姐苏清寒试探的精彩开局）。

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://qingshanshusheng.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ffcdef71-fa6c-4e96-9d05-23d77b755041).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

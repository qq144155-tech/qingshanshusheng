export type Chapter = { id: string; title: string; initial: string };
export type Volume = { id: string; title: string; chapters: Chapter[] };

const CH15 = `剑冢深处，终年不散的灰雾忽然翻涌起来。

林轩脚步一顿，掌心的青铜剑令烫得像一块烙铁。四周数以万计的残剑斜插在黑石之间，剑身锈迹斑斑，此刻却同时发出细若游丝的嗡鸣，仿佛无数沉睡的剑魂被什么东西惊醒。

“煞气暴动……”他低声自语，丹田内的青云诀本能运转，一缕青色真元护住心脉。

话音未落，脚下的黑石骤然龟裂，一股浓稠如墨的煞气从裂缝中喷涌而出，化作狰狞的鬼面，带着刺耳的尖啸直扑面门。林轩侧身急退，衣袖仍被煞气擦过，瞬间化为飞灰，裸露的手臂上浮起一道道诡异的黑纹。

“好凶的煞气，这绝不是寻常剑冢该有的东西。”

他咬牙稳住身形，正欲拔剑，身后却传来一道清冷如雪的声音：

“林师弟，入剑冢不过三日，便能引动百年未现的剑煞，倒是让师姐刮目相看。”

林轩心头一凛，缓缓回身。

灰雾之中，一袭白衣静静立在断剑之巅。少女眉眼如画，却冷得像终南山顶的积雪，正是青云宗内门第一人——苏清寒。她指尖轻抚剑柄，目光落在林轩手臂的黑纹上，意味深长。

“苏师姐说笑了，弟子只是误入此地。”林轩不动声色地将剑令藏入袖中。

“误入？”苏清寒轻笑一声，身形一晃，已至他三步之外，霜寒剑意如潮水般压来，“那你袖中的青铜剑令，又是从哪里‘误’来的？”

剑冢上空，万剑齐鸣，愈发急促。`;

export const VOLUMES: Volume[] = [
  {
    id: "v1",
    title: "第一卷：青云风云",
    chapters: [
      { id: "c13", title: "第13章：外门大比", initial: "外门大比之日，青云峰下人声鼎沸。" },
      { id: "c14", title: "第14章：剑令现世", initial: "那枚青铜剑令，在林轩掌心微微发烫。" },
      { id: "c15", title: "第15章：青云剑冢惊变", initial: CH15 },
      { id: "c16", title: "第16章：（待写）", initial: "" },
    ],
  },
  {
    id: "v2",
    title: "第二卷：万界初开",
    chapters: [{ id: "c17", title: "第17章：（待写）", initial: "" }],
  },
];

export const BOOK_TITLE = "万界天尊";
export const DEFAULT_CHAPTER = "c15";

export function findChapter(id: string) {
  for (const v of VOLUMES) {
    const c = v.chapters.find((x) => x.id === id);
    if (c) return { volume: v, chapter: c };
  }
  return null;
}

/** Counts Chinese characters plus Latin words, ignoring whitespace and punctuation. */
export function countWords(text: string): number {
  const cjk = text.match(/[\u4e00-\u9fff]/g)?.length ?? 0;
  const latin = text.replace(/[\u4e00-\u9fff]/g, " ").match(/[A-Za-z0-9]+/g)?.length ?? 0;
  return cjk + latin;
}

/** Reading time in minutes at 400 characters per minute, at least 1. */
export function readMinutes(words: number): number {
  return Math.max(1, Math.ceil(words / 400));
}

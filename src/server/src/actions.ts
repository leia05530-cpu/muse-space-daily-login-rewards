import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "日期格式应为 YYYY-MM-DD");

// 7 天循环登录奖励：第 3、5 天给换装券，第 7 天大奖
const CYCLE = [
{ coins: 20, tickets: 0},
{ coins: 30, tickets: 0},
{ coins: 40, tickets: 1},
{ coins: 50, tickets: 0},
{ coins: 60, tickets: 1},
{ coins: 80, tickets: 0},
{ coins: 150, tickets: 2},
];

const CATALOG = [
{ key: "straw-hat", name: "草编遮阳帽", category: "帽子", emoji: "👒", coins: 60, tickets: 0, rarity: "普通"},
{ key: "cat-ears", name: "猫耳发箍", category: "帽子", emoji: "🐱", coins: 0, tickets: 1, rarity: "稀有"},
{ key: "star-pin", name: "星星发夹", category: "帽子", emoji: "⭐", coins: 40, tickets: 0, rarity: "普通"},
{ key: "crown", name: "小皇冠", category: "帽子", emoji: "👑", coins: 0, tickets: 3, rarity: "传说"},
{ key: "sailor", name: "水手服套装", category: "服装", emoji: "⚓", coins: 180, tickets: 0, rarity: "稀有"},
{ key: "kimono", name: "樱花和服", category: "服装", emoji: "🌸", coins: 0, tickets: 2, rarity: "稀有"},
{ key: "hoodie", name: "云朵连帽衫", category: "服装", emoji: "☁️", coins: 120, tickets: 0, rarity: "普通"},
{ key: "dress", name: "星空礼服裙", category: "服装", emoji: "🌌", coins: 0, tickets: 4, rarity: "传说"},
{ key: "scarf", name: "红围巾", category: "配饰", emoji: "🧣", coins: 50, tickets: 0, rarity: "普通"},
{ key: "glasses", name: "圆框眼镜", category: "配饰", emoji: "👓", coins: 70, tickets: 0, rarity: "普通"},
{ key: "bag", name: "小熊斜挎包", category: "配饰", emoji: "🧸", coins: 0, tickets: 1, rarity: "稀有"},
{ key: "umbrella", name: "透明雨伞", category: "配饰", emoji: "☂️", coins: 90, tickets: 0, rarity: "普通"},
{ key: "plant", name: "窗台小绿植", category: "房间", emoji: "🪴", coins: 80, tickets: 0, rarity: "普通"},
{ key: "lamp", name: "月亮小夜灯", category: "房间", emoji: "🌙", coins: 0, tickets: 1, rarity: "稀有"},
{ key: "poster", name: "海边海报", category: "房间", emoji: "🏖️", coins: 100, tickets: 0, rarity: "普通"},
{ key: "aquarium", name: "迷你水族箱", category: "房间", emoji: "🐠", coins: 0, tickets: 3, rarity: "传说"},
{ key: "guitar", name: "木吉他", category: "房间", emoji: "🎸", coins: 220, tickets: 0, rarity: "稀有"},
{ key: "cake", name: "草莓蛋糕摆件", category: "房间", emoji: "🍰", coins: 65, tickets: 0, rarity: "普通"},
];

function addDays(key: string, delta: number): string {
const d = new Date(`${key}T00:00:00Z`);
d.setUTCDate(d.getUTCDate() + delta);
return d.toISOString().slice(0, 10);
}

function streakEndingAt(dates: Set<string>, endKey: string): number {
let n = 0;
let cur = endKey;
while (dates.has(cur)) {
n += 1;
cur = addDays(cur, -1);
}
return n;
}

function maxStreak(dates: Set<string>): number {
let best = 0;
for (const d of dates) {
if (!dates.has(addDays(d, -1))) best = Math.max(best, streakEndingAt(dates, addDays(d, streakEndingAt(dates, d) + 30)));
}
// 上面的估算不可靠时用逐日扫描兜底
const sorted = [...dates].sort();
let run = 0;
let prev = "";
for (const d of sorted) {
run = prev && addDays(prev, 1) === d? run + 1: 1;
best = Math.max(best, run);
prev = d;
}
return best;
}

async function ensureProfile(ctx: Ctx) {
const db = ctx.db<typeof schema>();
const rows = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));
if (!rows[0]) {
await db.insert(schema.profile).values({ id: 1});
const again = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));
return again[0]!;
}
return rows[0];
}

async function loadState(ctx: Ctx, today: string) {
const db = ctx.db<typeof schema>();
const prof = await ensureProfile(ctx);
const checkins = await db.select().from(schema.checkins).orderBy(asc(schema.checkins.dateKey));
const owned = await db.select().from(schema.ownedItems).orderBy(asc(schema.ownedItems.id));
const weights = await db.select().from(schema.weights).orderBy(desc(schema.weights.dateKey), desc(schema.weights.id)).limit(60);
const ledger = await db.select().from(schema.ledger).orderBy(desc(schema.ledger.dateKey), desc(schema.ledger.id)).limit(80);
const moods = await db.select().from(schema.moods).orderBy(desc(schema.moods.dateKey), desc(schema.moods.id)).limit(60);

const dates = new Set(checkins.map((c) => c.dateKey));
const checkedToday = dates.has(today);
const streak = checkedToday? streakEndingAt(dates, today): streakEndingAt(dates, addDays(today, -1));
const best = maxStreak(dates);
const earnedCoins = checkins.reduce((s, c) => s + c.coins, 0);
const earnedTickets = checkins.reduce((s, c) => s + c.tickets, 0);
const spentCoins = owned.reduce((s, o) => s + o.costCoins, 0);
const spentTickets = owned.reduce((s, o) => s + o.costTickets, 0);
const todayRow = checkins.find((c) => c.dateKey === today);
const cycleIdx = checkedToday? (streak - 1) % 7: streak % 7;
const reward = CYCLE[cycleIdx]?? CYCLE[0]!;

const achievements = [
{ id: "first", name: "初次见面", desc: "完成第 1 次签到", emoji: "🌱", current: checkins.length, target: 1},
{ id: "streak3", name: "三天热度", desc: "连续登录 3 天", emoji: "🔥", current: best, target: 3},
{ id: "streak7", name: "一周全勤", desc: "连续登录 7 天，领满一轮大奖", emoji: "🏅", current: best, target: 7},
{ id: "streak14", name: "半月之约", desc: "连续登录 14 天", emoji: "🌙", current: best, target: 14},
{ id: "streak30", name: "月度常客", desc: "连续登录 30 天", emoji: "👑", current: best, target: 30},
{ id: "total30", name: "签到达人", desc: "累计签到 30 次", emoji: "📅", current: checkins.length, target: 30},
{ id: "coins500", name: "小有积蓄", desc: "累计获得 500 金币", emoji: "🪙", current: earnedCoins, target: 500},
{ id: "dress1", name: "第一次换装", desc: "兑换 1 件装扮", emoji: "👗", current: owned.length, target: 1},
{ id: "dress5", name: "衣橱渐满", desc: "拥有 5 件装扮", emoji: "🧺", current: owned.length, target: 5},
{ id: "dress12", name: "时尚收藏家", desc: "拥有 12 件装扮", emoji: "✨", current: owned.length, target: 12},
{ id: "weight7", name: "体重观察员", desc: "记录 7 次体重", emoji: "⚖️", current: weights.length, target: 7},
{ id: "ledger10", name: "记账小能手", desc: "记 10 笔家计簿", emoji: "🧾", current: ledger.length, target: 10},
{ id: "mood7", name: "心情气象员", desc: "记录 7 次心情", emoji: "🌤️", current: moods.length, target: 7},
].map((a) => ({...a, unlocked: a.current >= a.target}));

return {
profile: {
nickname: prof.nickname,
charName: prof.charName,
color: prof.color,
goal: prof.goal,
onboarded: prof.onboarded === 1,
},
wallet: {
coins: Math.max(0, earnedCoins - spentCoins),
tickets: Math.max(0, earnedTickets - spentTickets),
earnedCoins,
earnedTickets,
},
streak,
maxStreak: best,
totalCheckins: checkins.length,
checkedToday,
todayReward: todayRow
? { coins: todayRow.coins, tickets: todayRow.tickets, dayInCycle: cycleIdx + 1}
: { coins: reward.coins, tickets: reward.tickets, dayInCycle: cycleIdx + 1},
cycle: CYCLE,
checkins: checkins.map((c) => ({ dateKey: c.dateKey, coins: c.coins, tickets: c.tickets, isSample: c.isSample === 1})),
catalog: CATALOG,
owned: owned.map((o) => ({ itemKey: o.itemKey, equipped: o.equipped === 1, isSample: o.isSample === 1})),
weights: weights.map((w) => ({ id: w.id, dateKey: w.dateKey, kg: w.kg, note: w.note, isSample: w.isSample === 1})),
ledger: ledger.map((l) => ({
id: l.id, dateKey: l.dateKey, kind: l.kind, category: l.category,
amount: l.amount, note: l.note, isSample: l.isSample === 1,
})),
moods: moods.map((m) => ({
id: m.id, dateKey: m.dateKey, mood: m.mood, score: m.score, note: m.note, isSample: m.isSample === 1,
})),
achievements,
hasSample:
checkins.some((c) => c.isSample === 1) ||
weights.some((w) => w.isSample === 1) ||
ledger.some((l) => l.isSample === 1) ||
moods.some((m) => m.isSample === 1) ||
owned.some((o) => o.isSample === 1),
};
}

const stateResponse = z.object({
profile: z.object({
nickname: z.string(), charName: z.string(), color: z.string(), goal: z.string(), onboarded: z.boolean(),
}),
wallet: z.object({ coins: z.number(), tickets: z.number(), earnedCoins: z.number(), earnedTickets: z.number()}),
streak: z.number(),
maxStreak: z.number(),
totalCheckins: z.number(),
checkedToday: z.boolean(),
todayReward: z.object({ coins: z.number(), tickets: z.number(), dayInCycle: z.number()}),
cycle: z.array(z.object({ coins: z.number(), tickets: z.number()})),
checkins: z.array(z.object({ dateKey: z.string(), coins: z.number(), tickets: z.number(), isSample: z.boolean()})),
catalog: z.array(z.object({
key: z.string(), name: z.string(), category: z.string(), emoji: z.string(),
coins: z.number(), tickets: z.number(), rarity: z.string(),
})),
owned: z.array(z.object({ itemKey: z.string(), equipped: z.boolean(), isSample: z.boolean()})),
weights: z.array(z.object({ id: z.number(), dateKey: z.string(), kg: z.number(), note: z.string(), isSample: z.boolean()})),
ledger: z.array(z.object({
id: z.number(), dateKey: z.string(), kind: z.enum(["income", "expense"]), category: z.string(),
amount: z.number(), note: z.string(), isSample: z.boolean(),
})),
moods: z.array(z.object({
id: z.number(), dateKey: z.string(), mood: z.string(), score: z.number(), note: z.string(), isSample: z.boolean(),
})),
achievements: z.array(z.object({
id: z.string(), name: z.string(), desc: z.string(), emoji: z.string(),
current: z.number(), target: z.number(), unlocked: z.boolean(),
})),
hasSample: z.boolean(),
});

const okResponse = z.object({ ok: z.boolean(), message: z.string()});

export const Actions = {
getState: defineAction({
description: "读取主页全部状态：资料、钱包、签到、装扮、体重家计心情与成就。",
request: z.object({ today: dateKey}),
response: stateResponse,
async handler(ctx, args): Promise<z.infer<typeof stateResponse>> {
return loadState(ctx, args.today);
},
}),

saveProfile: defineAction({
description: "保存昵称、角色名、主题色与目标，并完成首次引导。",
request: z.object({
nickname: z.string().trim().max(20),
charName: z.string().trim().max(20),
color: z.string().trim().max(16),
goal: z.string().trim().max(40),
}),
response: okResponse,
async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
const db = ctx.db<typeof schema>();
await ensureProfile(ctx);
await db.update(schema.profile)
.set({ nickname: args.nickname, charName: args.charName, color: args.color, goal: args.goal, onboarded: 1})
.where(eq(schema.profile.id, 1));
ctx.invalidateQueries();
return { ok: true, message: "资料已保存"};
},
}),

skipOnboarding: defineAction({
description: "跳过首次引导，直接进入主页。",
request: z.object({}),
response: okResponse,
async handler(ctx): Promise<z.infer<typeof okResponse>> {
const db = ctx.db<typeof schema>();
await ensureProfile(ctx);
await db.update(schema.profile).set({ onboarded: 1}).where(eq(schema.profile.id, 1));
ctx.invalidateQueries();
return { ok: true, message: "欢迎来到登录奖励主页"};
},
}),

checkIn: defineAction({
description: "完成今日签到，按连续天数在 7 天循环中发放金币与换装券。",
request: z.object({ today: dateKey}),
response: z.object({
ok: z.boolean(), message: z.string(), coins: z.number(), tickets: z.number(), streak: z.number(),
}),
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const rows = await db.select().from(schema.checkins);
const dates = new Set(rows.map((r) => r.dateKey));
if (dates.has(args.today)) {
const row = rows.find((r) => r.dateKey === args.today);
return {
ok: false, message: "今天已经签到啦，明天再来领下一份奖励",
coins: row?.coins?? 0, tickets: row?.tickets?? 0,
streak: streakEndingAt(dates, args.today),
};
}
const before = streakEndingAt(dates, addDays(args.today, -1));
const reward = CYCLE[before % 7]?? CYCLE[0]!;
await db.insert(schema.checkins).values({
dateKey: args.today, coins: reward.coins, tickets: reward.tickets, isSample: 0,
});
ctx.invalidateQueries();
return {
ok: true,
message: `签到成功！金币 +${reward.coins}${reward.tickets? `，换装券 +${reward.tickets}`: ""}`,
coins: reward.coins, tickets: reward.tickets, streak: before + 1,
};
},
}),

redeem: defineAction({
description: "用金币或换装券兑换一件装扮并自动穿上。",
request: z.object({ itemKey: z.string().min(1).max(40), today: dateKey}),
response: okResponse,
async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
const item = CATALOG.find((c) => c.key === args.itemKey);
if (!item) return { ok: false, message: "这件装扮不存在"};
const state = await loadState(ctx, args.today);
if (state.owned.some((o) => o.itemKey === item.key)) return { ok: false, message: "已经拥有这件装扮啦"};
if (state.wallet.coins < item.coins) return { ok: false, message: `金币不够，还差 ${item.coins - state.wallet.coins} 金币`};
if (state.wallet.tickets < item.tickets) return { ok: false, message: `换装券不够，还差 ${item.tickets - state.wallet.tickets} 张`};
const db = ctx.db<typeof schema>();
// 同类装扮只穿一件：先卸下同类已穿的
const sameCategory = CATALOG.filter((c) => c.category === item.category).map((c) => c.key);
for (const key of sameCategory) {
await db.update(schema.ownedItems).set({ equipped: 0}).where(eq(schema.ownedItems.itemKey, key));
}
await db.insert(schema.ownedItems).values({
itemKey: item.key, equipped: 1, costCoins: item.coins, costTickets: item.tickets, isSample: 0,
});
ctx.invalidateQueries();
return { ok: true, message: `兑换成功，已穿上「${item.name}」`};
},
}),

toggleEquip: defineAction({
description: "穿上或卸下一件已拥有的装扮，同类只穿一件。",
request: z.object({ itemKey: z.string().min(1).max(40)}),
response: okResponse,
async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
const db = ctx.db<typeof schema>();
const rows = await db.select().from(schema.ownedItems).where(eq(schema.ownedItems.itemKey, args.itemKey));
const row = rows[0];
if (!row) return { ok: false, message: "还没有这件装扮"};
const item = CATALOG.find((c) => c.key === args.itemKey);
if (row.equipped === 1) {
await db.update(schema.ownedItems).set({ equipped: 0}).where(eq(schema.ownedItems.itemKey, args.itemKey));
ctx.invalidateQueries();
return { ok: true, message: `已卸下「${item?.name?? "装扮"}」`};
}
if (item) {
for (const c of CATALOG.filter((x) => x.category === item.category)) {
await db.update(schema.ownedItems).set({ equipped: 0}).where(eq(schema.ownedItems.itemKey, c.key));
}
}
await db.update(schema.ownedItems).set({ equipped: 1}).where(eq(schema.ownedItems.itemKey, args.itemKey));
ctx.invalidateQueries();
return { ok: true, message: `已穿上「${item?.name?? "装扮"}」`};
},
}),

addWeight: defineAction({
description: "记录一次体重（kg）。",
request: z.object({
dateKey, kg: z.number().min(20).max(300), note: z.string().trim().max(60).default(""),
}),
response: okResponse,
async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
const db = ctx.db<typeof schema>();
await db.insert(schema.weights).values({ dateKey: args.dateKey, kg: args.kg, note: args.note});
ctx.invalidateQueries();
return { ok: true, message: "体重已记录"};
},
}),

addLedger: defineAction({
description: "在家计簿记一笔收入或支出。",
request: z.object({
dateKey,
kind: z.enum(["income", "expense"]),
category: z.string().trim().min(1).max(20),
amount: z.number().positive().max(10000000),
note: z.string().trim().max(60).default(""),
}),
response: okResponse,
async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
const db = ctx.db<typeof schema>();
await db.insert(schema.ledger).values({
dateKey: args.dateKey, kind: args.kind, category: args.category, amount: args.amount, note: args.note,
});
ctx.invalidateQueries();
return { ok: true, message: "已记入家计簿"};
},
}),

addMood: defineAction({
description: "记录一次心情与 1-5 分状态。",
request: z.object({
dateKey, mood: z.string().trim().min(1).max(20),
score: z.number().int().min(1).max(5), note: z.string().trim().max(120).default(""),
}),
response: okResponse,
async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
const db = ctx.db<typeof schema>();
await db.insert(schema.moods).values({
dateKey: args.dateKey, mood: args.mood, score: args.score, note: args.note,
});
ctx.invalidateQueries();
return { ok: true, message: "心情已记录"};
},
}),

deleteRecord: defineAction({
description: "删除一条体重、家计簿或心情记录。",
request: z.object({ kind: z.enum(["weight", "ledger", "mood"]), id: z.number().int().positive()}),
response: okResponse,
async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
const db = ctx.db<typeof schema>();
if (args.kind === "weight") await db.delete(schema.weights).where(eq(schema.weights.id, args.id));
if (args.kind === "ledger") await db.delete(schema.ledger).where(eq(schema.ledger.id, args.id));
if (args.kind === "mood") await db.delete(schema.moods).where(eq(schema.moods.id, args.id));
ctx.invalidateQueries();
return { ok: true, message: "已删除"};
},
}),

loadSample: defineAction({
description: "载入带标记的演示数据：近 6 天签到、体重、家计簿、心情与一件装扮，可一键清空。",
request: z.object({ today: dateKey}),
response: okResponse,
async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
const db = ctx.db<typeof schema>();
await ensureProfile(ctx);
const existing = await db.select().from(schema.checkins);
const dates = new Set(existing.map((c) => c.dateKey));
if (existing.some((c) => c.isSample === 1)) return { ok: false, message: "示例数据已经载入啦"};
// 过去 6 天签到（不含今天，今天留给你亲自签）
for (let i = 6; i >= 1; i--) {
const key = addDays(args.today, -i);
if (dates.has(key)) continue;
const reward = CYCLE[(6 - i) % 7]?? CYCLE[0]!;
await db.insert(schema.checkins).values({
dateKey: key, coins: reward.coins, tickets: reward.tickets, isSample: 1,
});
}
const sampleWeights = [62.4, 62.1, 62.3, 61.8, 61.6, 61.5];
for (let i = 0; i < sampleWeights.length; i++) {
await db.insert(schema.weights).values({
dateKey: addDays(args.today, i - 5), kg: sampleWeights[i]!, note: "晨起称重", isSample: 1,
});
}
const sampleLedger: Array<{ d: number; kind: "income" | "expense"; cat: string; amt: number; note: string}> = [
{ d: -5, kind: "expense", cat: "餐饮", amt: 38, note: "午餐"},
{ d: -4, kind: "expense", cat: "交通", amt: 12, note: "地铁"},
{ d: -3, kind: "income", cat: "兼职", amt: 300, note: "稿费到账"},
{ d: -2, kind: "expense", cat: "购物", amt: 89, note: "日用品"},
{ d: -1, kind: "expense", cat: "餐饮", amt: 26, note: "咖啡"},
{ d: 0, kind: "expense", cat: "餐饮", amt: 32, note: "早餐"},
];
for (const l of sampleLedger) {
await db.insert(schema.ledger).values({
dateKey: addDays(args.today, l.d), kind: l.kind, category: l.cat, amount: l.amt, note: l.note, isSample: 1,
});
}
const sampleMoods = [
{ d: -4, mood: "平静", score: 3, note: "按部就班的一天"},
{ d: -3, mood: "开心", score: 5, note: "稿费到账，开心"},
{ d: -2, mood: "有点累", score: 2, note: "早点休息"},
{ d: -1, mood: "元气", score: 4, note: "散步回来神清气爽"},
];
for (const m of sampleMoods) {
await db.insert(schema.moods).values({
dateKey: addDays(args.today, m.d), mood: m.mood, score: m.score, note: m.note, isSample: 1,
});
}
const ownedRows = await db.select().from(schema.ownedItems);
if (!ownedRows.some((o) => o.itemKey === "star-pin")) {
await db.insert(schema.ownedItems).values({
itemKey: "star-pin", equipped: 1, costCoins: 0, costTickets: 0, isSample: 1,
});
}
await db.update(schema.profile).set({ onboarded: 1}).where(eq(schema.profile.id, 1));
ctx.invalidateQueries();
return { ok: true, message: "示例数据已载入，今天的签到还留着给你"};
},
}),

clearSample: defineAction({
description: "一键清空全部数据，不影响你自己的记录。",
request: z.object({}),
response: okResponse,
async handler(ctx): Promise<z.infer<typeof okResponse>> {
const db = ctx.db<typeof schema>();
await db.delete(schema.checkins).where(eq(schema.checkins.isSample, 1));
await db.delete(schema.ownedItems).where(eq(schema.ownedItems.isSample, 1));
await db.delete(schema.weights).where(eq(schema.weights.isSample, 1));
await db.delete(schema.ledger).where(eq(schema.ledger.isSample, 1));
await db.delete(schema.moods).where(eq(schema.moods.isSample, 1));
ctx.invalidateQueries();
return { ok: true, message: "示例数据已清空"};
},
}),
} satisfies ActionsModule;

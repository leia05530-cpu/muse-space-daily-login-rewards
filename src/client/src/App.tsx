import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import {
CalendarCheck, ChevronLeft, ChevronRight, Coins, Flame, Gift, Home, Lock,
Scale, Shirt, Smile, Sparkles, Ticket, Trash2, Trophy, Wallet, Check,
} from "lucide-react";
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();
type State = ApiResponse<typeof api, "getState">;
type Tab = "home" | "shop" | "records" | "achieve";
type RecordTab = "weight" | "ledger" | "mood";

function todayKey(): string {
const d = new Date();
const p = (n: number) => String(n).padStart(2, "0");
return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const TODAY = todayKey();
const WEEK = ["日", "一", "二", "三", "四", "五", "六"];
function fmtDay(key: string): string {
const d = new Date(`${key}T00:00:00`);
return `${d.getMonth() + 1}月${d.getDate()}日 周${WEEK[d.getDay()]}`;
}
const COLORS = ["#E94F37", "#F5B841", "#2EC4A6", "#4A90D9", "#9B6DD6", "#F27BB5", "#5B8C5A", "#3A3A4A"];
const GOALS = ["坚持签到领奖励", "记录体重变化", "管好每一笔钱", "每天留一句心情", "集齐喜欢的装扮"];
const MOODS = [
{ name: "元气", emoji: "🌞"}, { name: "开心", emoji: "😊"}, { name: "平静", emoji: "🍃"},
{ name: "有点累", emoji: "🥱"}, { name: "低落", emoji: "🌧️"}, { name: "焦虑", emoji: "🌀"},
{ name: "满足", emoji: "🍰"}, { name: "期待", emoji: "✨"},
];
const EXPENSE_CATS = ["餐饮", "交通", "购物", "居住", "娱乐", "医疗", "学习", "其他"];
const INCOME_CATS = ["工资", "兼职", "奖金", "理财", "红包", "其他"];

const inputCls =
"w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]";
const labelCls = "mb-1 block text-sm font-medium text-[var(--dim)]";

export function App() {
const queryClient = useQueryClient();
const [tab, setTab] = useState<Tab>("home");
const [notice, setNotice] = useState("");
const state = useQuery({ queryKey: ["state", TODAY], queryFn: () => api.getState({ today: TODAY})});
const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"]});
const showMsg = (m: string) => {
setNotice(m);
window.setTimeout(() => setNotice(""), 3600);
};
const fail = () => showMsg("操作没成功，再试一次吧");

const checkIn = useMutation({
mutationFn: () => api.checkIn({ today: TODAY}),
onSuccess: (r) => showMsg(r.message),
onError: fail,
onSettled: invalidate,
});

if (state.isPending) {
return (
<div className="min-h-screen bg-[var(--bg)] px-4 py-16 text-center text-[var(--dim)]">
<Gift className="mx-auto mb-3 animate-pulse" size={40} />
正在打开你的奖励主页…
</div>
);
}
if (state.error ||!state.data) {
return (
<div className="min-h-screen bg-[var(--bg)] px-4 py-16 text-center">
<p className="mb-4 text-[var(--text)]">主页没打开成功</p>
<button type="button" onClick={() => state.refetch()} className="rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-white">
重新打开
</button>
</div>
);
}
const data = state.data;
const tabs: Array<{ id: Tab; name: string; icon: ReactNode}> = [
{ id: "home", name: "签到主页", icon: <Home size={19} />},
{ id: "shop", name: "兑换装扮", icon: <Shirt size={19} />},
{ id: "records", name: "生活记录", icon: <Scale size={19} />},
{ id: "achieve", name: "成就墙", icon: <Trophy size={19} />},
];

return (
<div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
<SafeAreaTopScrim backgroundColor="var(--bg)" />
<main className="mx-auto w-full max-w-3xl px-4 pb-28">
{tab === "home" && (
<HomeTab data={data} onCheckIn={() => checkIn.mutate()} checking={checkIn.isPending}
goShop={() => setTab("shop")} goRecords={() => setTab("records")} showMsg={showMsg} fail={fail} invalidate={invalidate} />
)}
{tab === "shop" && <ShopTab data={data} showMsg={showMsg} fail={fail} invalidate={invalidate} />}
{tab === "records" && <RecordsTab data={data} showMsg={showMsg} fail={fail} invalidate={invalidate} />}
{tab === "achieve" && <AchieveTab data={data} showMsg={showMsg} fail={fail} invalidate={invalidate} />}
</main>

<nav aria-label="主导航" className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)] pb-safe">
<div className="mx-auto grid max-w-3xl grid-cols-4">
{tabs.map((t) => (
<button key={t.id} type="button" aria-label={t.name} aria-current={tab === t.id? "page": undefined}
onClick={() => setTab(t.id)}
className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${tab === t.id? "text-[var(--accent)]": "text-[var(--dim)]"}`}>
{t.icon}
{t.name}
</button>
))}
</div>
</nav>

{notice && (
<div role="status" className="pop-in fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-2xl bg-[var(--hero-bg)] px-4 py-3 text-center font-medium text-[var(--hero-text)] shadow-xl">
{notice}
</div>
)}

{!data.profile.onboarded && (
<Onboarding showMsg={showMsg} fail={fail} invalidate={invalidate} />
)}
</div>
);
}

type Common = { showMsg: (m: string) => void; fail: () => void; invalidate: () => void};

function Onboarding({ showMsg, fail, invalidate}: Common) {
const [nickname, setNickname] = useState("");
const [charName, setCharName] = useState("");
const [color, setColor] = useState(COLORS[0]!);
const [goal, setGoal] = useState(GOALS[0]!);
const save = useMutation({
mutationFn: () => api.saveProfile({ nickname, charName, color, goal}),
onSuccess: (r) => showMsg(`欢迎你，${nickname.trim() || "新朋友"}！今天的奖励等你来领`),
onError: fail, onSettled: invalidate,
});
const sample = useMutation({
mutationFn: async () => {
if (nickname.trim() || charName.trim()) await api.saveProfile({ nickname, charName, color, goal});
return api.loadSample({ today: TODAY});
},
onSuccess: (r) => showMsg(r.message),
onError: fail, onSettled: invalidate,
});
const skip = useMutation({
mutationFn: () => api.skipOnboarding({}),
onSuccess: (r) => showMsg(r.message),
onError: fail, onSettled: invalidate,
});
return (
<div className="fixed inset-0 z-50 overflow-y-auto bg-black/55 p-4">
<div className="pop-in mx-auto my-8 w-full max-w-md rounded-3xl bg-[var(--surface)] p-6 shadow-2xl">
<div className="mb-1 flex items-center gap-2 text-[var(--accent)]">
<Gift size={22} /><span className="text-sm font-bold">每日登录奖励</span>
</div>
<h1 className="mb-2 text-2xl font-black">每天回来，都有奖励</h1>
<p className="mb-5 text-sm leading-6 text-[var(--dim)]">
签到领金币和换装券，兑换装扮打扮你的角色，顺手记体重、家计簿和心情，连续登录点亮成就。先填一点你的信息，之后随时能在主页底部改。
</p>
<label className={labelCls} htmlFor="ob-nick">你的昵称</label>
<input id="ob-nick" {...FIELDS.saveProfile.nickname} className={`${inputCls} mb-3`} placeholder="例如：小林"
value={nickname} onChange={(e) => setNickname(e.target.value)} />
<label className={labelCls} htmlFor="ob-char">角色名字</label>
<input id="ob-char" {...FIELDS.saveProfile.charName} className={`${inputCls} mb-3`} placeholder="例如：团团"
value={charName} onChange={(e) => setCharName(e.target.value)} />
<span className={labelCls}>角色颜色</span>
<div className="mb-3 flex flex-wrap gap-2">
{COLORS.map((c) => (
<button key={c} type="button" aria-label={`选择颜色 ${c}`} onClick={() => setColor(c)}
className={`h-10 w-10 rounded-full ${color === c? "ring-4 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]": ""}`}
style={{ backgroundColor: c}} />
))}
</div>
<span className={labelCls}>你最想坚持的事</span>
<div className="mb-5 flex flex-wrap gap-2">
{GOALS.map((g) => (
<button key={g} type="button" aria-label={`目标 ${g}`} onClick={() => setGoal(g)}
className={`rounded-full px-3 py-1.5 text-sm font-medium ${goal === g? "bg-[var(--accent)] text-white": "bg-[var(--surface2)] text-[var(--dim)]"}`}>
{g}
</button>
))}
</div>
<button type="button" disabled={save.isPending} onClick={() => save.mutate()}
className="mb-2 w-full rounded-2xl bg-[var(--accent)] py-3 text-lg font-black text-white disabled:opacity-60">
保存并开始签到
</button>
<button type="button" disabled={sample.isPending} onClick={() => sample.mutate()}
className="mb-2 w-full rounded-2xl border border-[var(--border)] py-3 font-bold text-[var(--text)] disabled:opacity-60">
载入示例数据看看
</button>
<button type="button" disabled={skip.isPending} onClick={() => skip.mutate()}
className="w-full py-2 text-sm font-medium text-[var(--dim)]">
先逛逛，跳过
</button>
<p className="mt-2 text-xs leading-5 text-[var(--dim)]">示例数据都标着，看懂用法后可在主页底部一键清空，不影响你自己的记录。</p>
</div>
</div>
);
}

function WalletChips({ data, light}: { data: State; light?: boolean}) {
const cls = light
? "flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 font-bold text-[var(--hero-text)]"
: "flex items-center gap-1.5 rounded-full bg-[var(--gold-bg)] px-3 py-1.5 font-bold text-[var(--text)]";
return (
<div className="flex flex-wrap gap-2">
<span className={cls}><Coins size={17} className="text-[var(--gold)]" />{data.wallet.coins} 金币</span>
<span className={cls}><Ticket size={17} className="text-[var(--mint)]" />{data.wallet.tickets} 换装券</span>
<span className={cls}><Flame size={17} className="text-[var(--accent)]" />连续 {data.streak} 天</span>
</div>
);
}

function HomeTab({ data, onCheckIn, checking, goShop, goRecords, showMsg, fail, invalidate}:
{ data: State; onCheckIn: () => void; checking: boolean; goShop: () => void; goRecords: () => void} & Common) {
const name = data.profile.nickname || "朋友";
const charName = data.profile.charName || "小伙伴";
const todayMood = data.moods.find((m) => m.dateKey === TODAY);
const latestWeight = data.weights[0];
const todaySpend = data.ledger.filter((l) => l.dateKey === TODAY && l.kind === "expense")
.reduce((s, l) => s + l.amount, 0);
return (
<div className="pt-4">
<section className="overflow-hidden rounded-3xl bg-[var(--hero-bg)] p-5 text-[var(--hero-text)] shadow-lg">
<div className="mb-1 flex items-start justify-between gap-3">
<div>
<p className="text-sm text-[var(--hero-dim)]">{fmtDay(TODAY)} · {name}，欢迎回来</p>
<h1 className="mt-1 text-2xl font-black leading-tight">
{data.checkedToday? "今日奖励已到账 🎉": "今日奖励等你来领"}
</h1>
</div>
<div className="float-y text-5xl" aria-hidden>{data.checkedToday? "🎁": "🧧"}</div>
</div>
<div className="my-4 flex items-end gap-4">
<div>
<div className="flex items-center gap-1 text-5xl font-black tabular-nums">
<Flame size={36} className="text-[var(--accent)]" />{data.streak}
</div>
<p className="mt-1 text-sm text-[var(--hero-dim)]">连续登录天数{data.checkedToday? "": "（签到后 +1）"}</p>
</div>
<div className="pb-1 text-sm leading-6">
<p>第 {data.todayReward.dayInCycle} 天奖励</p>
<p className="font-bold text-[var(--gold)]">
金币 +{data.todayReward.coins}
{data.todayReward.tickets > 0 && <span className="text-[var(--mint)]"> · 换装券 +{data.todayReward.tickets}</span>}
</p>
</div>
</div>
<WalletChips data={data} light />
<button type="button" onClick={onCheckIn} disabled={checking || data.checkedToday}
aria-label={data.checkedToday? "今日已签到": "立即签到领奖励"}
className="mt-4 w-full rounded-2xl bg-[var(--accent)] py-3.5 text-lg font-black text-white shadow-md transition active:scale-[0.98] disabled:bg-white/20 disabled:text-[var(--hero-dim)]">
{data.checkedToday? "✓ 今日已签到，明天见": checking? "签到中…": "立即签到领奖励"}
</button>
<div className="mt-4 grid grid-cols-7 gap-1.5" aria-label="七天奖励循环">
{data.cycle.map((r, i) => {
const day = i + 1;
const isToday = day === data.todayReward.dayInCycle;
const done = day < data.todayReward.dayInCycle || (isToday && data.checkedToday);
return (
<div key={day} className={`rounded-xl px-1 py-2 text-center text-xs ${isToday? "bg-[var(--accent)] font-black text-white": done? "bg-white/25 text-[var(--hero-text)]": "bg-white/10 text-[var(--hero-dim)]"}`}>
<div>{done &&!isToday? "✓": `第${day}天`}</div>
<div className="mt-0.5 font-bold tabular-nums">🪙{r.coins}</div>
{r.tickets > 0 && <div className="tabular-nums">🎟️×{r.tickets}</div>}
</div>
);
})}
</div>
<p className="mt-3 text-xs leading-5 text-[var(--hero-dim)]">7 天一循环：第 3、5 天送换装券，第 7 天大奖 150 金币 + 2 张券。断签后从第 1 天重新开始。</p>
</section>

<section className="mt-5 grid grid-cols-3 gap-2.5">
<button type="button" onClick={goRecords} aria-label="去记录今日心情" className="rounded-2xl bg-[var(--surface)] p-3 text-left shadow-sm">
<Smile size={20} className="mb-1.5 text-[var(--accent)]" />
<p className="text-sm font-bold">今日心情</p>
<p className="mt-0.5 truncate text-xs text-[var(--dim)]">{todayMood? `${todayMood.mood} · ${todayMood.score}分`: "还没记，点我记"}</p>
</button>
<button type="button" onClick={goRecords} aria-label="去记录体重" className="rounded-2xl bg-[var(--surface)] p-3 text-left shadow-sm">
<Scale size={20} className="mb-1.5 text-[var(--mint)]" />
<p className="text-sm font-bold">最近体重</p>
<p className="mt-0.5 truncate text-xs text-[var(--dim)]">{latestWeight? `${latestWeight.kg} kg`: "还没记，点我记"}</p>
</button>
<button type="button" onClick={goRecords} aria-label="去记家计簿" className="rounded-2xl bg-[var(--surface)] p-3 text-left shadow-sm">
<Wallet size={20} className="mb-1.5 text-[var(--gold)]" />
<p className="text-sm font-bold">今日支出</p>
<p className="mt-0.5 truncate text-xs text-[var(--dim)]">¥{todaySpend.toFixed(todaySpend % 1? 2: 0)}</p>
</button>
</section>

<Calendar data={data} />

<section className="mt-5 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<div className="flex items-center justify-between gap-3">
<div>
<h2 className="text-lg font-black">{charName}的衣橱</h2>
<p className="mt-1 text-sm text-[var(--dim)]">已拥有 {data.owned.length} / {data.catalog.length} 件装扮，金币和换装券都能兑换。</p>
</div>
<button type="button" onClick={goShop} aria-label="去兑换装扮"
className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2 font-bold text-white">
去兑换
</button>
</div>
<div className="mt-3 flex flex-wrap gap-2 text-2xl" aria-hidden>
{data.catalog.slice(0, 9).map((c) => (
<span key={c.key} className={data.owned.some((o) => o.itemKey === c.key)? "": "opacity-30 grayscale"}>{c.emoji}</span>
))}
</div>
</section>

<ProfileSection data={data} showMsg={showMsg} fail={fail} invalidate={invalidate} />
</div>
);
}

function Calendar({ data}: { data: State}) {
const now = new Date();
const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth()});
const checked = useMemo(() => new Map(data.checkins.map((c) => [c.dateKey, c])), [data.checkins]);
const first = new Date(cursor.y, cursor.m, 1);
const startBlank = (first.getDay() + 6) % 7; // 周一开头
const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
const monthCount = data.checkins.filter((c) => c.dateKey.startsWith(`${cursor.y}-${String(cursor.m + 1).padStart(2, "0")}`)).length;
const move = (d: number) => setCursor((c) => {
const nd = new Date(c.y, c.m + d, 1);
return { y: nd.getFullYear(), m: nd.getMonth()};
});
return (
<section className="mt-5 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<div className="mb-3 flex items-center justify-between">
<h2 className="flex items-center gap-2 text-lg font-black">
<CalendarCheck size={20} className="text-[var(--accent)]" />签到日历
</h2>
<div className="flex items-center gap-1">
<button type="button" aria-label="上个月" onClick={() => move(-1)} className="rounded-full bg-[var(--surface2)] p-1.5"><ChevronLeft size={18} /></button>
<span className="min-w-24 text-center font-bold tabular-nums">{cursor.y}年{cursor.m + 1}月</span>
<button type="button" aria-label="下个月" onClick={() => move(1)} className="rounded-full bg-[var(--surface2)] p-1.5"><ChevronRight size={18} /></button>
</div>
</div>
<p className="mb-3 text-sm text-[var(--dim)]">本月已签到 {monthCount} 天 · 累计 {data.totalCheckins} 天 · 最高连续 {data.maxStreak} 天</p>
<div className="grid grid-cols-7 gap-1.5 text-center text-xs font-bold text-[var(--dim)]">
{["一", "二", "三", "四", "五", "六", "日"].map((w) => <div key={w} className="py-1">周{w}</div>)}
</div>
<div className="grid grid-cols-7 gap-1.5">
{Array.from({ length: startBlank}).map((_, i) => <div key={`b${i}`} />)}
{Array.from({ length: daysInMonth}).map((_, i) => {
const day = i + 1;
const key = `${cursor.y}-${String(cursor.m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
const row = checked.get(key);
const isToday = key === TODAY;
return (
<div key={key} aria-label={`${cursor.m + 1}月${day}日${row? ` 已签到 金币${row.coins}`: ""}${isToday? " 今天": ""}`}
className={`flex aspect-square flex-col items-center justify-center rounded-xl text-sm tabular-nums ${
row? "bg-[var(--gold-bg)] font-black text-[var(--text)]": "bg-[var(--surface2)] text-[var(--dim)]"
} ${isToday? "ring-2 ring-[var(--accent)]": ""}`}>
<span>{day}</span>
<span className="text-[10px] leading-3">{row? (row.tickets > 0? "🎟️": "🪙"): isToday? "今天": ""}</span>
</div>
);
})}
</div>
</section>
);
}

function ShopTab({ data, showMsg, fail, invalidate}: { data: State} & Common) {
const [cat, setCat] = useState("全部");
const cats = ["全部", "帽子", "服装", "配饰", "房间"];
const ownedMap = new Map(data.owned.map((o) => [o.itemKey, o]));
const equipped = data.catalog.filter((c) => ownedMap.get(c.key)?.equipped);
const byCat = (name: string) => equipped.find((c) => c.category === name);
const redeem = useMutation({
mutationFn: (itemKey: string) => api.redeem({ itemKey, today: TODAY}),
onSuccess: (r) => showMsg(r.message), onError: fail, onSettled: invalidate,
});
const toggle = useMutation({
mutationFn: (itemKey: string) => api.toggleEquip({ itemKey}),
onSuccess: (r) => showMsg(r.message), onError: fail, onSettled: invalidate,
});
const items = data.catalog.filter((c) => cat === "全部" || c.category === cat);
return (
<div className="pt-4">
<section className="relative overflow-hidden rounded-3xl bg-[var(--hero-bg)] p-5 text-center text-[var(--hero-text)] shadow-lg">
<p className="text-sm text-[var(--hero-dim)]">{data.profile.charName || "小伙伴"} · 当前造型</p>
<div className="relative mx-auto my-4 h-36 w-36">
<div className="flex h-36 w-36 items-center justify-center rounded-full text-7xl shadow-inner"
style={{ backgroundColor: data.profile.color}} aria-label="角色头像">
🐰
</div>
{byCat("帽子") && <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-4xl" aria-hidden>{byCat("帽子")!.emoji}</span>}
{byCat("服装") && <span className="absolute -bottom-2 -left-3 text-4xl" aria-hidden>{byCat("服装")!.emoji}</span>}
{byCat("配饰") && <span className="absolute -bottom-2 -right-3 text-4xl" aria-hidden>{byCat("配饰")!.emoji}</span>}
{byCat("房间") && <span className="absolute -right-4 top-2 text-3xl" aria-hidden>{byCat("房间")!.emoji}</span>}
</div>
<p className="mb-3 text-sm text-[var(--hero-dim)]">
{equipped.length? `穿着：${equipped.map((c) => c.name).join("、")}`: "还没穿装扮，兑换第一件吧"}
</p>
<div className="flex justify-center"><WalletChips data={data} light /></div>
</section>

<div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="装扮分类">
{cats.map((c) => (
<button key={c} type="button" role="tab" aria-selected={cat === c} aria-label={`分类 ${c}`} onClick={() => setCat(c)}
className={`rounded-full px-4 py-2 font-bold ${cat === c? "bg-[var(--accent)] text-white": "bg-[var(--surface)] text-[var(--dim)]"}`}>
{c}
</button>
))}
</div>

<section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
{items.map((item) => {
const owned = ownedMap.get(item.key);
const afford = data.wallet.coins >= item.coins && data.wallet.tickets >= item.tickets;
return (
<article key={item.key} className="flex flex-col rounded-3xl bg-[var(--surface)] p-4 shadow-sm">
<div className="mb-2 flex items-start justify-between">
<span className="text-4xl" aria-hidden>{item.emoji}</span>
<span className={`rounded-full px-2 py-0.5 text-xs font-bold ${
item.rarity === "传说"? "bg-[var(--gold-bg)] text-[var(--gold)]"
: item.rarity === "稀有"? "bg-[var(--surface2)] text-[var(--accent)]"
: "bg-[var(--surface2)] text-[var(--dim)]"}`}>{item.rarity}</span>
</div>
<h3 className="font-black leading-snug">{item.name}</h3>
<p className="mb-3 text-xs text-[var(--dim)]">{item.category}{owned?.isSample? " · ": ""}</p>
<p className="mb-3 mt-auto font-bold tabular-nums">
{item.coins > 0 && <span>🪙 {item.coins} 金币</span>}
{item.tickets > 0 && <span>🎟️ {item.tickets} 换装券</span>}
</p>
{owned? (
<button type="button" disabled={toggle.isPending} onClick={() => toggle.mutate(item.key)}
aria-label={`${owned.equipped? "卸下": "穿上"} ${item.name}`}
className={`rounded-xl py-2.5 font-black ${owned.equipped? "bg-[var(--mint)] text-white": "bg-[var(--surface2)] text-[var(--text)]"}`}>
{owned.equipped? "✓ 穿着中 · 卸下": "穿上"}
</button>
): (
<button type="button" disabled={redeem.isPending} onClick={() => redeem.mutate(item.key)}
aria-label={`兑换 ${item.name}`}
className={`rounded-xl py-2.5 font-black text-white ${afford? "bg-[var(--accent)]": "bg-[var(--dim)] opacity-70"}`}>
{afford? "兑换": item.tickets > 0? "换装券不够": "金币不够"}
</button>
)}
</article>
);
})}
</section>
<p className="mt-4 text-center text-sm text-[var(--dim)]">金币靠每天签到攒，换装券在第 3、5、7 天发放。同类装扮同时只穿一件。</p>
</div>
);
}

function RecordsTab({ data, showMsg, fail, invalidate}: { data: State} & Common) {
const [sub, setSub] = useState<RecordTab>("mood");
const subs: Array<{ id: RecordTab; name: string; icon: ReactNode}> = [
{ id: "mood", name: "心情", icon: <Smile size={18} />},
{ id: "weight", name: "体重", icon: <Scale size={18} />},
{ id: "ledger", name: "家计簿", icon: <Wallet size={18} />},
];
return (
<div className="pt-4">
<h1 className="mb-1 text-2xl font-black">生活记录</h1>
<p className="mb-4 text-sm text-[var(--dim)]">签到之外，把体重、钱和心情也留在这里，慢慢看变化。</p>
<div className="mb-4 grid grid-cols-3 gap-2" role="tablist" aria-label="记录类型">
{subs.map((s) => (
<button key={s.id} type="button" role="tab" aria-selected={sub === s.id} aria-label={`${s.name}记录`} onClick={() => setSub(s.id)}
className={`flex items-center justify-center gap-1.5 rounded-2xl py-3 font-black ${sub === s.id? "bg-[var(--accent)] text-white": "bg-[var(--surface)] text-[var(--dim)]"}`}>
{s.icon}{s.name}
</button>
))}
</div>
{sub === "mood" && <MoodSection data={data} showMsg={showMsg} fail={fail} invalidate={invalidate} />}
{sub === "weight" && <WeightSection data={data} showMsg={showMsg} fail={fail} invalidate={invalidate} />}
{sub === "ledger" && <LedgerSection data={data} showMsg={showMsg} fail={fail} invalidate={invalidate} />}
</div>
);
}

function DeleteBtn({ label, onClick}: { label: string; onClick: () => void}) {
return (
<button type="button" aria-label={label} onClick={onClick}
className="shrink-0 rounded-full bg-[var(--surface2)] p-2 text-[var(--dim)]">
<Trash2 size={16} />
</button>
);
}

function MoodSection({ data, showMsg, fail, invalidate}: { data: State} & Common) {
const [mood, setMood] = useState("开心");
const [score, setScore] = useState(4);
const [note, setNote] = useState("");
const [dateKey, setDateKey] = useState(TODAY);
const add = useMutation({
mutationFn: () => api.addMood({ dateKey, mood, score, note}),
onSuccess: (r) => { showMsg(r.message); setNote("");}, onError: fail, onSettled: invalidate,
});
const del = useMutation({
mutationFn: (id: number) => api.deleteRecord({ kind: "mood", id}),
onSuccess: (r) => showMsg(r.message), onError: fail, onSettled: invalidate,
});
const avg = data.moods.length? (data.moods.reduce((s, m) => s + m.score, 0) / data.moods.length).toFixed(1): "—";
const submit = (e: FormEvent) => { e.preventDefault(); add.mutate();};
return (
<div>
<form onSubmit={submit} className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<h2 className="mb-3 font-black">今天的心情怎么样？</h2>
<div className="mb-3 flex flex-wrap gap-2">
{MOODS.map((m) => (
<button key={m.name} type="button" aria-label={`心情 ${m.name}`} onClick={() => setMood(m.name)}
className={`rounded-full px-3 py-2 font-bold ${mood === m.name? "bg-[var(--accent)] text-white": "bg-[var(--surface2)] text-[var(--dim)]"}`}>
{m.emoji} {m.name}
</button>
))}
</div>
<span className={labelCls}>状态打分（1 低落 — 5 极佳）</span>
<div className="mb-3 flex gap-2">
{[1, 2, 3, 4, 5].map((n) => (
<button key={n} type="button" aria-label={`状态 ${n} 分`} onClick={() => setScore(n)}
className={`h-11 w-11 rounded-full text-lg font-black tabular-nums ${score === n? "bg-[var(--gold)] text-white": "bg-[var(--surface2)] text-[var(--dim)]"}`}>
{n}
</button>
))}
</div>
<label className={labelCls} htmlFor="mood-date">日期</label>
<input id="mood-date" type="date" className={`${inputCls} mb-3`} value={dateKey} max={TODAY}
onChange={(e) => setDateKey(e.target.value)} />
<label className={labelCls} htmlFor="mood-note">留一句话（可选）</label>
<input id="mood-note" {...FIELDS.addMood.note} className={`${inputCls} mb-4`} placeholder="例如：散步回来神清气爽"
value={note} onChange={(e) => setNote(e.target.value)} />
<button type="submit" disabled={add.isPending} className="w-full rounded-2xl bg-[var(--accent)] py-3 font-black text-white disabled:opacity-60">
记录心情
</button>
</form>
<p className="mb-2 mt-5 text-sm text-[var(--dim)]">共 {data.moods.length} 条 · 平均状态 {avg} 分</p>
<ul className="space-y-2">
{data.moods.map((m) => (
<li key={m.id} className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] p-3.5 shadow-sm">
<span className="text-2xl" aria-hidden>{MOODS.find((x) => x.name === m.mood)?.emoji?? "💭"}</span>
<div className="min-w-0 flex-1">
<p className="font-bold">{m.mood} <span className="text-[var(--gold)]">{"★".repeat(m.score)}{"☆".repeat(5 - m.score)}</span></p>
<p className="truncate text-sm text-[var(--dim)]">{fmtDay(m.dateKey)}{m.note? ` · ${m.note}`: ""}</p>
</div>
<DeleteBtn label={`删除 ${fmtDay(m.dateKey)} 的心情记录`} onClick={() => del.mutate(m.id)} />
</li>
))}
{data.moods.length === 0 && <li className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-[var(--dim)]">还没有心情记录，记下今天的第一条吧。</li>}
</ul>
</div>
);
}

function WeightSection({ data, showMsg, fail, invalidate}: { data: State} & Common) {
const [kg, setKg] = useState("");
const [note, setNote] = useState("");
const [dateKey, setDateKey] = useState(TODAY);
const [error, setError] = useState("");
const add = useMutation({
mutationFn: () => api.addWeight({ dateKey, kg: Number(kg), note}),
onSuccess: (r) => { showMsg(r.message); setKg(""); setNote(""); setError("");},
onError: fail, onSettled: invalidate,
});
const del = useMutation({
mutationFn: (id: number) => api.deleteRecord({ kind: "weight", id}),
onSuccess: (r) => showMsg(r.message), onError: fail, onSettled: invalidate,
});
const submit = (e: FormEvent) => {
e.preventDefault();
const v = Number(kg);
if (!kg || Number.isNaN(v) || v < 20 || v > 300) { setError("请填一个 20–300 之间的体重（kg）"); return;}
add.mutate();
};
const latest = data.weights[0];
const prev = data.weights[1];
const diff = latest && prev? latest.kg - prev.kg: null;
const chart = [...data.weights].slice(0, 14).reverse();
const min = chart.length? Math.min(...chart.map((w) => w.kg)): 0;
const max = chart.length? Math.max(...chart.map((w) => w.kg)): 1;
return (
<div>
<section className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<div className="flex items-end justify-between">
<div>
<p className="text-sm text-[var(--dim)]">最近体重</p>
<p className="text-4xl font-black tabular-nums">{latest? `${latest.kg} kg`: "—"}</p>
</div>
{diff!== null && (
<p className={`rounded-full px-3 py-1 font-bold tabular-nums ${diff <= 0? "bg-[var(--surface2)] text-[var(--mint)]": "bg-[var(--gold-bg)] text-[var(--gold)]"}`}>
较上次 {diff > 0? "+": ""}{diff.toFixed(1)} kg
</p>
)}
</div>
{chart.length > 1 && (
<div className="mt-4 flex h-24 items-end gap-1.5" aria-label="最近体重趋势图">
{chart.map((w) => {
const h = max === min? 60: 25 + ((w.kg - min) / (max - min)) * 70;
return (
<div key={w.id} className="flex flex-1 flex-col items-center gap-1">
<span className="text-[10px] tabular-nums text-[var(--dim)]">{w.kg}</span>
<div className="w-full rounded-t-lg bg-[var(--mint)]" style={{ height: `${h}%`}} />
<span className="text-[10px] tabular-nums text-[var(--dim)]">{w.dateKey.slice(5).replace("-", "/")}</span>
</div>
);
})}
</div>
)}
</section>
<form onSubmit={submit} className="mt-4 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<h2 className="mb-3 font-black">记一次体重</h2>
<div className="grid grid-cols-2 gap-3">
<div>
<label className={labelCls} htmlFor="weight-kg">体重（kg）</label>
<input id="weight-kg" {...FIELDS.addWeight.kg} className={inputCls} placeholder="例如：61.5" inputMode="decimal"
value={kg} onChange={(e) => setKg(e.target.value)} />
</div>
<div>
<label className={labelCls} htmlFor="weight-date">日期</label>
<input id="weight-date" type="date" className={inputCls} value={dateKey} max={TODAY}
onChange={(e) => setDateKey(e.target.value)} />
</div>
</div>
{error && <p role="alert" className="mt-2 text-sm font-medium text-[var(--accent)]">{error}</p>}
<label className={`${labelCls} mt-3`} htmlFor="weight-note">备注（可选）</label>
<input id="weight-note" {...FIELDS.addWeight.note} className={`${inputCls} mb-4`} placeholder="例如：晨起称重"
value={note} onChange={(e) => setNote(e.target.value)} />
<button type="submit" disabled={add.isPending} className="w-full rounded-2xl bg-[var(--accent)] py-3 font-black text-white disabled:opacity-60">
记录体重
</button>
</form>
<ul className="mt-4 space-y-2">
{data.weights.map((w) => (
<li key={w.id} className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] p-3.5 shadow-sm">
<div className="flex-1">
<p className="font-black tabular-nums">{w.kg} kg</p>
<p className="truncate text-sm text-[var(--dim)]">{fmtDay(w.dateKey)}{w.note? ` · ${w.note}`: ""}</p>
</div>
<DeleteBtn label={`删除 ${fmtDay(w.dateKey)} 的体重记录`} onClick={() => del.mutate(w.id)} />
</li>
))}
{data.weights.length === 0 && <li className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-[var(--dim)]">还没有体重记录，称一次记下来吧。</li>}
</ul>
</div>
);
}

function LedgerSection({ data, showMsg, fail, invalidate}: { data: State} & Common) {
const [kind, setKind] = useState<"income" | "expense">("expense");
const [category, setCategory] = useState("餐饮");
const [amount, setAmount] = useState("");
const [note, setNote] = useState("");
const [dateKey, setDateKey] = useState(TODAY);
const [error, setError] = useState("");
const add = useMutation({
mutationFn: () => api.addLedger({ dateKey, kind, category, amount: Number(amount), note}),
onSuccess: (r) => { showMsg(r.message); setAmount(""); setNote(""); setError("");},
onError: fail, onSettled: invalidate,
});
const del = useMutation({
mutationFn: (id: number) => api.deleteRecord({ kind: "ledger", id}),
onSuccess: (r) => showMsg(r.message), onError: fail, onSettled: invalidate,
});
const submit = (e: FormEvent) => {
e.preventDefault();
const v = Number(amount);
if (!amount || Number.isNaN(v) || v <= 0) { setError("请填一个大于 0 的金额"); return;}
add.mutate();
};
const monthPrefix = TODAY.slice(0, 7);
const monthRows = data.ledger.filter((l) => l.dateKey.startsWith(monthPrefix));
const income = monthRows.filter((l) => l.kind === "income").reduce((s, l) => s + l.amount, 0);
const expense = monthRows.filter((l) => l.kind === "expense").reduce((s, l) => s + l.amount, 0);
const cats = kind === "expense"? EXPENSE_CATS: INCOME_CATS;
const money = (n: number) => `¥${n.toFixed(n % 1? 2: 0)}`;
return (
<div>
<section className="grid grid-cols-3 gap-2.5">
<div className="rounded-2xl bg-[var(--surface)] p-3.5 text-center shadow-sm">
<p className="text-xs text-[var(--dim)]">本月收入</p>
<p className="mt-1 font-black tabular-nums text-[var(--mint)]">{money(income)}</p>
</div>
<div className="rounded-2xl bg-[var(--surface)] p-3.5 text-center shadow-sm">
<p className="text-xs text-[var(--dim)]">本月支出</p>
<p className="mt-1 font-black tabular-nums text-[var(--accent)]">{money(expense)}</p>
</div>
<div className="rounded-2xl bg-[var(--surface)] p-3.5 text-center shadow-sm">
<p className="text-xs text-[var(--dim)]">本月结余</p>
<p className="mt-1 font-black tabular-nums">{money(income - expense)}</p>
</div>
</section>
<form onSubmit={submit} className="mt-4 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<h2 className="mb-3 font-black">记一笔</h2>
<div className="mb-3 grid grid-cols-2 gap-2">
<button type="button" aria-label="记支出" onClick={() => { setKind("expense"); setCategory("餐饮");}}
className={`rounded-xl py-2.5 font-black ${kind === "expense"? "bg-[var(--accent)] text-white": "bg-[var(--surface2)] text-[var(--dim)]"}`}>支出</button>
<button type="button" aria-label="记收入" onClick={() => { setKind("income"); setCategory("工资");}}
className={`rounded-xl py-2.5 font-black ${kind === "income"? "bg-[var(--mint)] text-white": "bg-[var(--surface2)] text-[var(--dim)]"}`}>收入</button>
</div>
<div className="mb-3 flex flex-wrap gap-2">
{cats.map((c) => (
<button key={c} type="button" aria-label={`分类 ${c}`} onClick={() => setCategory(c)}
className={`rounded-full px-3 py-1.5 text-sm font-bold ${category === c? "bg-[var(--hero-bg)] text-[var(--hero-text)]": "bg-[var(--surface2)] text-[var(--dim)]"}`}>{c}</button>
))}
</div>
<div className="grid grid-cols-2 gap-3">
<div>
<label className={labelCls} htmlFor="ledger-amount">金额（元）</label>
<input id="ledger-amount" {...FIELDS.addLedger.amount} className={inputCls} placeholder="例如：38" inputMode="decimal"
value={amount} onChange={(e) => setAmount(e.target.value)} />
</div>
<div>
<label className={labelCls} htmlFor="ledger-date">日期</label>
<input id="ledger-date" type="date" className={inputCls} value={dateKey} max={TODAY}
onChange={(e) => setDateKey(e.target.value)} />
</div>
</div>
{error && <p role="alert" className="mt-2 text-sm font-medium text-[var(--accent)]">{error}</p>}
<label className={`${labelCls} mt-3`} htmlFor="ledger-note">备注（可选）</label>
<input id="ledger-note" {...FIELDS.addLedger.note} className={`${inputCls} mb-4`} placeholder="例如：和朋友吃午餐"
value={note} onChange={(e) => setNote(e.target.value)} />
<button type="submit" disabled={add.isPending} className="w-full rounded-2xl bg-[var(--accent)] py-3 font-black text-white disabled:opacity-60">
记入家计簿
</button>
</form>
<ul className="mt-4 space-y-2">
{data.ledger.map((l) => (
<li key={l.id} className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] p-3.5 shadow-sm">
<div className="min-w-0 flex-1">
<p className="font-bold">{l.category}{l.note? <span className="font-normal text-[var(--dim)]"> · {l.note}</span>: null}</p>
<p className="text-sm text-[var(--dim)]">{fmtDay(l.dateKey)}</p>
</div>
<p className={`font-black tabular-nums ${l.kind === "income"? "text-[var(--mint)]": "text-[var(--accent)]"}`}>
{l.kind === "income"? "+": "-"}{money(l.amount)}
</p>
<DeleteBtn label={`删除 ${l.category} ${money(l.amount)} 这笔账`} onClick={() => del.mutate(l.id)} />
</li>
))}
{data.ledger.length === 0 && <li className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-[var(--dim)]">家计簿还空着，记下今天的第一笔吧。</li>}
</ul>
</div>
);
}

function AchieveTab({ data, showMsg, fail, invalidate}: { data: State} & Common) {
const unlocked = data.achievements.filter((a) => a.unlocked).length;
return (
<div className="pt-4">
<section className="rounded-3xl bg-[var(--hero-bg)] p-5 text-[var(--hero-text)] shadow-lg">
<h1 className="flex items-center gap-2 text-2xl font-black"><Trophy className="text-[var(--gold)]" />成就墙</h1>
<p className="mt-1 text-sm text-[var(--hero-dim)]">已点亮 {unlocked} / {data.achievements.length} 枚成就</p>
<div className="mt-4 grid grid-cols-4 gap-2 text-center">
{[
{ v: data.streak, label: "当前连续"},
{ v: data.maxStreak, label: "最高连续"},
{ v: data.totalCheckins, label: "累计签到"},
{ v: data.wallet.earnedCoins, label: "累计金币"},
].map((s) => (
<div key={s.label} className="rounded-2xl bg-white/10 px-1 py-3">
<p className="text-xl font-black tabular-nums">{s.v}</p>
<p className="mt-0.5 text-xs text-[var(--hero-dim)]">{s.label}</p>
</div>
))}
</div>
<div className="mt-4"><WalletChips data={data} light /></div>
</section>
<section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
{data.achievements.map((a) => (
<article key={a.id} className={`rounded-3xl p-4 shadow-sm ${a.unlocked? "bg-[var(--gold-bg)]": "bg-[var(--surface)] opacity-75"}`}>
<div className="mb-2 flex items-start justify-between">
<span className={`text-3xl ${a.unlocked? "": "grayscale"}`} aria-hidden>{a.emoji}</span>
{a.unlocked
? <span className="flex items-center gap-0.5 rounded-full bg-[var(--gold)] px-2 py-0.5 text-xs font-black text-white"><Check size={12} />已达成</span>
: <Lock size={16} className="text-[var(--dim)]" />}
</div>
<h3 className="font-black">{a.name}</h3>
<p className="mb-3 mt-0.5 text-xs leading-5 text-[var(--dim)]">{a.desc}</p>
<div className="h-2 overflow-hidden rounded-full bg-[var(--surface2)]" aria-label={`${a.name} 进度 ${Math.min(a.current, a.target)} / ${a.target}`}>
<div className="h-full rounded-full bg-[var(--gold)]" style={{ width: `${Math.min(100, (a.current / a.target) * 100)}%`}} />
</div>
<p className="mt-1.5 text-xs font-bold tabular-nums text-[var(--dim)]">{Math.min(a.current, a.target)} / {a.target}</p>
</article>
))}
</section>
<ProfileSection data={data} showMsg={showMsg} fail={fail} invalidate={invalidate} />
</div>
);
}

function ProfileSection({ data, showMsg, fail, invalidate}: { data: State} & Common) {
const p = data.profile;
return (
<ProfileForm key={`${p.nickname}|${p.charName}|${p.color}|${p.goal}|${data.hasSample}`}
data={data} showMsg={showMsg} fail={fail} invalidate={invalidate} />
);
}

function ProfileForm({ data, showMsg, fail, invalidate}: { data: State} & Common) {
const [nickname, setNickname] = useState(data.profile.nickname);
const [charName, setCharName] = useState(data.profile.charName);
const [color, setColor] = useState(data.profile.color);
const [goal, setGoal] = useState(data.profile.goal || GOALS[0]!);
const save = useMutation({
mutationFn: () => api.saveProfile({ nickname, charName, color, goal}),
onSuccess: (r) => showMsg(r.message), onError: fail, onSettled: invalidate,
});
const sample = useMutation({
mutationFn: () => api.loadSample({ today: TODAY}),
onSuccess: (r) => showMsg(r.message), onError: fail, onSettled: invalidate,
});
const clear = useMutation({
mutationFn: () => api.clearSample({}),
onSuccess: (r) => showMsg(r.message), onError: fail, onSettled: invalidate,
});
return (
<section className="mt-5 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<h2 className="mb-1 flex items-center gap-2 text-lg font-black"><Sparkles size={19} className="text-[var(--accent)]" />我的资料与示例</h2>
<p className="mb-4 text-sm text-[var(--dim)]">目标：{data.profile.goal || "还没选"} · 数据只存在你自己的空间里。</p>
<div className="grid grid-cols-2 gap-3">
<div>
<label className={labelCls} htmlFor="pf-nick">昵称</label>
<input id="pf-nick" {...FIELDS.saveProfile.nickname} className={inputCls} placeholder="例如：小林"
value={nickname} onChange={(e) => setNickname(e.target.value)} />
</div>
<div>
<label className={labelCls} htmlFor="pf-char">角色名字</label>
<input id="pf-char" {...FIELDS.saveProfile.charName} className={inputCls} placeholder="例如：团团"
value={charName} onChange={(e) => setCharName(e.target.value)} />
</div>
</div>
<span className={`${labelCls} mt-3`}>角色颜色</span>
<div className="mb-3 flex flex-wrap gap-2">
{COLORS.map((c) => (
<button key={c} type="button" aria-label={`资料颜色 ${c}`} onClick={() => setColor(c)}
className={`h-9 w-9 rounded-full ${color === c? "ring-4 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]": ""}`}
style={{ backgroundColor: c}} />
))}
</div>
<span className={labelCls}>最想坚持的事</span>
<div className="mb-4 flex flex-wrap gap-2">
{GOALS.map((g) => (
<button key={g} type="button" aria-label={`资料目标 ${g}`} onClick={() => setGoal(g)}
className={`rounded-full px-3 py-1.5 text-sm font-medium ${goal === g? "bg-[var(--accent)] text-white": "bg-[var(--surface2)] text-[var(--dim)]"}`}>{g}</button>
))}
</div>
<div className="flex flex-wrap gap-2">
<button type="button" disabled={save.isPending} onClick={() => save.mutate()}
className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-black text-white disabled:opacity-60">保存资料</button>
{!data.hasSample && (
<button type="button" disabled={sample.isPending} onClick={() => sample.mutate()}
className="rounded-full border border-[var(--border)] px-5 py-2.5 font-bold disabled:opacity-60">载入示例数据</button>
)}
{data.hasSample && (
<button type="button" disabled={clear.isPending} onClick={() => clear.mutate()}
className="rounded-full border border-[var(--accent)] px-5 py-2.5 font-bold text-[var(--accent)] disabled:opacity-60">一键清空示例</button>
)}
</div>
</section>
);
}

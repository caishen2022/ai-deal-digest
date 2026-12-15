// Mock-mode tests with the 3 pre-race samples. Run: npm test
process.env.MOCK = "1";
delete process.env.NEBIUS_API_KEY;
const { createServer } = await import("./server.js");

const SAMPLES = {
  A: "Nebius 新用户专享：注册即得 $100 Token Factory 额度，12 月 20 日 15:59 前提交作品可参与评选；领取步骤：1. 用邮箱注册 Nebius 账号 2. 在控制台领取额度 3. 部署一个 AI 应用；无需绑卡，到期不自动续费。",
  B: "XX 云限时福利：新用户首单立减 50 元，领取步骤：注册账号后在活动页点击领取，满 100 元可用；无需绑卡。",
  C: "YY 会员首月 1 元开通，须绑定信用卡，开通即视为同意到期按 29 元/月自动续费，可在到期前 24 小时在设置中取消；活动截止 12 月 18 日 23:59。",
};

const server = createServer();
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;
let failures = 0;
function check(name, cond, extra = "") {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? " — " + extra : ""}`);
  if (!cond) failures++;
}
async function analyze(text) {
  const resp = await fetch(base + "/api/analyze", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  return { status: resp.status, data: await resp.json() };
}

const health = await (await fetch(base + "/api/health")).json();
check("health mock mode", health.ok && health.mock === true, JSON.stringify(health));
const home = await (await fetch(base + "/")).text();
check("homepage serves UI", home.includes("AI 优惠帖速读") && home.includes("分析"));

const a = (await analyze(SAMPLES.A)).data.result;
console.log("A:", JSON.stringify(a));
check("A benefit has $100", a.benefit.value.includes("$100"));
check("A deadline 12月20日 15:59", a.deadline.value.includes("12") && a.deadline.value.includes("20") && a.deadline.value.includes("15:59"), a.deadline.value);
check("A steps present", a.steps.value.includes("注册") && a.steps.evidence.includes("领取步骤"));
check("A no card / no auto-renew", a.card_renewal.value.includes("无需绑卡") && a.card_renewal.value.includes("不自动续费"));
check("A all 5 fields filled", Object.values(a).every((f) => f.value !== "未说明"));

const b = (await analyze(SAMPLES.B)).data.result;
console.log("B:", JSON.stringify(b));
check("B deadline is 未说明 (not invented)", b.deadline.value === "未说明" && b.deadline.evidence === "");
check("B benefit 立减 50", b.benefit.value.includes("50"));
check("B requirement 满100", b.requirements.value.includes("100"), b.requirements.value);

const c = (await analyze(SAMPLES.C)).data.result;
console.log("C:", JSON.stringify(c));
check("C card binding + auto-renew 29元/月", c.card_renewal.value.includes("绑定信用卡") && c.card_renewal.value.includes("自动续费") && c.card_renewal.value.includes("29"));
check("C deadline 12月18日 23:59", c.deadline.value.includes("18") && c.deadline.value.includes("23:59"), c.deadline.value);
check("C benefit 首月 1 元", c.benefit.value.includes("首月") || c.benefit.value.includes("1 元"));

const empty = await analyze("   ");
check("empty input rejected 400", empty.status === 400);
const tooLong = await analyze("优".repeat(8001));
check("overlong input rejected 400", tooLong.status === 400 && /8000/.test(tooLong.data.error || ""));

server.close();
console.log(failures ? `\n${failures} FAILURE(S)` : "\nALL TESTS PASSED");
process.exit(failures ? 1 : 0);

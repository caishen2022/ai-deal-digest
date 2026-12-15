# AI 优惠帖速读（Deal Digest）

Merry Shipmas 黑客松作品 · Open build + Nebius Power-Up

粘贴一段优惠帖原文，一次模型调用整理出 5 项，并附原文依据：

| 字段 | 说明 |
|---|---|
| 🎁 活动福利 | 能拿到什么 |
| 🚪 参加门槛 | 谁能参加、有什么条件 |
| 👣 领取步骤 | 怎么领 |
| ⏰ 截止时间 | 到什么时候 |
| 💳 绑卡 / 续费条件 | 要不要绑卡、会不会自动续费 |

原文没写的字段一律标「未说明」，不猜测、不编造日期。绑卡自动续费的帖子，续费卡片会高亮提醒。

## 技术选型

**Node.js 原生 `http` 服务 + 单文件静态页，零依赖**（无 npm 包、无构建步骤）。
理由：部署到任何免费 Node 平台只需 `node server.js`；无爬虫、无登录、无数据库。

- 后端：`server.js` — `GET /` 静态页，`GET /api/health`，`POST /api/analyze {text}`
- 前端：`public/index.html` — 输入框 + 分析按钮 + 3 个内置样例 + 结果卡片 + 复制摘要
- 模型：Nebius Token Factory 的 OpenAI 兼容 API
  - Base URL：`https://api.tokenfactory.us-north1.nebius.com/v1/`
  - 默认模型：`Qwen/Qwen3-30B-A3B-Instruct-2507`（Nebius 公开模型页列价约 $0.10/1M 输入、$0.30/1M 输出；可用 `NEBIUS_MODEL` 换模型，如 GLM-5.3-Flash 等，**具体模型 ID 与价格以 Token Factory 控制台为准**）
  - **API Key 只从服务端环境变量 `NEBIUS_API_KEY` 读取，绝不进前端、不进仓库**
- Mock 模式：没有 Key（或 `MOCK=1`）时自动启用规则提取，结构化输出一致，可离线演示和测试；页面会标注 mock 模式

## 本地运行

需要 Node ≥ 18。

```bash
cd deal-digest

# 1) 无 Key 先跑 mock 模式
npm start
# 打开 http://localhost:3000 ，点样例 A/B/C → 分析

# 2) 接真实模型（Key 只放环境变量）
NEBIUS_API_KEY=你的key npm start

# 可选：换模型 / 端口
NEBIUS_API_KEY=你的key NEBIUS_MODEL=Qwen/Qwen3-30B-A3B-Instruct-2507 PORT=8080 npm start
```

## 测试

```bash
npm test
```

用赛前计划的 3 条样例在 mock 模式下验证（16 项断言）：

- 样例 A（完整型）：5 项全填出，截止 12 月 20 日 15:59，无需绑卡、不自动续费
- 样例 B（缺截止）：截止必须为「未说明」且无原文依据，不得编造
- 样例 C（绑卡续费）：标出绑定信用卡 + 29 元/月自动续费，截止 12 月 18 日 23:59
- 另含健康检查、首页渲染、空输入拒绝

## 环境变量

| 变量 | 必填 | 默认 | 说明 |
|---|---|---|---|
| `NEBIUS_API_KEY` | 真实模式必填 | — | Nebius Token Factory API Key，只放服务端 |
| `NEBIUS_MODEL` | 否 | `Qwen/Qwen3-30B-A3B-Instruct-2507` | 模型名 |
| `NEBIUS_BASE_URL` | 否 | `https://api.tokenfactory.us-north1.nebius.com/v1/` | API 地址 |
| `PORT` | 否 | `3000` | 监听端口（云平台通常自动注入） |
| `MOCK` | 否 | — | `1` 时强制 mock 规则模式 |

参考 `.env.example`（只放占位，真实 Key 不要写进任何文件提交）。

## 部署（免费平台）

### Render（推荐，零改动）

1. 把本目录推到一个 GitHub 仓库（确认仓库里没有真实 Key；`.gitignore` 已排除 `.env`）
2. Render → New → Web Service → 连接该仓库
3. Runtime: Node；Build Command 留空（或 `true`）；Start Command: `node server.js`
4. Environment 里添加 `NEBIUS_API_KEY`（和可选的 `NEBIUS_MODEL`）
5. Deploy，拿到 `https://<name>.onrender.com` 即 live URL
   - 注意：免费实例闲置会休眠，首次打开约等 30–60 秒唤醒

### 其他平台

- Railway / Fly.io / 任意能跑 Node 的主机：同样是 `node server.js` + 设置环境变量
- Vercel：本项目是常驻 http 服务，Vercel 需改成 serverless function（把 `modelAnalyze` 搬进 `api/analyze.js` 并静态托管 `public/`），不如 Render 直接，故默认推荐 Render

## 安全与边界

- Key 只在服务端环境变量，前端只调同源 `/api/analyze`
- 输入上限 8000 字、请求体上限 64KB；模型温度 0，提示词要求只依据原文、缺失标「未说明」、evidence 逐字摘录
- 不做爬虫、登录、数据库；不保存用户粘贴内容

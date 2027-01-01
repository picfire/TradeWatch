# TradeWatch — architecture and build context

Context file for AI coding assistants. States decisions, constraints and rationale.
Read this before proposing changes. Where a decision has a rationale below, do not
re-litigate it or suggest the rejected alternative.

---

## What this project is

A trading assistant. Pulls market data, computes technical signals, aggregates news,
and puts an LLM harness on top with tool access so the user can ask questions in plain
language. A simulated crowd of AI investors shows how arguments spread about a
ticker, which is the distinguishing feature of the project.

---

## Current state

| Area | Where | Notes |
|---|---|---|
| Web app | `web_app/` | React dashboard, rendering only |
| Service tier | `service_tier/` | Worker, caching, live updates, AI chat, debate, crowd simulation and day trader |
| Data service | `data_service/` | Yahoo adapter and bar store |
| Signals, news, rule-based votes | `analysis/` | **Keep in Python** |
| Crowd simulation | `service_tier/Swarm*.cs` | Microsoft Agent Framework workflow. See [below](#crowd-simulation) |

The project began as a PyQt6 desktop app, which has been removed. It is still in the git history.

---

## C4 level 1 — system context

![TradeWatch and the systems it talks to](docs/architecture-context.svg)

## C4 level 2 — containers

A container is anything separately runnable: an app, a service or a data store.

![The parts inside TradeWatch](docs/architecture-containers.svg)

The dashed orange store is planned and doesn't exist yet.

### Diagram conventions

Applied consistently across both levels, per C4:

- Every box carries a **name**, a **[technology]** and a one-line **responsibility**
- Every arrow is labelled with **what it does** and **[the protocol]**
- Arrows point **caller to callee**, never in the direction data happens to flow
- Grey boxes are systems we do not own
- Levels are never mixed — no classes on a container diagram

A level 3 component diagram would open the service tier alone. Not drawn; add it only
if someone asks to go deeper.

---

## Tier responsibilities

**Web app** — rendering only. React, TypeScript, Vite, Tailwind. Chart is TradingView
`lightweight-charts`. SignalR client for pushed updates. No business logic.

**Service tier** — ASP.NET Core minimal APIs. Owns:
- Caching (`HybridCache`) in front of the data service
- One `BackgroundService` poll loop, not several uncoordinated timers
- SignalR hub pushing updates to clients
- AI provider abstraction (Gemini, Claude, Azure OpenAI, Ollama) behind one interface, DI-registered
  - The interface is `IChatClient` from `Microsoft.Extensions.AI`. Gemini uses
    Google's client; Claude uses Anthropic's; Azure OpenAI and Ollama share the OpenAI one
  - `BackupChatClient` wraps two of them and switches when the main one is out of quota or down. A wrong
    key or model name never switches, so setup mistakes stay visible
  - Chat streams over SignalR (`/hubs/chat`). Its tools read stored bars and signals only
- Crowd simulation, as a Microsoft Agent Framework workflow

Planned: a history of AI votes in SQLite, to check them against later prices.

**Data service** — FastAPI. Owns only what has no C# equivalent:
- Indicator computation (`ta`, pandas)
- News aggregation across sources
- Reads from DuckDB; never fetches per request

**Bar store** — DuckDB over Parquet. Columnar, so a query over `close` never reads the
other columns. The worker asks for two years of daily bars when a ticker is opened, then once per
completed session. `ingest.py` can also import bars from Twelve Data by hand. Both write the same schema.

---

## Technology decisions

| Decision | Rationale | Rejected |
|---|---|---|
| Python kept for data and indicators | No credible C# equivalent to yfinance; it is a scraper that breaks when Yahoo changes and is maintained by others. 40 signals with tuned thresholds already work — reimplementing is risk with no user-visible gain | Full C# port |
| C# for the service tier | Where C# is genuinely strongest: async orchestration, caching, SignalR, background services, typed APIs | Node, Python-only |
| React + TypeScript frontend | Best charting ecosystem; `lightweight-charts` is TradingView's own renderer and handles clipping, level-of-detail and pan/zoom | Blazor WASM — weaker charting, JS interop needed anyway |
| SignalR for live updates | Server polls once and pushes; clients stop polling. Fixes the rate-limit problem at the root | Client polling |
| DuckDB + Parquet | Columnar: reads only the columns needed, compresses well. Right shape for scanning millions of bars | SQLite for bars — wrong shape for columnar scans |
| SQLite for the history of AI votes (planned) | Point lookups and small writes. A different job from DuckDB | JSON files |
| Microsoft Agent Framework for the crowd simulation | A stable C# library that runs inside the service and uses the AI provider already set up. Its workflows give parallel steps, a wait for all of them, loops and live events | MiroFish: a separate app that needs either Neo4j and a large local model, or a Zep account. TinyTroupe and Concordia: Python only |
| Azure Container Apps (planned) | Deployment target. ASP.NET Core serves the built React bundle, so two containers not three | Three separate deployables |

---

## Development environment

Everything runs on one computer. `dev.sh`, or `dev.ps1` on Windows, starts all three services, and
[CONTRIBUTING.md](CONTRIBUTING.md) has the setup. AI models run at the provider each person sets up, so no GPU is
needed.

- **Build images for amd64.** Azure Container Apps runs `linux/amd64`, but Docker on Apple Silicon defaults to
  `arm64`. An arm64 image pushes fine and then fails to start in Azure with an unhelpful exec format error.
  ```
  docker build --platform linux/amd64 -t <name> .
  ```

---

## Constraints — do not violate

- **One person per copy.** Everyone runs their own instance with their own keys. There is no login,
  and people sharing a copy would share AI credits, runs and pasted posts. A hosted copy, such as a
  private demo, must sit behind a login that only lets its owner and invited people in, with a
  spending cap set at the AI provider. Only the web tier may be reachable; the data service stays internal.
- **Services answer only to known host names.** Set `AllowedHosts` (C#), `AllowedOrigins__0` (C#) and
  `TRADEWATCH_ALLOWED_HOSTS` (Python) when a service runs under another name.
- **No market data fetches on the request path.** `/bars`, `/signals` and `/quote` only
  read stored or cached data. The C# background worker does all fetching, for the
  tickers open dashboards are watching, and asks Python to store completed daily
  bars in Parquet for DuckDB to serve.
- **Do not reimplement the indicators.** `pattern_detector.py` stays Python and stays as
  written. If C# ever needs them, validate against golden-master fixtures generated from
  the Python output.
- **Caching lives in the service tier**, as a decorator over the data-service client —
  not scattered through call sites.
- **One poll loop.** A single `BackgroundService`. Do not add per-feature timers.
- **All network calls carry timeouts.** A hang without one silently stops every later refresh.
- **No inline styles.** One theme source, Tailwind classes.

---

## Crowd simulation

`Swarm` builds a small graph of steps and Microsoft Agent Framework runs it:

```text
casting ──> feed ──┬──> group 1 ──┐
             ▲     ├──> group 2 ──┤
             │     ├──> group 3 ──┤
             │     └──> group 4 ──┤
             └── waits for all 4 ─┘    three times, then the feed step returns the result
```

| Step | Uses AI | What it does |
|---|---|---|
| `CastingStep` | One call | Makes up 20 investors and what kind of point sways each one |
| `GroupStep` ×4 | One call per round each | Plays about five investors: do they post, reply, like or change their view? |
| `FeedStep` | Never | Checks every move, updates the discussion, then starts the next round or finishes |

- **Only `FeedStep` changes the discussion.** Groups get a read-only copy and send back moves, so nothing is
  shared between parallel steps and no locks are needed.
- **The rules are code, not prompt.** `SwarmDiscussion` ignores replies to posts that don't exist, second moves and
  likes for your own post. A change of view only counts if it names the post that caused it.
- **A group that fails is shown, not hidden.** Its investors sit the round out. If most groups fail in round 1, the
  run fails.
- **Twenty people take 13 AI calls, not 61**, because each call plays a group. The cost is that people in one
  group are less independent of each other.
- **The number of bullish investors isn't a forecast.** It depends on the people the AI makes up, so it differs
  between runs. Never present it as one.

---

## API contract — data service

Endpoints shape around what the UI needs, not around internal function signatures.
Do not leak pandas structures across the wire.

```
GET  /health
GET  /bars/{ticker}               ?period=3mo&interval=1d  -> Bar[]
GET  /signals/{ticker}            ?period=3mo&interval=1d  -> Signal[], currentPrice

Used only by the background worker:
GET  /internal/us-market-session  -> whether the US market is open, and today's session
GET  /internal/intraday/{ticker}  -> today's minute candles and the previous close
POST /internal/history/{ticker}   -> stores completed daily bars
GET  /internal/news/{ticker}      -> Article[]
GET  /internal/stats/{ticker}     -> marketCap, pe, beta, moving averages, 52-week range
POST /internal/agents/{ticker}    -> rule-based votes
```

Notes:
- Prices and company figures are separate. When they were one function, every price
  refresh dragged a year of daily bars with it.
- `/quote` is in C#, not here. It serves the last background-polled quote
  with `asOf`, `checkedAt`, `currency`, and `isMarketOpen`. It reports an unavailable
  quote instead of substituting a historical close.
- `/signals` reads stored bars for the requested period and MIC; no provider call
  or pandas object crosses the API boundary. It requires at least 20 bars and
  returns the last stored close as `currentPrice`.
- The initial `/bars` slice supports daily bars (`1d`) only. `mic` selects the exchange
  segment (default `XNGS`); daily bar dates are exchange-local session dates.

---

## Chart patterns worth following

If the charts grow beyond what `lightweight-charts` handles by itself:

- Debounce resize and range recalculation (40ms)
- Throttle high-frequency pointer events
- Discard stale async responses via a fetch id
- Suppress auto-refresh while the user is interacting
- Clip to the visible range; downsample when zoomed out
- Update plot items in place rather than recreating them

General rule learned the hard way: **decouple what the user is doing from what the data
is doing, and never draw more than the screen can show.**

---

## Build order

Steps 2 and 8 aren't done yet.

1. FastAPI `/health` and `/bars` + Dockerfile. Import daily bars directly to Parquet
   with a one-shot loader; never call the provider from the API. Twelve Data is the
   first adapter to trial, not a required provider.
2. Deploy to Azure Container Apps — early, it is the step most likely to surprise
3. Service tier: typed client to the data service, `HybridCache`. ASP.NET Core
   exposes daily `/bars` and `/signals` with separate one-minute in-process caches.
   Both can be tested against the local Python service before deployment.
4. Web app shell with `lightweight-charts`. The first AAPL screen reads daily bars,
   signals, and the independently polled quote through C#. Local development uses
   a Vite proxy; serving the built bundle from ASP.NET Core is a deployment step.
5. SignalR push for watched tickers. Each connection watches one ticker; one C#
   worker polls every watched ticker and pushes a snapshot to its watchers.
   The worker checks a local US exchange calendar and requests Yahoo data through
   Python's internal adapter, which also detects the listing exchange. Minute
   candles serve the headline price and Today view, stay in memory, and are not
   used for signals. Once the close has settled they are reused.
   Daily bars are refreshed once per completed session and stored in Parquet.
   News, company figures and agent positions refresh about every 15 minutes in the
   same loop. C# loads news and figures in parallel, then passes them to
   `IAgentSource`, which scores Python's rule-based personas.
   AI agents are separate and run only when the user asks. `AgentRuns` queues one run
   at a time, and `IAgentTeam` does the work: `AgentDebate` today.
   The crowd simulation has its own queue and panel. Votes from different sources are never
   merged or substituted for each other.
   The day trader is one agent with its own queue, built on the same `BackgroundRuns` and
   `AgentModel` classes. `ICrowdSource` supplies its posts: `StockTwits` today, with X possible
   later. C# filters spam and calculates the time left, VWAP and levels, because models get
   those wrong. `DayTrader.Check` then rejects plans that break the price rules.
6. GitHub Actions CI — C#, Python, frontend
7. Tests
8. Schedule and expand the bulk loader without changing the indicator calculations.

Each step should leave something that runs.

---

## Out of scope for now

- **Agent accountability** — logging each agent's position and thesis, then scoring
  against subsequent price action. The most valuable next feature. The bar store
  already has the prices to score against.
- Backtesting and parameter sweeps. Depends on the local data store.
- Key Vault and cloud storage. User Secrets and local files are enough at this scale.

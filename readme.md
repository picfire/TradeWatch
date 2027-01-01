<div align="center">

<img src="web_app/public/logo.svg" width="180" alt="TradeWatch logo: a magnifying glass over rising bars">

<h1>TradeWatch</h1>

**Live prices, technical signals, news and AI traders for any US stock or ETF, running on your own computer.**

![.NET 10](https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white)
![Python 3.13](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)

[Quick start](#quick-start) · [Architecture](#architecture) · [API](#api) · [Contributing](#contributing) · [Roadmap](#roadmap)

</div>

![TradeWatch dashboard showing MSFT with its price, key stats, daily chart and technical signals](docs/dashboard.png)

> [!IMPORTANT]
> TradeWatch is for research and learning. It isn't financial advice. Market data comes
> from Yahoo Finance through an unofficial library, and may be delayed, wrong or unavailable.

## Features

- **Any US ticker.** Search a stock or ETF; its exchange is detected for you.
- **Live price and charts.** Three months of daily candles, plus today's one-minute candles.
  Prices update about once a minute while the market is open.
- **Technical signals.** RSI, MACD, ADX, OBV, Bollinger Bands, support and resistance,
  candlestick patterns and more.
- **News and company stats.** Recent headlines, market cap, P/E, beta and 52-week range.
- **AI debate (optional).** Six AI traders each take a position, read each other's arguments, then
  hold or change their minds. An agent that fails is shown as failed, never as a vote.
  Tick **Debug** to see the prompts, thinking summaries, timings and retries.
- **Crowd simulation (optional).** AI makes up 20 different investors, who read the news and real StockTwits
  posts, then post and reply to each other for three rounds. You see how the mood moved, who changed their
  mind and which post did it. The people are fiction: it shows how arguments spread, not where the price will go.
- **AI day trader (optional).** One AI agent reads recent [StockTwits](https://stocktwits.com/) posts
  about the stock, checks them against today's chart, then plans a trade or says "no trade". You can
  also paste posts from X. Code checks every plan's entry, stop and target, and rejects ones that
  break the rules. It does not place trades. Its **Debug** log lists the posts it read.
- **Rule-based votes.** Ten more trading styles scored by fixed formulas, not AI.
- **AI chat (optional).** Ask about the ticker you're viewing. Answers use the data on the page.
- **No API key needed** for anything except the AI features.

## Quick start

You need macOS, Linux or Windows with:

- [uv](https://docs.astral.sh/uv/getting-started/installation/), which installs Python 3.13 for you
- [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0)
- [Node.js 22.12+](https://nodejs.org/)

On macOS or Linux:

```sh
git clone https://github.com/picfire/TradeWatch.git
cd TradeWatch
(cd web_app && npm ci)   # first time only
bash dev.sh
```

On Windows, in PowerShell:

```powershell
git clone https://github.com/picfire/TradeWatch.git
cd TradeWatch
npm ci --prefix web_app   # first time only
powershell -ExecutionPolicy Bypass -File dev.ps1
```

When you see **TradeWatch is ready**, open <http://localhost:5173> and search for a ticker.
Press `Ctrl+C` to stop everything.

### Turn on the AI features

AI is optional, and TradeWatch doesn't come with a key or a default model. You choose the provider and model,
use your own key, and pay for any usage yourself.

**1. Pick a provider** and create an API key with it.

| Provider | Endpoint | Model |
|---|---|---|
| [Google Gemini](https://aistudio.google.com/apikey) | `https://generativelanguage.googleapis.com/v1beta/openai` | A Gemini model name |
| [Claude](https://platform.claude.com/) | `https://api.anthropic.com` | A Claude model name |
| [OpenAI](https://platform.openai.com/api-keys) | `https://api.openai.com/v1` | An OpenAI model name |
| [Azure OpenAI](https://ai.azure.com/) | `https://YOUR-RESOURCE.openai.azure.com` | Your deployment name |
| [Ollama](https://ollama.com/), on your computer | `http://localhost:11434/v1` | A model you've pulled. No key needed |

Other services with an OpenAI-compatible API should work too. Use the exact model name from your provider's
documentation. A small, fast model is enough, but it must support tools and structured (JSON) output.

**2. Save your settings.** Replace the two values in capitals. The last line asks for your key without showing it.

```sh
dotnet user-secrets set Ai:Endpoint "YOUR-ENDPOINT" --project service_tier
dotnet user-secrets set Ai:Model "YOUR-MODEL" --project service_tier
printf 'Paste your API key: '; read -rs key; echo; printf '{"Ai:ApiKey":"%s"}' "$key" | dotnet user-secrets set --project service_tier; unset key
```

These are stored in [.NET User Secrets](https://learn.microsoft.com/aspnet/core/security/app-secrets) on your
computer, outside the repository, so they can't be committed by accident.

**3. Restart `dev.sh`, or `dev.ps1` on Windows.**

#### Add a backup AI

Optional. When the main AI is out of quota or credits, overloaded or unreachable, TradeWatch uses the backup for
five minutes, then tries the main one again. The backup can be another provider, or another model from the same
one. A different provider is safer, because both models of one provider can be down together.

```sh
dotnet user-secrets set Ai:Backup:Endpoint "YOUR-BACKUP-ENDPOINT" --project service_tier
dotnet user-secrets set Ai:Backup:Model "YOUR-BACKUP-MODEL" --project service_tier
printf 'Paste your backup API key: '; read -rs key; echo; printf '{"Ai:Backup:ApiKey":"%s"}' "$key" | dotnet user-secrets set --project service_tier; unset key
```

A wrong key or model name doesn't switch to the backup, so you notice the mistake. Tick **Debug** in a panel to
see which model wrote each answer. To turn the AI off again, run `dotnet user-secrets clear --project service_tier`.

#### Usage and cost

| Feature | AI requests per run | What it sends to your provider |
|---|---|---|
| Chat | 1 or more per question | The ticker's data and up to 16 recent messages |
| Debate | Up to 12 | The ticker's data |
| Crowd simulation | 13 | The ticker's data and up to 25 StockTwits posts |
| Day trader | 1 or 2 | The ticker's data, StockTwits posts and anything you paste |

Retries are extra. Free plans often limit requests per minute and per day, so run one feature at a time. Chat
subscriptions such as Claude Pro or ChatGPT Plus usually don't include API use.

Pasted posts aren't saved by TradeWatch. StockTwits needs no key, and is only read when you run the crowd
simulation or the day trader.

### Other settings

All optional. Set them in your shell before running `dev.sh`, or `dev.ps1` on Windows.

| Variable | What it does |
|---|---|
| `NEWS_API_KEY` | Adds headlines from [NewsAPI](https://newsapi.org/) |
| `POLYGON_API_KEY` | Adds headlines and sentiment from [Polygon](https://polygon.io/) |
| `TRADEWATCH_BAR_DIR` | Where daily bars are stored (default `market-bars/`) |
| `AllowedOrigins__0` | The dashboard's address, if it isn't `localhost:5173` |
| `AllowedHosts` | Names the C# service answers to, separated by `;` (default `localhost;127.0.0.1`) |
| `TRADEWATCH_ALLOWED_HOSTS` | Names the Python service answers to, separated by `,` (default `localhost,127.0.0.1`) |

## Architecture

These diagrams follow the [C4 model](https://c4model.com/): the first shows what TradeWatch talks
to, and the second looks inside it.

### Level 1: system context

![A trader asks TradeWatch about a ticker. TradeWatch gets market data and news from Yahoo Finance, public posts from StockTwits and answers from an AI provider.](docs/architecture-context.svg)

### Level 2: containers

Everything inside the outline is part of TradeWatch. Everything outside it is run by someone else.
**The dashed orange store is planned and doesn't exist yet.**

![Inside TradeWatch, the React web app talks to the C# service tier, which talks to the Python data service, which stores daily bars in DuckDB. The service tier calls the AI provider and StockTwits, and the data service calls Yahoo Finance. A history store is planned.](docs/architecture-containers.svg)

**What happens when you search a ticker**

1. The web app asks the C# service to watch it over SignalR.
2. One background worker fetches the price first, then two years of daily bars, then news and stats.
3. Each result is pushed to your browser as it arrives.
4. While you keep the page open, the price refreshes about every minute and the news about every
   15 minutes. After the market closes, the final candles are reused.

Opening a page never calls Yahoo directly. Only the worker does, which keeps the number of requests
low. The reasons behind this design, and the full target architecture, are in
[ARCHITECTURE.md](ARCHITECTURE.md).

## Project structure

| Path | What's there |
|---|---|
| `web_app/` | React dashboard |
| `service_tier/` | C# service: worker, caching, SignalR, AI chat, AI debate, crowd simulation and AI day trader |
| `service_tier.Tests/` | C# tests |
| `data_service/` | Python service: Yahoo adapter, bar store and its tests |
| `analysis/` | Indicators, news and rule-based votes, used by the data service |
| `dev.sh` | Starts all three services |
| `dev.ps1` | Starts all three services on Windows |

## API

The C# service runs on `http://127.0.0.1:5080`. Ready-made requests are in
[MarketData.http](service_tier/MarketData.http).

| Endpoint | Returns |
|---|---|
| `GET /health` | Whether the service is up |
| `GET /quote/{ticker}` | The latest price, while a dashboard is watching that ticker |
| `GET /bars/{ticker}?mic=XNGS&period=3mo` | Stored daily bars |
| `GET /signals/{ticker}?mic=XNGS&period=3mo` | Signals calculated from those bars |
| `/hubs/quotes`, `/hubs/chat` | SignalR hubs for live updates, AI agents and chat |

`period` is `1mo`, `3mo`, `6mo` or `1y`. `mic` is the exchange's
[market identifier code](https://www.iso20022.org/market-identifier-codes) and defaults to `XNGS`
(Nasdaq), so pass it for other exchanges, such as `XNYS` for NYSE. Bars exist once a ticker has been
opened in the dashboard.

## Contributing

Contributions are welcome, from bug reports to new features.

1. For anything bigger than a small fix, [open an issue](https://github.com/picfire/TradeWatch/issues) first.
2. Fork the repository and create a branch.
3. Make your change, add tests and run the checks.
4. Open a pull request that says what changed and why.

[CONTRIBUTING.md](CONTRIBUTING.md) covers the setup, the checks and the design rules to follow.

## Roadmap

- [x] Live prices, charts and signals for any US ticker
- [x] News, company stats and rule-based agents
- [x] AI chat
- [x] AI agents that debate a ticker
- [x] AI day trader that reads StockTwits
- [ ] Posts from X without pasting them (its API is paid)
- [ ] Track record: save each AI vote and check it against the price later
- [x] Automatic checks on GitHub
- [x] Crowd simulation built on Microsoft Agent Framework
- [ ] Cloud hosting

## Troubleshooting

| Problem | Fix |
|---|---|
| `Port 8000 is already in use` | TradeWatch is already running. Press `Ctrl+C` in its terminal, then start it again |
| `Frontend dependencies are missing` | Run `npm ci --prefix web_app` |
| "Yahoo has no data" or "not listed on a supported US exchange" | Check the symbol. Over-the-counter, crypto and non-US listings aren't supported |
| "Yahoo is unavailable right now" | Yahoo may be limiting requests. TradeWatch keeps the last price and retries |
| "AI isn't set up yet" | Follow [Turn on the AI features](#turn-on-the-ai-features) and restart |
| "StockTwits couldn't be read" | Try again later, or paste some posts and run it again |
| "The AI model is overloaded" | Try again shortly, set `Ai:Model` to another model, or [add a backup](#add-a-backup-ai) |
| "The AI account is out of credits" | Add credits with the provider, or [add a backup](#add-a-backup-ai) |

## Security

TradeWatch is made for one person per copy and has no login, so don't put it on the public internet
without adding one. Never commit API keys. To report a vulnerability, follow [SECURITY.md](SECURITY.md) instead of
opening a public issue.

## License

TradeWatch is released under the [MIT License](LICENSE).

## Acknowledgements

- [yfinance](https://github.com/ranaroussi/yfinance) for market data
- [Lightweight Charts](https://github.com/tradingview/lightweight-charts) by TradingView
- [Microsoft Agent Framework](https://github.com/microsoft/agent-framework), which runs the crowd simulation's steps
- [MiroFish](https://github.com/666ghj/MiroFish), for the idea of simulating a crowd. None of its code is used

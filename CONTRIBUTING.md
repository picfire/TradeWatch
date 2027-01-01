# Contributing to TradeWatch

Thanks for helping. This guide covers the setup, the checks to run and the rules that keep the
design consistent.

## Report a bug

[Open an issue](https://github.com/picfire/TradeWatch/issues) with:

- the ticker and what you did
- what you expected and what happened instead
- any messages from the `dev.sh` terminal, **with API keys removed**

Report security problems privately, as described in [SECURITY.md](SECURITY.md).

## Set up

Follow the [quick start](readme.md#quick-start), then create a branch:

```sh
git switch -c fix/short-description
```

`dev.sh`, or `dev.ps1` on Windows, runs three services:

| Service | Folder | Port | After you change it |
|---|---|---|---|
| Web app | `web_app/` | 5173 | Reloads by itself |
| C# service | `service_tier/` | 5080 | Restart `dev.sh` |
| Python data service | `data_service/`, `analysis/` | 8000 | Restart `dev.sh` |

If you change how one script starts the services, change the other too.

## Run the checks

Run these from the repository root before opening a pull request:

```sh
dotnet test service_tier.Tests

uv run --no-project --python 3.13 --with-requirements data_service/requirements.txt \
  python -m unittest data_service.test_bars

(cd web_app && npm run build && npm run lint && npm test)
```

GitHub runs the same checks on every push and pull request. See
[checks.yml](.github/workflows/checks.yml).

The tests don't call Yahoo, StockTwits or an AI provider, so they need no keys. Try interface
changes in a browser at phone and desktop widths as well.

## Where a change belongs

| Change | Put it in |
|---|---|
| Layout, charts, text on screen | `web_app/src/` |
| Scheduling, caching, live updates, AI chat, AI agents, StockTwits | `service_tier/` |
| Getting data from Yahoo | `data_service/yahoo.py` or `data_service/research.py` |
| Indicators and signals | `analysis/pattern_detector.py` |
| A new team of AI agents | An `IAgentTeam` in `service_tier/` |

## Design rules

[ARCHITECTURE.md](ARCHITECTURE.md) explains the reasons. The ones that matter most:

- **Never fetch market data while handling a page request.** Only the background worker fetches.
- **One polling loop.** Add work to `QuotePoller`; don't create another timer.
- **Keep the indicators in Python.** Don't rewrite them in another language.
- **Every network call needs a timeout.**
- **Don't invent probabilities.** Never show a confidence or chance of success unless it's measured from
  past results. An AI's own guess or a formula's score isn't one.
- **Show failures.** Give the reason, and never pass off fallback data as the real thing.
- **No inline styles.** Use the Tailwind theme in `web_app/src/index.css`.
- **No secrets in the repository.**

## Commits and pull requests

Commit messages start with a type: `feat`, `fix`, `docs`, `test`, `refactor` or `chore`.

```text
fix: keep the last price when Yahoo times out
```

In the pull request:

- explain what changed and why
- keep it to one topic
- add a test that fails without your change, where that's practical
- include a screenshot for interface changes
- update the documentation if behaviour changed

## Extras

**Run the data service in Docker.** It needs write access to store daily bars:

```sh
docker build --platform linux/amd64 -t tradewatch-data -f data_service/Dockerfile .
docker run --rm --platform linux/amd64 -p 127.0.0.1:8000:8000 -v "$PWD/market-bars:/bars" tradewatch-data
```

**Import daily bars from Twelve Data.** The dashboard doesn't need this, and replaces the imported
file the next time you open that ticker:

```sh
TWELVE_DATA_API_KEY=demo uv run --no-project --python 3.13 --with-requirements data_service/requirements.txt \
  python -m data_service.ingest AAPL --mic XNGS
```

**See the C# API description.** With `dev.sh` running, open <http://127.0.0.1:5080/openapi/v1.json>.

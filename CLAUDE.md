# CLAUDE.md

Guidance for AI coding assistants working in this repository.

- **Start here:** [ARCHITECTURE.md](ARCHITECTURE.md) has the decisions and constraints. Don't reopen
  a decision that already has a rationale there.
- **Rules, checks and where code goes:** [CONTRIBUTING.md](CONTRIBUTING.md).
- **What it does and how to set it up:** [readme.md](readme.md).

`bash dev.sh` starts everything. On Windows, use `powershell -ExecutionPolicy Bypass -File dev.ps1`.
The dashboard is at <http://localhost:5173>.

Easy to get wrong:

- C# and Python changes need `dev.sh` restarted. Only the web app reloads by itself.
- Never show a probability or confidence number that isn't measured from past results.
- In the web app, green and red only mean up and down. Colors live in `web_app/src/index.css`.

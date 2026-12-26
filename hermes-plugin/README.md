# Doodlos AI Video for Hermes Agent

Hermes plugin for [Doodlos](https://doodlos.com): turn a text brief into a finished 1080p video with AI script, visuals, voice-over, music and 3D motion design, paid per video in USDC on Base via [x402](https://www.x402.org/).

Portable Agent Plugins v1 package (`plugin.json` + `mcp.json` + `skills/`), configuration only. The tools come from the pinned npm package `doodlos-mcp@1.0.2`, which Hermes runs locally over stdio through `npx`.

## Install

From the Hermes plugin catalog:

```bash
hermes plugins install doodlos
hermes plugins enable doodlos
```

Answer "Enable now?" at the install prompt to do both in one step.

Then store one payment method in the Hermes profile `.env` with `hermes plugins config doodlos`, or add it to `~/.hermes/.env` directly:

```dotenv
X402_PRIVATE_KEY=0x...        # recommended: dedicated Base wallet with USDC and a little ETH
# or
DOODLOS_API_KEY=sk-dlb-...    # alternative: Doodlos API credits
```

`DOODLOS_MAX_PRICE_USDC` (optional, default `10`) caps the USDC the server pays in a single call. After editing `.env`, run `/reload mcp` in a running session.

## Tools

| Tool (Hermes name) | Cost | What it does |
| --- | --- | --- |
| `mcp__doodlos__generate_video` | 0.025 USDC per second (20 s = 0.50, 360 s = 9) | Creates a 1080p video (16:9, 9:16 or 1:1) from a prompt of 20+ characters, duration 20-360 s, voice-over language, optional music and voice. Returns a job id, status and the payment transaction. |
| `mcp__doodlos__get_video` | free | Returns status, progress and `content_url` for a job. Poll every 30-60 s until `completed`. |

The bundled `doodlos-video` skill teaches the agent the full workflow.

## What it does on your machine

- Runs `npx -y doodlos-mcp@1.0.2` locally over stdio (Node.js 20+ and npm required). On first start `npx` downloads that pinned npm package and its dependencies from the npm registry; the tool set comes from that package, not from this repository's `hermes-plugin/` directory, and the catalog pin covers only this configuration.
- Every tool call goes to `https://doodlos.com`. `generate_video` sends the video brief (prompt, duration, aspect ratio, language, voice, music) and spends USDC from the wallet in `X402_PRIVATE_KEY` (or credits from `DOODLOS_API_KEY`); each x402 payment is an EIP-3009 authorization signed locally with that key.
- The package marks the server `untrusted`: Hermes asks before every tool call and refuses calls in unattended runs (cron, messaging gateway). It also declares `generate_video` as costing 0.50-9 USDC, so the approval prompt shows the price.
- Credentials are read from the Hermes profile `.env` through the `${X402_PRIVATE_KEY}`, `${DOODLOS_API_KEY}` and `${DOODLOS_MAX_PRICE_USDC}` placeholders in `mcp.json`; no credential is shipped in the package, and unset variables are not passed to the server.
- `get_video` is read-only and free; completed video links are kept for 30 days.

## Manual alternative (native Hermes MCP config)

```bash
hermes mcp add doodlos --command npx --env X402_PRIVATE_KEY=0x... --args -y doodlos-mcp@1.0.2
```

## Links

- Doodlos: https://doodlos.com
- MCP package: https://www.npmjs.com/package/doodlos-mcp
- Source: https://github.com/novabiz-enterprise/doodlos-mcp

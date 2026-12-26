# Doodlos MCP Server

[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/novabiz-enterprise/doodlos-mcp)

MCP server for [Doodlos](https://doodlos.com): turn a text brief into a finished 1080p video with AI script, visuals, voice-over, music and 3D motion design — paid per call in USDC on Base via [x402](https://www.x402.org/).

## Features

- **`generate_video`** — create a 20–360 s video (16:9, 9:16 or 1:1) from a prompt. Pays the x402 challenge automatically from your Base wallet.
- **`get_video`** — free polling of a job's status, progress and result; returns the `content_url` once the MP4 is ready (307 redirect to storage, kept 30 days).

Pricing: **0.025 USDC per second** of requested duration (20 s = 0.50 USDC, 360 s = 9 USDC). A per-call cap (`DOODLOS_MAX_PRICE_USDC`, default `10`) is enforced before signing any payment.

## Use cases

- Product promo videos, short-form ads and vertical video ads for TikTok, Reels and YouTube Shorts
- Explainer videos and faceless videos with AI script, visuals, multilingual voice-over and music
- 3D motion-design intros, logo reveals, 3D card decks, camera moves and glitch/typographic transitions
- Automated text-to-video generation from Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Cline, Hermes Agent or any stdio MCP client

## Requirements

- Node.js 20+
- One of:
  - **x402 (recommended, pay per call):** a dedicated Base wallet with USDC and a little ETH — set `X402_PRIVATE_KEY`.
  - **Doodlos API key:** a `sk-dlb-...` key from [doodlos.com/api-keys](https://doodlos.com/api-keys) — set `DOODLOS_API_KEY` (uses your credits instead of x402).

## Install

### Claude Desktop / Cursor / VS Code / other stdio MCP clients

```json
{
  "mcpServers": {
    "doodlos": {
      "command": "npx",
      "args": ["-y", "doodlos-mcp"],
      "env": {
        "X402_PRIVATE_KEY": "0xYOUR_BASE_WALLET_PRIVATE_KEY",
        "DOODLOS_MAX_PRICE_USDC": "10"
      }
    }
  }
}
```

Package: [npmjs.com/package/doodlos-mcp](https://www.npmjs.com/package/doodlos-mcp). You can also install directly from GitHub with `"args": ["-y", "github:novabiz-enterprise/doodlos-mcp"]`. AI agents setting this up for a user can follow [`llms-install.md`](./llms-install.md).

### Remote MCP server (Claude Connectors, ChatGPT Apps) — no install

Doodlos also hosts a **Streamable HTTP** MCP server at **`https://doodlos.com/api/mcp`** with `generate_video`, `get_video` and `get_profile` (signed-in account, free).

- **Claude (web / desktop custom connector):** Settings → Connectors → Add custom connector → URL `https://doodlos.com/api/mcp`. Choose **OAuth** (automatic registration / DCR) or **API key** with a `sk-dlb-...` key from [doodlos.com/api-keys](https://doodlos.com/api-keys).
- **ChatGPT Apps / developer mode:** add a connector with URL `https://doodlos.com/api/mcp` and sign in with **OAuth** (DCR is supported).
- **Any Streamable HTTP MCP client:** send `Authorization: Bearer <OAuth access token or Doodlos API key>`. Unauthenticated calls return `401` with `WWW-Authenticate: Bearer resource_metadata="https://doodlos.com/.well-known/oauth-protected-resource"`.
- OAuth 2.1 discovery: `https://doodlos.com/.well-known/oauth-protected-resource` and `https://doodlos.com/.well-known/oauth-authorization-server` (PKCE S256 required, dynamic client registration at `https://doodlos.com/api/oauth/register`, refresh tokens, revocation).
- Remote billing uses **Doodlos credits** (1 credit per second of 1080p video: 20 s = 20 credits, 360 s = 360 credits; `get_video` and `get_profile` are free), paid from the signed-in Doodlos account. The stdio server above stays available for pay-per-call x402 wallets.

### Hermes Agent (Nous Research)

From the Hermes plugin catalog (recommended; portable plugin in [`hermes-plugin/`](./hermes-plugin)):

```bash
hermes plugins install doodlos
hermes plugins enable doodlos
hermes plugins config doodlos   # stores X402_PRIVATE_KEY (or DOODLOS_API_KEY) in ~/.hermes/.env
```

Or configure the MCP server directly:

```bash
hermes mcp add doodlos --command npx \
  --env X402_PRIVATE_KEY=0xYOUR_BASE_WALLET_PRIVATE_KEY \
  --env DOODLOS_MAX_PRICE_USDC=10 \
  --args -y doodlos-mcp@1.0.2
```

Or in `~/.hermes/config.yaml`:

```yaml
mcp_servers:
  doodlos:
    command: "npx"
    args: ["-y", "doodlos-mcp@1.0.2"]
    env:
      X402_PRIVATE_KEY: "${X402_PRIVATE_KEY}"
      DOODLOS_MAX_PRICE_USDC: "10"
```

Hermes registers the tools as `mcp__doodlos__generate_video` and `mcp__doodlos__get_video`; run `/reload mcp` after editing the config.

### Run locally from source

```bash
npm install
npm run build
X402_PRIVATE_KEY=0x... node dist/index.js
```

### Docker

```bash
docker build -t doodlos-mcp .
docker run --rm -i -e X402_PRIVATE_KEY=0x... doodlos-mcp
```

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `X402_PRIVATE_KEY` | One of the two | 0x-prefixed 32-byte private key of a Base wallet holding USDC (and a little ETH). Also accepts `EVM_PRIVATE_KEY`. Keep this wallet dedicated and low-balance. |
| `DOODLOS_API_KEY` | One of the two | Doodlos API key (`sk-dlb-...`). Used only when no x402 key is set. |
| `DOODLOS_MAX_PRICE_USDC` | No | Maximum USDC the server agrees to pay per x402 call. Default `10` (covers a 360 s video at 9 USDC). |
| `DOODLOS_BASE_URL` | No | API base URL. Default `https://doodlos.com`. |

## Tools

### `generate_video`

Input:

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `prompt` | string (min 20 chars) | — | Brief: product, audience, key message, tone, visual style, CTA. |
| `duration` | integer 20–360 | `20` | Video length in seconds. Price = duration × 0.025 USDC. |
| `aspect_ratio` | `16:9` \| `9:16` \| `1:1` | `16:9` | Landscape, vertical or square. |
| `language` | string | `en` | Voice-over language (BCP-47, e.g. `fr`, `ar`, `pt-BR`). |
| `music` | string | off | `"off"` or a library track id. |
| `voice` | boolean | `true` | Include AI voice-over. |

Returns the job object (with `id`, `status`, `content_url`, and the x402 `payment` settlement — transaction hash and payer — when paying on-chain). Poll `get_video` until `status` is `completed`.

### `get_video`

Input: `{ "id": "job_..." }` — returns status, progress, result and `content_url` (free, no payment). When completed, fetch `content_url` to get the MP4.

### `get_profile` (remote server only)

Input: `{}` — returns the signed-in Doodlos account (`id`, `name`, `email`, `nickname`). Free and read-only; used by the hosted server to identify whose credits are being spent.

## Payment flow (x402)

1. The server calls `POST https://doodlos.com/api/x402/videos`.
2. Doodlos replies `402` with x402 v2 requirements (0.025 USDC per second, USDC on Base, `payTo` wallet in the challenge).
3. The server checks the price against `DOODLOS_MAX_PRICE_USDC`, signs an EIP-3009 `transferWithAuthorization` with your wallet, and retries with `PAYMENT-SIGNATURE`.
4. Doodlos verifies and settles the payment on-chain, creates the video job, and returns the settlement transaction hash.

Only USDC on Base mainnet (`eip155:8453`, `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`) is accepted. No API key, account, or subscription is needed for x402 mode.

## Security

- The private key is read only from the environment and is never logged or sent anywhere except as an EIP-3009 signature.
- Use a dedicated hot wallet holding only the USDC you are willing to spend; the per-call cap protects against unexpected price changes.
- `get_video` is free and read-only.

## Development

```bash
npm install
npm test
npm run typecheck
npm run build
```

## Links

- npm: https://www.npmjs.com/package/doodlos-mcp
- mcpservers.org: https://mcpservers.org/servers/novabiz-enterprise/doodlos-mcp
- Glama: https://glama.ai/mcp/servers/novabiz-enterprise/doodlos-mcp
- Website: https://doodlos.com
- OpenAPI: https://doodlos.com/openapi.json
- x402 manifest: https://doodlos.com/.well-known/x402
- Nevermined listing: https://nevermined.app/catalog/doodlos-ai-video-motion-design-generation-x402

## License

MIT

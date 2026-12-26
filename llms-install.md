# Install Doodlos MCP (agent instructions)

Use this file to install the Doodlos MCP server in any stdio MCP client (Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Cline, ...).

## 1. Add the server

No repository clone or build is needed. Use the published npm package (`doodlos-mcp`, Node.js 20+):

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

Payment mode (choose one):

- **x402 pay-per-call (recommended):** set `X402_PRIVATE_KEY` to a dedicated Base wallet private key (0x-prefixed) holding USDC and a little ETH for gas. The server signs an EIP-3009 payment automatically when Doodlos returns HTTP 402. Price: 0.025 USDC per second (20 s = 0.50 USDC, 360 s = 9 USDC), capped by `DOODLOS_MAX_PRICE_USDC`.
- **Doodlos API key:** instead of `X402_PRIVATE_KEY`, set `DOODLOS_API_KEY` to a `sk-dlb-...` key from https://doodlos.com/api-keys (uses your Doodlos credits).

Optional: `DOODLOS_BASE_URL` (default `https://doodlos.com`).

### Hermes Agent (Nous Research)

Hermes plugin catalog (recommended; portable plugin in `hermes-plugin/`):

```bash
hermes plugins install doodlos
hermes plugins enable doodlos
hermes plugins config doodlos
```

`hermes plugins config doodlos` asks for `X402_PRIVATE_KEY` (or `DOODLOS_API_KEY`) and saves it to `~/.hermes/.env`; run `/reload mcp` in a running session afterwards.

Or configure the MCP server directly (note: `--args` must come last):

```bash
hermes mcp add doodlos --command npx --env X402_PRIVATE_KEY=0xYOUR_BASE_WALLET_PRIVATE_KEY --env DOODLOS_MAX_PRICE_USDC=10 --args -y doodlos-mcp@1.0.2
```

`~/.hermes/config.yaml`:

```yaml
mcp_servers:
  doodlos:
    command: "npx"
    args: ["-y", "doodlos-mcp@1.0.2"]
    env:
      X402_PRIVATE_KEY: "${X402_PRIVATE_KEY}"
      DOODLOS_MAX_PRICE_USDC: "10"
```

Hermes exposes `mcp__doodlos__generate_video` and `mcp__doodlos__get_video`; reload with `/reload mcp` after editing the config. With the plugin, the server is marked `untrusted`, so Hermes asks before each tool call.

### Remote MCP server (Claude Connectors, ChatGPT Apps — no install)

For clients that support remote MCP (Streamable HTTP), use **`https://doodlos.com/api/mcp`** instead of npx:

- **Claude custom connector:** URL `https://doodlos.com/api/mcp`; choose OAuth (DCR) or API key (`Authorization: Bearer sk-dlb-...`).
- **ChatGPT Apps / developer mode:** URL `https://doodlos.com/api/mcp` with OAuth (DCR supported).
- **Manual clients:** `Authorization: Bearer <OAuth access token or Doodlos API key>`; discovery at `https://doodlos.com/.well-known/oauth-protected-resource` and `https://doodlos.com/.well-known/oauth-authorization-server`.
- Billing on the remote server uses Doodlos credits (1 credit per second of 1080p video, 20 credits minimum; `get_video` and `get_profile` are free). The remote server exposes a third tool, `get_profile`.
- Unauthenticated calls return `401` with `WWW-Authenticate: Bearer resource_metadata="https://doodlos.com/.well-known/oauth-protected-resource"`; tokens are opaque OAuth 2.1 access tokens bound to `https://doodlos.com/api/mcp`.

## 2. Restart the MCP client and verify

- The server starts with: `[doodlos-mcp] ready (payment mode: ..., base: https://doodlos.com, max price: ...)`.
- `tools/list` on the stdio server must return exactly two tools: `generate_video` and `get_video` (the remote server at `https://doodlos.com/api/mcp` also returns `get_profile`).
- Quick free check: call `get_video` with `{ "id": "job_LbWHKkzkmxAZMOLG" }`; it returns status/result data without any payment.
- Paid check: call `generate_video` with a prompt of at least 20 characters and `duration: 20` (costs 0.50 USDC in x402 mode, or 20 Doodlos credits with an API key); then poll `get_video` until `status` is `completed` and open `content_url`.

## Requirements

- Node.js 20 or newer (`npx` must be on PATH).
- Outbound HTTPS access to `https://doodlos.com` and a Base mainnet RPC endpoint (only for x402 mode).
- No account, API key or subscription is required in x402 mode.

## Links

- npm: https://www.npmjs.com/package/doodlos-mcp
- Repository: https://github.com/novabiz-enterprise/doodlos-mcp
- Glama listing: https://glama.ai/mcp/servers/novabiz-enterprise/doodlos-mcp
- mcpservers.org: https://mcpservers.org/servers/novabiz-enterprise/doodlos-mcp
- OpenAPI: https://doodlos.com/openapi.json
- x402 manifest: https://doodlos.com/.well-known/x402

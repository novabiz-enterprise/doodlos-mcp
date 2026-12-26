---
name: doodlos-video
description: Generate a finished 1080p video with Doodlos from a text brief (AI script, visuals, voice-over, music and 3D motion design), poll the job and return the MP4 link. Use for product promos, short-form ads, explainers, faceless videos and logo reveals. Each video costs 0.025 USDC per second on Base via x402 (20 s = 0.50 USDC, 360 s = 9 USDC).
---

# Doodlos AI Video

Use the `doodlos` MCP server (tools `mcp__doodlos__generate_video` and `mcp__doodlos__get_video`) to turn a text brief into a finished 1080p video: AI script, visuals, AI voice-over, music and 3D motion design.

## Before generating (costs real money)

- Doodlos is pay-per-video through x402 in USDC on Base: **0.025 USDC per second** of requested duration (20 s = 0.50 USDC, 60 s = 1.50 USDC, 360 s = 9 USDC). `get_video` is free.
- The Hermes plugin marks the server `untrusted`, so Hermes asks before every tool call and refuses calls in unattended runs. Never try to bypass that approval; the user can choose "Always" to remember a tool.
- Confirm the duration and price with the user before calling `generate_video`, unless they already gave the duration and accepted the cost. Pick the shortest duration that fits the brief: 20-30 s suits Reels, TikTok and Shorts ads, 60-120 s suits explainers.
- Payment needs either `X402_PRIVATE_KEY` (a Base wallet holding USDC and a little ETH; recommended) or `DOODLOS_API_KEY` in the Hermes profile `.env`. If `generate_video` returns "No payment configured", ask the user to set one with `hermes plugins config doodlos` (or in `~/.hermes/.env`) and `/reload mcp`. Never ask the user to paste a private key into chat.

## Writing the brief

A good `prompt` (at least 20 characters) states: product or offer, audience, key message, tone, visual style and call to action. Example: "30 s product ad for a stainless-steel water bottle: target hikers, show condensation and durability in the mountains, energetic tone, bold 3D motion graphics, CTA 'Shop now at example.com'."

Options:

- `duration`: 20-360 seconds (default 20)
- `aspect_ratio`: `16:9` (YouTube, web), `9:16` (Reels, TikTok, Shorts), `1:1` (feed)
- `language`: BCP-47 voice-over code, e.g. `en`, `fr`, `ar`, `pt-BR`
- `voice`: include AI voice-over (default `true`)
- `music`: `"off"` (default) or a library track id

## Workflow

1. Call `mcp__doodlos__generate_video` with `prompt`, `duration`, `aspect_ratio`, `language` (and `voice` or `music` when relevant).
2. The result is a job object with `id`, `status`, the payment settlement (transaction hash and payer when paying with x402) and, once finished, `content_url`. Report the job id and cost to the user.
3. Poll `mcp__doodlos__get_video` with the job `id` every 30-60 seconds until `status` is `completed` or `failed`; do not poll faster than every 15 seconds.
4. When completed, give the user `content_url` (the MP4) and mention that the link is kept for 30 days. Offer to fetch or embed the file if they want it locally.

## Errors

- "Refusing to pay: the x402 price exceeds DOODLOS_MAX_PRICE_USDC=..." means the quote is above the per-call cap. Tell the user the cap and the requested duration; they can raise `DOODLOS_MAX_PRICE_USDC` in `~/.hermes/.env` if they accept the price.
- Invalid input (prompt under 20 characters, duration outside 20-360) is rejected before any payment. Fix the arguments and retry.
- HTTP 402/403/5xx from Doodlos: report the message and do not retry a paid call blindly, since a successful call has already been paid.

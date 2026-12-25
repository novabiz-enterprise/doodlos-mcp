import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { DoodlosClient, type GenerateVideoInput } from "./doodlos.js";

function errorText(err: unknown): string {
  if (err instanceof Error) {
    const status =
      "status" in err && typeof (err as { status?: unknown }).status === "number"
        ? ` (HTTP ${(err as { status: number }).status})`
        : "";
    return `${err.message}${status}`;
  }
  return String(err);
}

export function createDoodlosServer(client = new DoodlosClient()): McpServer {
  const server = new McpServer(
    {
      name: "doodlos",
      version: "1.0.0",
    },
    {
      capabilities: { tools: {} },
      instructions:
        "Doodlos turns a text brief into a finished 1080p video (20-360 s, 16:9/9:16/1:1) with AI script, visuals, AI voice-over, music and 3D motion design (3D card decks, camera moves, glitch stings, typographic swaps, logo reveals, continuous transitions). " +
        "Workflow: call generate_video (paid per call, 0.025 USDC per second of requested duration: 20 s = 0.50 USDC, 360 s = 9 USDC, paid automatically via x402 in USDC on Base), then call get_video with the returned id every 15-30 seconds until status is 'completed', then fetch content_url for the MP4. " +
        "get_video is free.",
    },
  );

  server.registerTool(
    "generate_video",
    {
      title: "Generate AI video with Doodlos",
      description:
        "Create a Doodlos AI video (20-360 s, 1080p, 16:9/9:16/1:1) with AI script, visuals, voice-over, music and 3D motion design. " +
        "Paid per call in USDC on Base via x402: 0.025 USDC per second of requested duration (20 s = 0.50 USDC; 360 s = 9 USDC). " +
        "Returns a job object; poll get_video with its id until status is 'completed', then fetch content_url for the MP4.",
      inputSchema: {
        prompt: z
          .string()
          .min(20)
          .describe(
            "Detailed brief for the video (at least 20 characters): product, audience, key message, tone, visual style, CTA.",
          ),
        duration: z
          .number()
          .int()
          .min(20)
          .max(360)
          .default(20)
          .describe(
            "Video length in seconds, 20-360. Price is 0.025 USDC per second (20 s = 0.50 USDC, 360 s = 9 USDC).",
          ),
        aspect_ratio: z
          .enum(["16:9", "9:16", "1:1"])
          .default("16:9")
          .describe("Output format: 16:9 landscape, 9:16 vertical (reels/shorts), 1:1 square."),
        language: z
          .string()
          .min(2)
          .max(10)
          .default("en")
          .describe('Voice-over language as a BCP-47 code, e.g. "en", "fr", "ar", "pt-BR".'),
        music: z
          .string()
          .max(64)
          .optional()
          .describe('Background music: "off" (default), or a music library track id.'),
        voice: z
          .boolean()
          .default(true)
          .describe("Include AI voice-over narration (default true)."),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const input: GenerateVideoInput = {
          prompt: args.prompt,
          duration: args.duration,
          aspect_ratio: args.aspect_ratio,
          language: args.language,
          music: args.music,
          voice: args.voice,
        };
        const result = await client.generateVideo(input);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: "text", text: errorText(err) }],
        };
      }
    },
  );

  server.registerTool(
    "get_video",
    {
      title: "Get Doodlos video status and result",
      description:
        "Get the status, progress and result of a Doodlos video job created with generate_video. " +
        "Free. Poll until status is 'completed', then fetch the returned content_url for the MP4 (307 redirect to storage, available for 30 days).",
      inputSchema: {
        id: z.string().min(1).describe("Video job id returned by generate_video."),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      try {
        const result = await client.getVideo(args.id);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: "text", text: errorText(err) }],
        };
      }
    },
  );

  return server;
}

import { GoogleGenAI } from "@google/genai";
import { NextRequest } from "next/server";
import Ably from "ably";
import {
  createEncoderCore,
  createDecoderCore,
  type Codec,
} from "@ably/ai-transport";

/**
 * TInput - whatever client sends to agent (eg: text, tools, regenarate content)
 * TOutput - agent sends to cleint
 * isStreamStart - type guard to identify start of stream
 * isStreamDelta - type guard to identify delta of stream
 * isStreamEnd - type guard to identify end of stream
 *
 * FLOW - pub/sub pattern:
 * Client sends prompt: encoder.publishInput(userMessage) publishes TInput to the Ably channel
 * Agent receives prompt: Agent's decoder receives TInput from the channel subscription
 * Agent streams response: encoder.publishOutput(output) publishes TOutput (stream-start, deltas, stream-end) to the same channel
 * Client receives response: Client's decoder receives TOutput from the channel and renders it
 */

type TInput = {
  userId: string;
  UserMessage: string;
};

type TOutput = {
  id: string;
  kind: "stream-start" | "stream-delta" | "stream-end";
  delta?: string;
};

function isStreamStart(
  output: TOutput,
): output is TOutput & { kind: "stream-start" } {
  return output.kind === "stream-start";
}

function isStreamDelta(
  output: TOutput,
): output is TOutput & { kind: "stream-delta" } {
  return output.kind === "stream-delta";
}

function isStreamEnd(
  output: TOutput,
): output is TOutput & { kind: "stream-end" } {
  return output.kind === "stream-end";
}

const ai = new GoogleGenAI({
  apiKey: "Gemini_API_Key",
});

const myCodec: Codec<TInput, TOutput> = {
  init() {
    return { messages: [], openStreams: new Map() };
  },
  // fold(projection, event, meta) {
  //   // reduce one event into the per-Run projection, using meta.serial for idempotency
  //   return projection;
  // },
  createEncoder(channel: Ably.Channel, options: unknown) {
    const core = createEncoderCore(channel, options);
    return {
      publishInput: async (input: TInput, opts: unknown) =>
        core.publishDiscrete(
          // { name: 'ai-input', data: input, codecHeaders: { 'codec-type': input.kind } },
          opts,
        ),
      publishOutput: async (output: TOutput, opts: unknown) => {
        if (isStreamStart(output)) {
          return core.startStream(
            output.id,
            { name: "ai-output", data: output.delta ?? "" },
            opts,
          );
        }
        if (isStreamDelta(output)) {
          core.appendStream(output.id, output.delta);
          return;
        }
        if (isStreamEnd(output)) {
          return core.closeStream(output.id, { name: "ai-output", data: "" });
        }
        return core.publishDiscrete({ name: "ai-output", data: output }, opts);
      },
      cancel: () => core.cancelAllStreams(),
      close: () => core.close(),
    };
  },
  // createDecoder() {
  //   const core = createDecoderCore({
  //     buildStartEvents: (tracker) => [{ type: 'stream-start', id: tracker.streamId }],
  //     buildDeltaEvents: (tracker, delta) => [{ type: 'stream-delta', id: tracker.streamId, delta }],
  //     buildEndEvents: (tracker) => [{ type: 'stream-end', id: tracker.streamId }],
  //     decodeDiscrete: (payload) => [payload.data],
  //   });
  //   return {
  //     decode: (message) => {
  //       const events = core.decode(message);
  //       // Tag each event as TInput or TOutput based on the wire name.
  //       return message.name === 'ai-input'
  //         ? { inputs: events, outputs: [] }
  //         : { inputs: [], outputs: events };
  //     },
  //   };
  // },
  // getMessages(projection) {
  //   // return CodecMessage<TMessage>[] for rendering
  //   return projection.messages;
  // },
  // createUserMessage(message) {
  //   return { kind: 'user-message', message };
  // },
  // createRegenerate(target, parent) {
  //   return { kind: 'regenerate', target, parent };
  // },
};

async function POST(req: NextRequest) {
  const { userId, prompt }: { userId: string; prompt: string } =
    await req.json();
  if (!userId || !prompt) {
    return new Response("userId and prompt are required", { status: 400 });
  }

  // getting channel
  const streamId = `stream-${userId}-${Date.now()}`;
  const channel = new Ably.Realtime({
    key: process.env.ABLY_API_KEY,
  }).channels.get(`user-${userId}`);
  const encoder = myCodec.createEncoder(channel, {});

  const airesp = await ai.models.generateContentStream({
    model: "gemini-2.0-flash",
    contents: prompt,
    config: {
      maxOutputTokens: 200,
    },
  });
  await encoder.publishOutput(
    { id: streamId, kind: "stream-start", delta: "" },
    {},
  );

  for await (const chunk of airesp) {
    console.log(chunk);
    await encoder.publishOutput(
      { id: streamId, kind: "stream-delta", delta: chunk },
      {},
    );
  }

  await encoder.publishOutput({ id: streamId, kind: "stream-end" }, {});
}

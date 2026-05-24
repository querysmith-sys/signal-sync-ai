// 1. talk to llm and get the response and send it to ably
// 2. ably will stream the response to client and update the ui

import { GoogleGenAI } from "@google/genai";
import { NextRequest } from "next/server";
import Ably from "ably";
import { createServerTransport } from "@ably/ai-transport";

type PayLoad = {
  id: string;
  parts: { text: string }[];
  role: string;
};
type PromptRequest = {
  userPrompt: string;
  userId: string;
  roomId: string;
};

const genAI = new GoogleGenAI({
  apiKey: process.env.Gemini_API_Key,
});
const ably = new Ably.Realtime({
  key: process.env.ABLY_API_KEY,
});

const codec = {
  //  sending the data  to ably in structured format, in this format ably strem the data to client and client can decode the data using the same codec
  createEncoder(message: { content: string }) {
    return {
      id: crypto.randomUUID(),
      role: "assistant",
      parts: [{ type: "text", text: message.content }],
    };
  },

  createDecoder(data: PayLoad) {
    return {
      id: data.id,
      content: data.parts[0].text,
      sender: data.role,
    };
  },
  // TODO: complete the whole flow
  createAccumulator(streamData: string) {},

  // createEncoder, createDecoder, createAccumulator, isTerminal
};

export async function POST(req: NextRequest) {
  const body: PromptRequest = await req.json();
  const { userPrompt, userId, roomId } = body;
  if (!userPrompt || userId || roomId) {
    return new Response("Prompt is required", { status: 400 });
  }
  const response = await genAI.models.generateContent({
    model: "gemini-2.0-flash",
    contents: userPrompt,
  });
  console.log(response);

  const channel = ably.channels.get(roomId);
  // const transport = createServerTransport()
}

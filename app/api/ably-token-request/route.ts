import { auth } from "@clerk/nextjs/server";
import Ably from "ably";
import { NextResponse } from "next/server";

export async function GET() {
  // extract the userid of current user from auth object
  const userId = (await auth()).userId;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // generate  token Request using ably sdk
  const ably = new Ably.Rest({ key: process.env.ABLY_API_KEY });
  const channel = ably.channels.get(`chat-${userId}`);
  const TokenRequest = await ably.auth.createTokenRequest({
    clientId: userId,
    capability: { channel: ["subscribe", "publish"] },
  });
  return NextResponse.json(TokenRequest, { status: 200 });
}

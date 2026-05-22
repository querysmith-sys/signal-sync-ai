"use client";
import Ably from "ably";
import Link from "next/link";
export default function Home() {
  function handleConnectAbly() {
    /**  another api call to connect to ably using the token request data and subscribe to a channel
         here, authcallback special function is used  which handles the expiry of the token and re authenticate /re fetch the toekn back from server
         can be handle using normal api call, but need to built complex logic to handle the expiry of token and re authentication
    */
    //TODO: LLM chat pipeline
    const ablyRealtime = new Ably.Realtime({
      authCallback: async (tokenParams, callback) => {
        try {
          const res = await fetch("/api/ably-token-request");
          const tokenRequest = await res.json();
          callback(null, tokenRequest);
        } catch {
          callback("An unexpected error occurred", null);
        }
      },
    });

    ablyRealtime.connection.on("connected", () => {
      // TODO: show handle ChatUI
      alert("Connected showing chatUI.....");
    });
    ablyRealtime.connection.on("failed", (stateChange) => {
      console.error("Ably connection failed permanently:", stateChange.reason);
      <Link href="/" />;
    });
    ablyRealtime.connection.on("disconnected", () => {
      console.warn("Temporary disconnect. Ably is trying to reconnect...");
    });
  }
  return (
    <div>
      <h1 className="text-2xl font-bold">Welcome to SignalSyncAI</h1>
      <button
        className="bg-blue-500 text-white px-4 py-2 rounded"
        onClick={handleConnectAbly}
      >
        Connnect to ably
      </button>
      <button className="bg-gray-500 text-white px-4 py-2 rounded">
        Without ably
      </button>
    </div>
  );
}

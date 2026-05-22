export default function Home() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Welcome to SignalSyncAI</h1>
      <button className="bg-blue-500 text-white px-4 py-2 rounded">
        Connnect to ably
      </button>
      <button className="bg-gray-500 text-white px-4 py-2 rounded">
        Without ably
      </button>
    </div>
  );
}

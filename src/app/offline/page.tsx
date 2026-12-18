export default function OfflinePage() {
  return (
    <main className="mx-auto max-w-md px-6 py-16 text-center">
      <h1 className="text-2xl font-bold">You’re offline</h1>
      <p className="mt-2 text-slate-600">
        Expenses you save are stored safely on this device and will sync
        automatically when your connection returns. They are not submitted
        until sync confirms.
      </p>
    </main>
  );
}

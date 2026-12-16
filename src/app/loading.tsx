export default function Loading() {
  return (
    <div className="min-h-screen bg-[#f4f6fa] flex flex-col">
      <div className="h-[72px] bg-[#0b1a33]" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 w-full flex-1">
        <div className="flex items-center justify-center gap-3 text-sm font-semibold text-[#6c7791] py-24">
          <span className="w-5 h-5 rounded-full border-2 border-[#0f8a5f] border-t-transparent animate-spin" />
          Loading…
        </div>
      </div>
    </div>
  );
}

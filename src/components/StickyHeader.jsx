export default function StickyHeader() {
  return (
    <header id="stickyHeader" className="fixed top-5 left-0 right-0 z-40 px-4 sm:px-8 flex items-center justify-between pointer-events-none transition-all duration-500 opacity-0 -translate-y-4">
      <div className="editorial-glass px-4 py-2 rounded-full flex items-center gap-3 pointer-events-auto shadow-2xl">
        <span className="w-2 h-2 rounded-full bg-rosegold animate-ping" />
        <span id="coupleTitleBadge" className="font-serif italic text-base sm:text-lg tracking-wide text-cream">You &amp; Her</span>
      </div>
      <div className="editorial-glass px-5 py-2 rounded-full flex items-center gap-3 pointer-events-auto shadow-2xl">
        <span className="text-[11px] uppercase tracking-[0.22em] text-sand/70 hidden sm:inline">Chapter</span>
        <span id="activeChapterYear" className="font-serif text-lg sm:text-xl font-medium text-rosegold">2023.06.21</span>
      </div>
      <button
        data-admin-only="true"
        type="button"
        onClick={() => window.openEditorModal()}
        className="editorial-glass hover:bg-rosegold/20 hover:border-rosegold/40 transition-all duration-300 px-4 py-2 rounded-full flex items-center gap-2 pointer-events-auto shadow-2xl text-xs sm:text-sm tracking-wider uppercase text-cream"
      >
        <svg className="w-4 h-4 text-rosegold" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" d="M12 4v16m8-8H4" />
        </svg>
        <span className="hidden sm:inline">Personalize</span>
      </button>
    </header>
  );
}

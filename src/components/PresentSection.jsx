export default function PresentSection() {
  return (
    <section id="presentSection" className="relative z-10 py-28 sm:py-36 px-6 border-t border-cream/10 bg-gradient-to-b from-obsidian via-espresso to-obsidian">
      <div className="max-w-3xl mx-auto text-center">
        <div className="relative inline-flex items-center justify-center mb-10">
          <span className="absolute w-16 h-16 rounded-full bg-rosegold/20 animate-ping" />
          <span className="relative w-5 h-5 rounded-full bg-rosegold timeline-glow border-2 border-cream" />
        </div>
        <p className="text-xs uppercase tracking-[0.32em] text-rosegold mb-3">And Now — The Present Moment</p>
        <div id="liveNowClock" className="font-mono text-sm sm:text-base text-sand/80 tracking-widest mb-8">Loading current timestamp...</div>
        <h2 className="font-serif text-4xl sm:text-6xl text-cream font-normal leading-tight mb-8">
          Still Choosing You, <span className="italic text-rosegold">Every Single Day.</span>
        </h2>
        <div className="editorial-glass rounded-3xl p-8 sm:p-12 text-left relative overflow-hidden shadow-2xl mb-12">
          <div className="absolute top-0 right-0 w-40 h-40 bg-rosegold/10 rounded-full blur-3xl pointer-events-none" />
          <div className="flex items-center justify-between border-b border-cream/10 pb-5 mb-6">
            <span className="font-serif italic text-2xl text-rosegold">A Note For You</span>
            <span className="text-xs uppercase tracking-[0.2em] text-sand/60">2023 → Forever</span>
          </div>
          <p id="loveLetterBody" className="font-serif text-xl sm:text-2xl leading-relaxed text-cream/95 italic mb-8">
            "Looking back at 2023/06/21 at 22:15, I had no idea how deeply you would become my home. Through every season, late-night talk, and quiet laugh, you have turned ordinary days into the best memories of my life. Here is to everything we have built—and every chapter still waiting for us."
          </p>
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-sand/60">Forever yours,</p>
              <p id="letterSignature" className="font-serif text-2xl text-cream mt-0.5">Always Me</p>
            </div>
            <button id="sendHeartBtn" type="button" onClick={(event) => window.triggerHeartBurst(event)} className="group relative inline-flex items-center gap-3 px-7 py-3.5 rounded-full bg-gradient-to-r from-rosegold to-amberGlow text-obsidian font-medium text-sm tracking-wider uppercase shadow-[0_10px_30px_rgba(216,164,143,0.35)] hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer">
              <svg className="w-5 h-5 fill-obsidian transition-transform group-hover:scale-125" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
              <span>Send a Heart</span>
              <span id="heartCounterBadge" className="ml-1 px-2 py-0.5 rounded-full bg-obsidian/15 text-xs font-mono">0</span>
            </button>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-4 text-xs uppercase tracking-[0.2em] text-sand/70">
          <button data-admin-only="true" type="button" onClick={() => window.openEditorModal()} className="px-5 py-2.5 rounded-full border border-cream/15 hover:border-rosegold hover:text-cream transition-colors">
            + Add New Memory
          </button>
          <button type="button" onClick={() => window.exportStandaloneHTML()} className="px-5 py-2.5 rounded-full border border-cream/15 hover:border-rosegold hover:text-cream transition-colors">
            Download Our Webpage
          </button>
        </div>
      </div>
    </section>
  );
}

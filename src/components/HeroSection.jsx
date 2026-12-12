export default function HeroSection() {
  return (
    <section id="heroSection" className="relative min-h-screen flex flex-col justify-between items-center px-6 py-10 sm:py-14 z-10 border-b border-cream/10">
      <div className="w-full max-w-6xl flex justify-between items-center text-[11px] sm:text-xs uppercase tracking-[0.25em] text-sand/75">
        <span>Archive of Us</span>
        <span className="font-mono text-rosegold">22:15:00 ICT</span>
        <button type="button" onClick={() => window.openEditorModal()} className="hover:text-rosegold transition-colors underline underline-offset-4 decoration-rosegold/40">
          Edit Story
        </button>
      </div>

      <div className="max-w-4xl mx-auto text-center my-auto py-12">
        <div className="inline-flex items-center gap-3 px-4 py-1.5 rounded-full border border-rosegold/30 bg-rosegold/5 mb-8">
          <span className="w-1.5 h-1.5 rounded-full bg-rosegold" />
          <span className="text-xs sm:text-sm tracking-[0.28em] uppercase text-rosegold font-medium">2023 . 06 . 21 — 22:15</span>
        </div>
        <h1 id="heroHeadline" className="font-serif text-5xl sm:text-7xl md:text-8xl font-normal tracking-tight leading-[0.98] text-cream mb-6">
          Where Our Story <span className="italic text-rosegold font-light">Began</span>
        </h1>
        <p id="heroSubtitle" className="max-w-xl mx-auto text-sand/85 text-base sm:text-lg font-light leading-relaxed mb-12">
          Every second since that quiet night at 22:15 has unfolded into my favorite chapter. Scroll down to walk through our moments together.
        </p>
        <div className="editorial-glass rounded-3xl p-6 sm:p-8 max-w-3xl mx-auto shadow-[0_25px_70px_rgba(0,0,0,0.65)]">
          <p className="text-[11px] uppercase tracking-[0.28em] text-sand/70 mb-5">Time Elapsed Since 2023/06/21 22:15</p>
          <div className="grid grid-cols-5 gap-2 sm:gap-4 text-center">
            {[
              ['countYears', 'Years', '0'],
              ['countDays', 'Days', '0'],
              ['countHours', 'Hours', '00'],
              ['countMinutes', 'Mins', '00'],
              ['countSeconds', 'Secs', '00'],
            ].map(([id, label, initial]) => (
              <div key={id} className={`bg-obsidian/60 rounded-2xl py-3 sm:py-4 px-1 border ${id === 'countSeconds' ? 'border-rosegold/25' : 'border-cream/5'}`}>
                <div id={id} className={`font-serif text-3xl sm:text-5xl font-medium ${id === 'countSeconds' ? 'text-amberGlow' : 'text-cream'}`}>{initial}</div>
                <div className="text-[10px] sm:text-xs uppercase tracking-[0.2em] text-rosegold mt-1">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <a href="#timelineStart" className="group flex flex-col items-center gap-3 text-sand/70 hover:text-cream transition-colors cursor-pointer">
        <span className="text-[11px] uppercase tracking-[0.3em]">Scroll to Begin</span>
        <div className="w-[1px] h-12 bg-cream/15 relative overflow-hidden">
          <div className="w-full h-1/2 bg-rosegold animate-bounce" />
        </div>
      </a>
    </section>
  );
}

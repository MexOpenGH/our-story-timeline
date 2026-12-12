export default function TimelineSection() {
  return (
    <main id="timelineStart" className="relative z-10 max-w-6xl mx-auto px-4 sm:px-8 pt-24 pb-32">
      <div className="text-center max-w-xl mx-auto mb-24">
        <span className="text-xs uppercase tracking-[0.3em] text-rosegold block mb-3">Chronicle</span>
        <h2 className="font-serif text-4xl sm:text-5xl text-cream font-normal">Moments Frozen in Time</h2>
      </div>
      <div id="timelineWrapper" className="relative">
        <div className="absolute left-5 md:left-1/2 top-0 bottom-0 w-[1px] bg-cream/10 -translate-x-1/2" />
        <div id="timelineProgressLine" className="absolute left-5 md:left-1/2 top-0 w-[2px] bg-gradient-to-b from-rosegold via-amberGlow to-rosegold timeline-glow -translate-x-1/2 transition-all duration-75" style={{ height: '0%' }} />
        <div id="milestonesContainer" className="space-y-24 sm:space-y-32" />
      </div>
    </main>
  );
}

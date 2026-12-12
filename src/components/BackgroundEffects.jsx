export default function BackgroundEffects() {
  return (
    <>
      <div className="film-grain" aria-hidden="true" />
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
        <div className="absolute -top-40 -left-40 w-[34rem] h-[34rem] bg-rosegold/10 rounded-full blur-[130px] animate-pulse-slow" />
        <div className="absolute top-1/2 -right-40 w-[30rem] h-[30rem] bg-amberGlow/10 rounded-full blur-[140px] animate-pulse-slow" style={{ animationDelay: '2s' }} />
        <div className="absolute -bottom-40 left-1/3 w-[36rem] h-[36rem] bg-rosegold/10 rounded-full blur-[150px] animate-pulse-slow" style={{ animationDelay: '4s' }} />
      </div>
    </>
  );
}

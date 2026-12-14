export function BootSequence() {
  return (
    <div className="boot-screen" data-boot="" hidden>
      <div className="boot-terminal mono">
        <strong>ON THE LINE.</strong>
        <ul aria-hidden="true">
          <li data-boot-task="poster">Mounting frame archive <span>…</span></li>
          <li data-boot-task="font">Loading type system <span>…</span></li>
          <li data-boot-task="reel">Buffering showreel <span>…</span></li>
        </ul>
        <progress data-boot-progress="" value={0} max={3} aria-label="Portfolio loading progress" />
        <button type="button" data-boot-skip="">Skip intro <span aria-hidden="true">↵</span></button>
      </div>
    </div>
  );
}

export function Preface() {
  return (
    <section className="preface" aria-labelledby="work-title">
      <h2 id="work-title">Work<br /><em>under load.</em></h2>
      <p>From validating camera streams on silicon to moving financial data through an exchange to building diagnostic tools for eBay’s distributed systems.</p>
      <nav className="chapter-nav" aria-label="Work chapters">
        <a href="#ebay"><span>01</span>Incident room<b>↘</b></a>
        <a href="#cme"><span>02</span>Market floor<b>↘</b></a>
        <a href="#intel"><span>03</span>Silicon lab<b>↘</b></a>
        <a href="#projects"><span>04</span>Project arcade<b>↘</b></a>
      </nav>
    </section>
  );
}

import { EmailAction } from './EmailAction';

export function Contact({ email }: { email?: string }) {
  return (
    <footer id="contact">
      <div className="footer-main">
        <p className="label">Contact / Sahil Pandey</p>
        <h2>Let’s work<br /><em>together.</em></h2>
        <div className="footer-links">
          {email && <EmailAction address={email} />}
          <a href="/Sahil-Pandey-Resume.pdf" download>Download résumé ↧</a>
          <a href="https://www.linkedin.com/in/spsahilpandey/" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
          <a href="https://github.com/Sahil-Pandey" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
        </div>
      </div>
      <a className="text-link" href="#opening">Back to opening ↑</a>
    </footer>
  );
}

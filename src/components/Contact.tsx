import { ContactFinale } from './ContactFinale';

export function Contact({ email }: { email?: string }) {
  return (
    <footer id="contact">
      <div className="footer-main">
        <p className="label">Contact / Sahil Pandey</p>
        <h2>Let’s work<br /><em>together.</em></h2>
        {email && (
          <a className="footer-email" href={'mailto:' + email}>
            <span>{email}</span><span aria-hidden="true">↗</span>
          </a>
        )}
        <nav className="footer-links" aria-label="Résumé and profiles">
          <a href="/Sahil-Pandey-Resume.pdf" download>Download résumé <span aria-hidden="true">↓</span></a>
          <a href="https://www.linkedin.com/in/spsahilpandey/" target="_blank" rel="noopener noreferrer">LinkedIn <span aria-hidden="true">↗</span></a>
          <a href="https://github.com/Sahil-Pandey" target="_blank" rel="noopener noreferrer">GitHub <span aria-hidden="true">↗</span></a>
        </nav>
      </div>
      <ContactFinale />
      <a className="footer-back" href="#opening">Back to opening <span aria-hidden="true">↑</span></a>
    </footer>
  );
}

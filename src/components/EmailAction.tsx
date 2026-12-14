'use client';

import { useEffect, useState } from 'react';

export function EmailAction({ address }: { address: string }) {
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => setMessage(''), 2600);
    return () => window.clearTimeout(timeout);
  }, [message]);

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(address);
      setMessage('Email copied');
    } catch {
      setMessage('Use Email me to open your email app.');
    }
  }

  return (
    <>
      <a href={'mailto:' + address}>Email me ↗</a>
      <button type="button" onClick={copyEmail}>Copy email</button>
      <span className="contact-status mono" role="status">{message}</span>
    </>
  );
}

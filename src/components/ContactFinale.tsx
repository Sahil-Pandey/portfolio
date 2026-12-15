'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';

const hands = [
  { cards: ['10♠', 'J♠', 'Q♠', 'K♠', 'A♠'], name: 'Royal flush', message: 'The best hand in poker.', motion: 'cascade', tone: 'gold' },
  { cards: ['2♣', '5♥', '8♠', 'J♦', 'K♣'], name: 'Oops — better luck next time.', message: 'King high. Give it another deal.', motion: 'scatter', tone: 'smoke' },
  { cards: ['2♥', '6♥', '9♥', 'J♥', 'A♥'], name: 'Wow, a flush!', message: 'Five hearts. Great hand.', motion: 'orbit', tone: 'rose' },
  { cards: ['7♣', '7♦', '7♠', 'K♥', 'K♣'], name: 'Full house!', message: 'Sevens full of kings.', motion: 'cascade', tone: 'rose' },
  { cards: ['4♦', '5♣', '6♥', '7♠', '8♦'], name: 'That’s a straight.', message: 'Five ranks in a row.', motion: 'scatter', tone: 'gold' },
  { cards: ['Q♠', 'Q♥', 'Q♣', 'Q♦', '3♣'], name: 'Four of a kind!', message: 'All four queens showed up.', motion: 'orbit', tone: 'gold' },
  { cards: ['A♣', '4♥', '6♣', '9♦', 'J♠'], name: 'The deck wins this one.', message: 'Ace high. Better luck next time.', motion: 'scatter', tone: 'smoke' },
];

const fan = [
  { spread: -84, drop: 14, angle: -29, direction: -1 },
  { spread: -44, drop: -12, angle: -15, direction: 1 },
  { spread: 0, drop: -22, angle: 0, direction: -1 },
  { spread: 44, drop: -12, angle: 15, direction: 1 },
  { spread: 84, drop: 14, angle: 29, direction: -1 },
];

export function ContactFinale() {
  const stage = useRef<HTMLDivElement>(null);
  const [deal, setDeal] = useState(0);
  const [revealed, setRevealed] = useState(0);
  const hand = hands[Math.max(0, deal - 1) % hands.length];
  const showResult = revealed === deal;

  useEffect(() => {
    const target = stage.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setDeal(previous => previous || 1);
      }
    }, { threshold: 0.4 });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!deal) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const reveal = () => setRevealed(deal);
    const timer = window.setTimeout(reveal, motion.matches ? 0 : 2350);
    const onMotionChange = () => { if (motion.matches) reveal(); };
    motion.addEventListener('change', onMotionChange);
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener('change', onMotionChange);
    };
  }, [deal]);

  return (
    <div className="contact-finale" ref={stage} data-tone={hand.tone}>
      <div className="finale-table" data-dealing={deal > 0 || undefined} data-motion={hand.motion} key={deal} aria-hidden="true">
        <div className="finale-orbit" />
        <div className="finale-ribbon" />
        <div className="finale-deck" />
        {hand.cards.map((card, index) => {
          const suit = card.slice(-1);
          const rank = card.slice(0, -1);
          const slot = fan[index];
          // An orbit reveals from the outside in; a scatter springs from opposite edges.
          const order = hand.motion === 'orbit' ? [0, 2, 4, 3, 1][index] : index;
          return (
            <div className="finale-card" key={card} data-red={suit === '♥' || suit === '♦' || undefined} style={{
              '--spread': `${slot.spread}%`, '--drop': `${slot.drop}%`, '--angle': `${slot.angle}deg`,
              '--direction': slot.direction, '--order': order, '--layer': index,
            } as CSSProperties}>
              <div className="finale-turn">
                <div className="finale-face finale-front">
                  <span className="finale-rank">{rank}<small>{suit}</small></span>
                  <span className="finale-suit">{suit}</span>
                  <span className="finale-rank finale-rank--bottom">{rank}<small>{suit}</small></span>
                </div>
                <div className="finale-face finale-back"><span>♠</span></div>
              </div>
            </div>
          );
        })}
        <div className="finale-glint" />
      </div>
      <div className="finale-result" role="status" aria-atomic="true">
        {showResult ? <><strong>{hand.name}</strong><span>{hand.message}</span></> : <span>Dealing…</span>}
      </div>
      <button type="button" className="finale-replay" onClick={() => setDeal(previous => previous + (previous === 0 ? 2 : 1))}>
        <span aria-hidden="true">↻</span> Deal again
      </button>
    </div>
  );
}

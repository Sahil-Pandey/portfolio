'use client';

import { useEffect } from 'react';
import { useControls } from 'leva';
import { defaultPasses, type WorldPasses } from './WorldFx';

export default function WorldFxControls({ onChange }: { onChange: (passes: WorldPasses) => void }) {
  const { bloom, noise, vignette, aberration, ink } = useControls('World passes', defaultPasses);
  useEffect(() => onChange({ bloom, noise, vignette, aberration, ink }), [aberration, bloom, ink, noise, onChange, vignette]);
  return null;
}

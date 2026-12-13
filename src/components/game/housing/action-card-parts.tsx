/** Coloured effect pills. The colour comes from the stat (see home-hud.css, data-stat). */
export function ActionEffects({ effects }: { effects: { stat: string; label: string }[] }) {
  if (effects.length === 0) return null;
  return (
    <span className="home-action-effects">
      {effects.map((effect) => (
        <span key={effect.stat} className="home-effect" data-stat={effect.stat}>
          +{effect.label}
        </span>
      ))}
    </span>
  );
}

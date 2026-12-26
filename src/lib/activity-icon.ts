/** Picks a card icon from the activity's name, since activities do not carry one. */
export function activityIcon(label: string): string {
  const text = label.toLowerCase();
  if (/chop|jollof|food|eat|meal|suya|rice|soup|kitchen/.test(text)) return "🍛";
  if (/drink|bar|beer|juice|tea|coffee/.test(text)) return "🍺";
  if (/work|job|shift|shop|sell|trade/.test(text)) return "💼";
  if (/court|legal|judge|case/.test(text)) return "⚖️";
  if (/party|dance|music|fun|game|play/.test(text)) return "🎉";
  if (/gym|sport|run|exercise|swim/.test(text)) return "🏃";
  return "✨";
}

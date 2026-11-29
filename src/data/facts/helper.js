// Compact builder for stadium facts. Seats are rounded, so they show as "about".
export const s = (opened, seats, facts, name, city, factsHe) => ({
  ...(opened ? { opened } : {}),
  ...(seats ? { seats, approx: true } : {}),
  facts,
  he: { name, city, facts: factsHe },
});

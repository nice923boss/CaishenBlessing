// Timing of the show in seconds, shared by the pictures and the sound.
// The score runs at 108.75 bpm; its first downbeat falls on the moment the coin drops.
export const BEAT = 60 / 108.75;
export const DROP = 2.4;
/** Time of a bar (and a beat inside it) of the score. */
export const bar = (n, beat = 0) => DROP + (n * 4 + beat) * BEAT;

export const AT = {
  drop: DROP,
  face: bar(1), // the lamps have caught, the statue lights up
  wake: bar(2), // the dragons wake
  fly: bar(3), // they leave their pillars
  spiral: bar(4),
  rise: bar(6), // up through the turning dome
  open: bar(9), // the roof opens: the score falls quiet
  heaven: bar(11), // through the clouds
  gate: bar(12.5),
  reveal: bar(14), // full score again: the God of Wealth
  near: bar(16),
  bow: bar(18), // he bows, and it rains coins
  fire: bar(20),
  words: bar(22), // four golden characters, one per beat
  back: bar(24), // home to the temple
  card: bar(25),
  end: bar(26, 2),
};
export const LENGTH = AT.end;

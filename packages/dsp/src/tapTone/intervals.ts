/** The interval from one frequency (Hz) up to another, in semitones (build-summary-cards). */
export const semitoneGap = (from: number, to: number): number => 12 * Math.log2(to / from);

/**
 * How long a resonance takes to drop 20 dB, in milliseconds, from its decay Q and its
 * frequency in Hz (build-summary-cards: Computed Figures). The amplitude falls as
 * exp(-t / tau) with tau = Q / (pi f), and 20 dB is a factor of 10.
 */
export const ringTimeMs = (q: number, frequency: number): number =>
  (1000 * q * Math.LN10) / (Math.PI * frequency);

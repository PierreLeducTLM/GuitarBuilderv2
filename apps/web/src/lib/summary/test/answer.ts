/** An answer that follows every rule, for the build of ./source. */
export const goodAnswer = () => ({
  cover: { title: "An OM, as measured", text: "What the wood told me while I built it." },
  cards: [
    {
      id: "topThickness",
      title: "Why this thin?",
      text: "I went to {topMade}.",
      box: "Calculated {topCalculated}, made {topMade}.",
    },
    {
      id: "topResonance",
      title: "Where the top lives",
      text: "The top settled at {topFrequency}.",
      box: "",
    },
    {
      id: "topAndBack",
      title: "Two neighbours",
      text: "The back sits {backGap} above.",
      box: "{gapTop} and {gapBack}.",
    },
  ],
  closing: { title: "Ready to play", text: "Now it needs a player." },
  post: "My new guitar.\n\nThe top rings at {topFrequency}.",
});

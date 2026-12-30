/** Recipe cards the answers point to. They belong to a made-up family cookbook. */
export const cards = {
  adobo: ["Lola Ising’s adobo", "Card 12. Don’t stir after the vinegar goes in until it has boiled, or it tastes raw."],
  rice: ["Everyday rice", "Card 3. Water up to the first line of your finger. Rest ten minutes with the lid on."],
  sinigang: ["Sinigang with guava", "Card 27. Souring comes last. Taste, wait two minutes, then taste again."],
  notes: ["Notes at the back", "Loose page. Things that went wrong, and what fixed them."],
};

/** [1:adobo] in the text becomes a numbered button that opens that card. */
export const answers = [
  {
    ask: "Why does my adobo taste sharp?",
    blocks: [
      ["p", "Most likely the vinegar didn’t get to boil on its own. Stirring early traps the raw taste in the sauce. [1:adobo]"],
      ["h2", "To fix this pot"],
      ["ol", "Bring it back to a full boil with the lid off.", "Leave it alone for five minutes. Don’t stir.", "Taste it. If it is still sharp, add a spoon of brown sugar. [2:notes]"],
      ["h2", "For next time"],
      ["p", "Pour the vinegar in last, wait for big bubbles, and only then stir. A splash of the water you soaked the garlic in also softens it. [2:notes]"],
      ["table", ["For 1 kg of chicken", "Amount"], ["Cane vinegar", "120 ml"], ["Soy sauce", "80 ml"], ["Garlic", "8 cloves"], ["Bay leaves", "3"]],
      ["p", "It tastes rounder the next day, so it is worth making early. [1:adobo]"],
    ],
  },
  {
    ask: "How much water for rice?",
    blocks: [
      ["p", "Level the washed rice, touch it with a fingertip, and add water up to the first line of your finger. It works for any pot because the depth stays the same. [1:rice]"],
      ["table", ["Rice, uncooked", "Water"], ["1 cup", "1 1/4 cups"], ["2 cups", "2 1/4 cups"], ["4 cups", "4 1/4 cups"]],
      ["h2", "Then"],
      ["ol", "Boil with the lid on.", "Turn the heat to its lowest once it bubbles.", "After twelve minutes switch it off and don’t open it.", "Rest for ten minutes, then fluff. [1:rice]"],
      ["p", "New harvest rice needs a little less water. Start with two spoons less for each cup. [2:notes]"],
    ],
  },
  {
    ask: "My sinigang isn’t sour enough",
    blocks: [
      ["p", "Sourness fades while the soup cooks, so add the souring at the end. [1:sinigang]"],
      ["ol", "Mash cooked tamarind or ripe guava with a little hot broth.", "Strain it back into the pot.", "Wait two minutes, then taste. [1:sinigang]", "Add more a spoon at a time."],
      ["p", "If you have neither, use calamansi, and add it with the heat off. Boiled calamansi turns bitter. [2:notes]"],
    ],
  },
];

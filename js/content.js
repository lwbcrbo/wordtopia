// Wordtopia – inhoud voor wereld 1: Pixel Village
// pic: {e: emoji} | {color: hex} | {digit: "3"}
// Voorbeeldzinnen: correct Brits Engels, kort, nooit uitgelegd.

export const WORLD = {
  id: "village",
  name: "Pixel Village",
  chapters: [
    { id: "colours", name: "Colours", nl: "Kleuren", icon: { color: "#e83b3b" } },
    { id: "animals", name: "Animals", nl: "Dieren", icon: { e: "🐶" } },
    { id: "numbers", name: "Numbers", nl: "Cijfers", icon: { digit: "3" } },
    { id: "family", name: "Family", nl: "Familie", icon: { e: "👩" } },
    { id: "body", name: "My body", nl: "Mijn lichaam", icon: { e: "✋" } },
    { id: "home", name: "Around me", nl: "Rondom mij", icon: { e: "🏠" } },
  ],
};

const W = (id, en, nl, pic, sentence, chapter) => ({ id, en, nl, pic, sentence, chapter });

export const WORDS = [
  // Colours
  W("red", "red", "rood", { color: "#e83b3b" }, "The apple is red.", "colours"),
  W("blue", "blue", "blauw", { color: "#3b6fe8" }, "The sky is blue.", "colours"),
  W("green", "green", "groen", { color: "#3cb54a" }, "The tree is green.", "colours"),
  W("yellow", "yellow", "geel", { color: "#f7d51d" }, "The sun is yellow.", "colours"),
  W("pink", "pink", "roze", { color: "#ff8fc8" }, "The pig is pink.", "colours"),
  W("purple", "purple", "paars", { color: "#9b4fd6" }, "I like purple.", "colours"),
  W("orange", "orange", "oranje", { color: "#ff8a1f" }, "The fish is orange.", "colours"),
  W("black", "black", "zwart", { color: "#1c1c24" }, "The cat is black.", "colours"),
  W("white", "white", "wit", { color: "#f4f4f4" }, "The sheep is white.", "colours"),
  W("brown", "brown", "bruin", { color: "#8a5a2b" }, "The horse is brown.", "colours"),
  // Animals
  W("cat", "cat", "kat", { e: "🐱" }, "The cat is sleeping.", "animals"),
  W("dog", "dog", "hond", { e: "🐶" }, "The dog can run.", "animals"),
  W("bird", "bird", "vogel", { e: "🐦" }, "The bird can fly.", "animals"),
  W("fish", "fish", "vis", { e: "🐟" }, "The fish can swim.", "animals"),
  W("cow", "cow", "koe", { e: "🐮" }, "The cow says moo.", "animals"),
  W("horse", "horse", "paard", { e: "🐴" }, "The horse is big.", "animals"),
  W("duck", "duck", "eend", { e: "🦆" }, "The duck is in the water.", "animals"),
  W("rabbit", "rabbit", "konijn", { e: "🐰" }, "The rabbit can jump.", "animals"),
  W("pig", "pig", "varken", { e: "🐷" }, "The pig is happy.", "animals"),
  W("sheep", "sheep", "schaap", { e: "🐑" }, "The sheep says baa.", "animals"),
  // Numbers
  W("one", "one", "een", { digit: "1" }, "I have one ball.", "numbers"),
  W("two", "two", "twee", { digit: "2" }, "I can see two birds.", "numbers"),
  W("three", "three", "drie", { digit: "3" }, "There are three ducks.", "numbers"),
  W("four", "four", "vier", { digit: "4" }, "I have four apples.", "numbers"),
  W("five", "five", "vijf", { digit: "5" }, "I can see five fish.", "numbers"),
  W("six", "six", "zes", { digit: "6" }, "Six birds can fly.", "numbers"),
  W("seven", "seven", "zeven", { digit: "7" }, "There are seven stars.", "numbers"),
  W("eight", "eight", "acht", { digit: "8" }, "Eight dogs can run.", "numbers"),
  W("nine", "nine", "negen", { digit: "9" }, "Nine ducks are in the water.", "numbers"),
  W("ten", "ten", "tien", { digit: "10" }, "I have ten fingers.", "numbers"),
  // Family
  W("mum", "mum", "mama", { e: "👩" }, "I love my mum.", "family"),
  W("dad", "dad", "papa", { e: "👨" }, "My dad can sing.", "family"),
  W("sister", "sister", "zus", { e: "👧" }, "My sister is happy.", "family"),
  W("brother", "brother", "broer", { e: "👦" }, "My brother can dance.", "family"),
  W("baby", "baby", "baby", { e: "👶" }, "The baby is sleeping.", "family"),
  W("grandma", "grandma", "oma", { e: "👵" }, "Grandma makes a cake.", "family"),
  W("grandpa", "grandpa", "opa", { e: "👴" }, "Grandpa reads a book.", "family"),
  // Body
  W("head", "head", "hoofd", { e: "🧑" }, "This is my head.", "body"),
  W("hand", "hand", "hand", { e: "✋" }, "Wave your hand!", "body"),
  W("foot", "foot", "voet", { e: "🦶" }, "I hop on one foot.", "body"),
  W("eye", "eye", "oog", { e: "👁️" }, "I have two eyes.", "body"),
  W("nose", "nose", "neus", { e: "👃" }, "The dog has a black nose.", "body"),
  W("mouth", "mouth", "mond", { e: "👄" }, "Open your mouth.", "body"),
  W("ear", "ear", "oor", { e: "👂" }, "The rabbit has long ears.", "body"),
  // Around me
  W("house", "house", "huis", { e: "🏠" }, "This is my house.", "home"),
  W("sun", "sun", "zon", { e: "☀️" }, "The sun is hot.", "home"),
  W("tree", "tree", "boom", { e: "🌳" }, "The bird is in the tree.", "home"),
  W("car", "car", "auto", { e: "🚗" }, "Dad has a red car.", "home"),
  W("ball", "ball", "bal", { e: "⚽" }, "I kick the ball.", "home"),
  W("apple", "apple", "appel", { e: "🍎" }, "I eat an apple.", "home"),
];

export const WORD_BY_ID = Object.fromEntries(WORDS.map((w) => [w.id, w]));

// Wat Lumo zegt (Vlaams, stem Nathalie). id = bestandsnaam van de audio.
export const LUMO = {
  welcome: "Hallo! Ik ben Lumo. Zullen we samen Engels leren?",
  avatar: "Maak eerst je eigen figuurtje. Kies wat je mooi vindt!",
  start: "Daar gaan we!",
  newWords: "Nieuwe woorden! Kijk en luister goed.",
  listen: "Luister goed. Welke prent hoort erbij?",
  read: "Lees het woord. Welke prent past erbij?",
  picword: "Welk woord hoort bij deze prent?",
  memory: "Zoek de paren: een woord en zijn prent.",
  correct1: "Goed zo!",
  correct2: "Super!",
  correct3: "Knap gedaan!",
  correct4: "Helemaal juist!",
  wrong1: "Bijna! Dit is het juiste antwoord.",
  wrong2: "Geen probleem. Kijk, dit was het.",
  roundDone: "Ronde klaar! Kijk eens hoeveel sterren.",
  levelUp: "Joepie! Je bent een niveau hoger!",
  dayDone: "Je hebt vandaag heel goed geoefend. Tot de volgende keer!",
  dictionary: "Dit is jouw woordenboek. Tik op een woord om het te horen.",
  chapter: "Kies wat je wil doen: oefenen, of meteen de eindronde proberen.",
  chapterDone: "Dit thema heb je afgewerkt! Je mag het altijd opnieuw oefenen.",
  finalIntro: "Dit is de eindronde. Elk woord komt één keer. Je kan het!",
  finalPassed: "Hoera! Je hebt dit thema afgewerkt!",
  finalFailed: "Goed geprobeerd! Oefen nog even, en probeer dan opnieuw.",
};

export const LEVELS = [
  { level: 1, min: 0, title: "Word Seedling" },
  { level: 2, min: 25, title: "Word Explorer" },
  { level: 3, min: 60, title: "Word Scout" },
  { level: 4, min: 100, title: "Word Knight" },
  { level: 5, min: 150, title: "Star Reader" },
  { level: 6, min: 220, title: "Sound Hero" },
  { level: 7, min: 300, title: "Word Wizard" },
];

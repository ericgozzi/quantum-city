// A lightweight JavaScript translation of the provided Python `Book`, `Quote` and `Quotebook` classes.
// This version uses only native browser / JS APIs (no Node fs, no external NLP libraries).
// It focuses on the same public surface: reading content (from string or URL), basic tokenization,
// stopword filtering, simple "lemmatization" (noop), word counts, sentence splitting and a
// simple eigenvector centrality computed by power iteration on the co-occurrence graph.

// NOTE: File I/O (writing JSON) is not available from the browser. Methods that in Python wrote
// files will here return the object that would be written; callers can fetch/post/download it.

const DEFAULT_STOPWORDS = new Set([
  "a",
  "about",
  "above",
  "after",
  "again",
  "against",
  "all",
  "am",
  "an",
  "and",
  "any",
  "are",
  "as",
  "at",
  "be",
  "because",
  "been",
  "before",
  "being",
  "below",
  "between",
  "both",
  "but",
  "by",
  "could",
  "did",
  "do",
  "does",
  "doing",
  "down",
  "during",
  "each",
  "few",
  "for",
  "from",
  "further",
  "had",
  "has",
  "have",
  "having",
  "he",
  "her",
  "here",
  "hers",
  "herself",
  "him",
  "himself",
  "his",
  "how",
  "i",
  "if",
  "in",
  "into",
  "is",
  "it",
  "its",
  "itself",
  "just",
  "me",
  "more",
  "most",
  "my",
  "myself",
  "no",
  "nor",
  "not",
  "of",
  "off",
  "on",
  "once",
  "only",
  "or",
  "other",
  "our",
  "ours",
  "ourselves",
  "out",
  "over",
  "own",
  "same",
  "she",
  "should",
  "so",
  "some",
  "such",
  "than",
  "that",
  "the",
  "their",
  "theirs",
  "them",
  "themselves",
  "then",
  "there",
  "these",
  "they",
  "this",
  "those",
  "through",
  "to",
  "too",
  "under",
  "until",
  "up",
  "very",
  "was",
  "we",
  "were",
  "what",
  "when",
  "where",
  "which",
  "while",
  "who",
  "whom",
  "why",
  "with",
  "would",
  "you",
  "your",
  "yours",
  "yourself",
  "yourselves",
]);

function tokenizeWords(text) {
  // Simple word tokenizer: keep sequences of letters/numbers and apostrophes
  // Convert to lowercase
  return (text || "").toLowerCase().match(/\b[\w']+\b/g) || [];
}

function simpleLemmatize(word) {
  // Placeholder lemmatizer: returns word unchanged. Can be replaced with a real stemmer/lemmatizer.
  return word;
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok)
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok)
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  return res.text();
}

// Compute eigenvector centrality for an undirected graph represented
// as adjacency map: Map<node, Map<neighbor, weight>> or plain object.
// We'll perform power iteration for `maxIter` iterations or until converged.
function eigenvectorCentrality(adjMap, { maxIter = 100, tol = 1e-6 } = {}) {
  const nodes = Array.from(adjMap.keys());
  const n = nodes.length;
  if (n === 0) return {};

  // Map node -> index
  const idx = new Map(nodes.map((k, i) => [k, i]));
  // adjacency list as arrays
  const neighbors = nodes.map((node) => Array.from(adjMap.get(node).keys()));

  // initialize vector
  let x = new Array(n).fill(1 / Math.sqrt(n));
  let xNew = new Array(n).fill(0);

  for (let iter = 0; iter < maxIter; iter++) {
    xNew.fill(0);
    // multiply A * x
    for (let i = 0; i < n; i++) {
      const node = nodes[i];
      const nb = adjMap.get(node);
      for (const [neighbor, w] of nb.entries()) {
        const j = idx.get(neighbor);
        if (j !== undefined) xNew[j] += (w || 1) * x[i];
      }
    }
    // normalize
    const norm = Math.sqrt(xNew.reduce((s, v) => s + v * v, 0)) || 1;
    for (let i = 0; i < n; i++) xNew[i] = xNew[i] / norm;

    // check convergence
    let diff = 0;
    for (let i = 0; i < n; i++) diff += Math.abs(xNew[i] - x[i]);
    if (diff < tol) break;

    // swap
    [x, xNew] = [xNew, x];
  }

  const result = {};
  for (let i = 0; i < n; i++) result[nodes[i]] = x[i];
  return result;
}

export class Book {
  constructor(author, title) {
    this.author = (author || "").toLowerCase();
    this.title = (title || "").toLowerCase();

    this.content = "";
    this.hasJson = false; // mimics the Python behaviour
    this.jsonPath = null;

    // computed caches
    this._words = null; // array
    this._sentences = null;
    this._wordCount = null; // Map or object
    this.eigenvector = null; // object
    this.wordConnections = null; // array of pairs
  }

  toString() {
    return `Book: author: ${this.author.toUpperCase()}, title: ${this.title}`;
  }

  // Async factory: create from author, title and either raw content or a URL to a .txt file
  static async fromAuthorTitleAndContent(author, title, fileContentOrUrl) {
    const book = new Book(author, title);
    await book.setContent(fileContentOrUrl);
    return book;
  }

  // Async factory: create from a JSON file URL/path
  static async fromJsonFile(filePath) {
    const data = await fetchJson(filePath);
    const book = new Book(data.author, data.title);
    book.content = data.content || "";
    book.hasJson = true;
    book.jsonPath = filePath;
    // populate caches if present
    if (Array.isArray(data.words)) book._words = data.words;
    if (Array.isArray(data.sentences)) book._sentences = data.sentences;
    if (data["words count"]) book._wordCount = data["words count"];
    if (data.eigenvector) book.eigenvector = data.eigenvector;
    return book;
  }

  // Accepts either raw text content or a URL/relative path to fetch
  async setContent(filePathOrContent) {
    if (!filePathOrContent) {
      this.content = "";
      return;
    }
    const maybeUrl = String(filePathOrContent);
    // Heuristic: treat as URL if it contains '/' or starts with '.' or 'http'
    if (/^https?:\/\//.test(maybeUrl) || /^\.|\//.test(maybeUrl)) {
      this.content = await fetchText(maybeUrl);
    } else {
      // treat as raw content
      this.content = maybeUrl;
    }
    // reset caches
    this._words = null;
    this._sentences = null;
    this._wordCount = null;
    this.eigenvector = null;
    this.wordConnections = null;
  }

  // In Python the method wrote files. Here return the data object.
  async generateBookDataForLibrary() {
    // Ensure content is processed
    this.curateBook();
    const concatenationOfWords = this.getConcatenationOfWords();

    // Build adjacency map from word pairs
    const adj = new Map();
    for (const [w1, w2] of concatenationOfWords) {
      if (!adj.has(w1)) adj.set(w1, new Map());
      if (!adj.has(w2)) adj.set(w2, new Map());
      const a = adj.get(w1);
      a.set(w2, (a.get(w2) || 0) + 1);
      const b = adj.get(w2);
      b.set(w1, (b.get(w1) || 0) + 1);
    }

    const eig = eigenvectorCentrality(adj);

    const data = {
      author: this.author,
      title: this.title,
      content: this.content,
      words: this.getWords(),
      sentences: this.getSentences(),
      "words count": this.getWordsCount(),
      eigenvector: eig,
    };

    // In the original Python code this was written to a file. Here we return it.
    return data;
  }

  // Read content from associated jsonPath if available
  async readContent() {
    if (this.hasJson && this.jsonPath) {
      const data = await fetchJson(this.jsonPath);
      return data.content || "";
    }
    throw new Error(
      "The json file associated with this book does not exist yet.",
    );
  }

  async readWords() {
    if (this.hasJson && this.jsonPath) {
      const data = await fetchJson(this.jsonPath);
      return data.words || [];
    }
    throw new Error(
      "The json file associated with this book does not exist yet.",
    );
  }

  async readSentences() {
    if (this.hasJson && this.jsonPath) {
      const data = await fetchJson(this.jsonPath);
      return data.sentences || [];
    }
    throw new Error(
      "The json file associated with this book does not exist yet.",
    );
  }

  async readWordCount() {
    if (this.hasJson && this.jsonPath) {
      const data = await fetchJson(this.jsonPath);
      return data["words count"] || {};
    }
    throw new Error(
      "The json file associated with this book does not exist yet.",
    );
  }

  async readEigenvector() {
    if (this.hasJson && this.jsonPath) {
      const data = await fetchJson(this.jsonPath);
      return data.eigenvector || {};
    }
    throw new Error(
      "The json file associated with this book does not exist yet.",
    );
  }

  curateBook() {
    if (!this.content) return;
    let text = this.content;
    text = text.replace(/}/g, " ");
    text = text.replace(/{/g, " ");
    text = text.replace(/-/g, " ");
    text = text.replace(/\r?\n/g, " ");
    text = text.replace(/ \.\b/g, "."); // attempt to replace " ." with "."
    text = text.replace(/ ,/g, ",");
    text = text.replace(/\s+/g, " ");
    this.content = text.trim();
  }

  getWords(storeAsVariable = false) {
    if (this._words && !storeAsVariable) return this._words;
    const allWords = tokenizeWords(this.content);
    const words = [];
    for (const w of allWords) {
      const base = simpleLemmatize(w);
      if (!DEFAULT_STOPWORDS.has(base) && base.length > 2) words.push(base);
    }
    if (storeAsVariable) this._words = words;
    return words;
  }

  static getTop10Words(wordList) {
    return Book.getTopNWords(wordList, 10);
  }

  static getTop100Words(wordList) {
    return Book.getTopNWords(wordList, 100);
  }

  static getTopNWords(wordList, n) {
    const map = new Map();
    for (const w of wordList) map.set(w, (map.get(w) || 0) + 1);
    const arr = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    return arr.slice(0, n);
  }

  getSentences() {
    if (this._sentences) return this._sentences;
    // split on period followed by space or end-of-text
    const raw = this.content.split(/\.\s+/);
    const sentences = [];
    for (let s of raw) {
      s = s.trim();
      if (s.length > 3) {
        if (!s.endsWith(".")) s = s + ".";
        sentences.push(s);
      }
    }
    this._sentences = sentences;
    return sentences;
  }

  getConcatenationOfWords() {
    if (this.wordConnections) return this.wordConnections;
    const words = this.getWords();
    const pairs = [];
    for (let i = 0; i < words.length - 1; i++)
      pairs.push([words[i], words[i + 1]]);
    this.wordConnections = pairs;
    return pairs;
  }

  getWordsCount() {
    if (this._wordCount) return this._wordCount;
    const words = this.getWords();
    const map = {};
    for (const w of words) map[w] = (map[w] || 0) + 1;
    this._wordCount = map;
    return map;
  }

  // Build a graph and compute eigenvector centrality and store it
  computeWordsGraphCentrality() {
    const pairs = this.getConcatenationOfWords();
    const adj = new Map();
    for (const [w1, w2] of pairs) {
      if (!adj.has(w1)) adj.set(w1, new Map());
      if (!adj.has(w2)) adj.set(w2, new Map());
      const a = adj.get(w1);
      a.set(w2, (a.get(w2) || 0) + 1);
      const b = adj.get(w2);
      b.set(w1, (b.get(w1) || 0) + 1);
    }
    this.eigenvector = eigenvectorCentrality(adj);
    return this.eigenvector;
  }
}

export class Quote {
  constructor(quote, book) {
    this.quote = quote;
    this.book = book; // Book instance
  }

  toString() {
    return `${this.author.toUpperCase()}, ${this.bookTitle}:\n\t\t${this.quote}\n---`;
  }

  get bookTitle() {
    return this.book.title
      ? this.book.title.replace(/\b([a-z])/g, (m) => m.toUpperCase())
      : "";
  }

  get author() {
    return (this.book.author || "").toUpperCase();
  }

  static fromQuoteAndBook(quote, book) {
    return new Quote(quote, book);
  }

  static fromAskLibraryOutput(raw) {
    // original format in python: "AUTHOR, Title:\n\t\tquote\n---"
    const parts = raw.split("\n\t\t");
    if (parts.length < 2) throw new Error("Invalid input");
    let [bookLine, quote] = parts;
    quote = quote.replace("\n---", "").trim();
    const [author, ...titleParts] = bookLine.split(", ");
    let title = titleParts.join(", ").replace(":", "").trim();
    const b = new Book(author, title);
    return new Quote(quote, b);
  }
}

export class Quotebook {
  constructor(quotes) {
    this.quotes = quotes || [];
  }

  get number() {
    return this.quotes.length;
  }

  static fromCollectionOfQuotes(text) {
    // text is the content of a file containing many quotes separated by '---'
    const rawQuotes = String(text).split("---");
    const quotes = [];
    for (const rq of rawQuotes) {
      try {
        const q = Quote.fromAskLibraryOutput(rq);
        quotes.push(q);
      } catch (e) {
        // ignore parse errors
        continue;
      }
    }
    return new Quotebook(quotes);
  }

  buildText(createTitle = false, n = 10) {
    const quotes = this.quotes.slice();
    let text = "";
    let footnotes = "";
    for (let i = 0; i < Math.min(quotes.length, n); i++) {
      let textSnippet = quotes[i].quote.replace(/\n/g, " ");
      let author = quotes[i].author
        .replace(/\n/g, "")
        .replace(/\t/g, "")
        .replace(/  +/g, " ");
      let title = quotes[i].bookTitle.replace(/\n/g, " ");
      text += `${textSnippet}[${i}] `;
      footnotes += `[${i}]: ${author}, ${title}\t`;
    }

    let title = null;
    if (createTitle && text.length > 0) {
      const words = tokenizeWords(text).filter(
        (w) => !DEFAULT_STOPWORDS.has(w) && w.length > 2,
      );
      const counts = {};
      for (const w of words) counts[w] = (counts[w] || 0) + 1;
      const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      if (entries.length) title = entries[0][0];
    }

    return { text, footnotes, title };
  }
}

// utility exported for convenience
export const utils = {
  tokenizeWords,
  simpleLemmatize,
  DEFAULT_STOPWORDS,
  fetchJson,
  fetchText,
  eigenvectorCentrality,
};

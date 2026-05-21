import { Book, Quote } from "./book.js";

// Library: browser-friendly translation of the Python Library class.
// Expects book JSON files under `src/assets/theke/<libraryFolder>/` and an index.json listing filenames.

export class Library {
  constructor(books = [], libraryFolder = null) {
    this.books = books; // array of Book instances
    this.libraryFolder = libraryFolder;
    this.booksDictionary = null; // Map<Book, number> after sort
    this.generatedData = new Map(); // used if created from raw Book instances
  }

  toString() {
    return `LIBRARY; ${this.books.length} books`;
  }

  // Create library from in-memory Book instances. In browser we cannot write files,
  // so we call generateBookDataForLibrary() on each Book and keep the returned data in memory.
  static async fromListOfBooks(books, libraryName) {
    const generated = new Map();
    for (const book of books) {
      try {
        const data = await book.generateBookDataForLibrary();
        const filename = `${book.author.toUpperCase()}_${book.title}.json`;
        generated.set(filename, data);
      } catch (e) {
        console.warn("Failed to generate data for book", book, e);
      }
    }
    const lib = new Library(books, libraryName);
    lib.generatedData = generated;
    return lib;
  }

  // Load library from a folder under src/assets/theke/<libraryFolder>/ using the index.json we created
  static async fromLibraryFolder(libraryFolder) {
    const indexUrl = new URL(
      `../assets/theke/${libraryFolder}/index.json`,
      import.meta.url,
    ).href;
    const res = await fetch(indexUrl);
    if (!res.ok)
      throw new Error(
        `Failed to fetch index for ${libraryFolder}: ${res.status}`,
      );
    const jsonBooks = await res.json();

    const books = [];
    for (const jsonBook of jsonBooks) {
      const fileUrl = new URL(
        `../assets/theke/${libraryFolder}/${jsonBook}`,
        import.meta.url,
      ).href;
      try {
        const book = await Book.fromJsonFile(fileUrl);
        books.push(book);
      } catch (e) {
        console.warn("Failed to load book", fileUrl, e);
      }
    }
    return new Library(books, libraryFolder);
  }

  // Sort books by eigenvector centrality value for `topic`.
  async sortBooksByTopic(topic) {
    topic = (topic || "").toLowerCase();
    const pairs = [];
    for (const book of this.books) {
      let vector = 0;
      try {
        const ev = await book.readEigenvector();
        vector = ev && ev[topic] ? ev[topic] : 0;
      } catch (e) {
        vector = 0;
      }
      pairs.push([book, vector]);
    }

    pairs.sort((a, b) => b[1] - a[1]);
    this.booksDictionary = new Map(pairs);
    // reorder this.books to match sorted order
    this.books = pairs.map(([book]) => book);
  }

  // Return array of answer strings matching question words
  getAnswersToQuestion(question) {
    const qWords = Array.isArray(question)
      ? question
      : String(question).split(/\s+/);
    const answers = [];
    const iterator = this.booksDictionary
      ? this.booksDictionary.keys()
      : this.books;

    for (const book of iterator) {
      const sentencesList = book.getSentences();
      const results = [];
      for (const sentence of sentencesList) {
        const tokens = sentence.split(/\s+/);
        if (qWords.every((w) => tokens.includes(w))) results.push(sentence);
      }
      if (results.length) {
        answers.push(`${book.author.toUpperCase()}, ${book.title} \n \n`);
        for (const result of results) answers.push(`\t${result}\n\n `);
        answers.push("\n\n\n\nß");
      }
    }
    return answers;
  }

  // Return array of Quote objects matching question words
  getQuotesToQuestion(question) {
    const qWords = Array.isArray(question)
      ? question
      : String(question).split(/\s+/);
    const quotes = [];
    const iterator = this.booksDictionary
      ? this.booksDictionary.keys()
      : this.books;

    for (const book of iterator) {
      const sentencesList = book.getSentences();
      for (const sentence of sentencesList) {
        const tokens = sentence.split(/\s+/);
        if (qWords.every((w) => tokens.includes(w))) {
          quotes.push(new Quote(sentence, book));
        }
      }
    }
    return quotes;
  }

  // Ask the library: sort by topic then return matching quotes
  async ask(topic, question, { printAnswers = true } = {}) {
    topic = (topic || "").toLowerCase();
    question = String(question || "").toLowerCase();
    const qWords = question.split(/\s+/).filter(Boolean);

    await this.sortBooksByTopic(topic);
    const answers = this.getQuotesToQuestion(qWords);

    if (printAnswers) {
      console.log(`Number of answers: ${answers.length} \n-------------\n\n`);
      for (const answer of answers) console.log(answer, "\n\n");
    }

    return answers;
  }

  // Return a Set of topics (words) present in library (reads each book.words)
  async getTopics() {
    const topics = new Set();
    for (const book of this.books) {
      try {
        const words = await book.readWords();
        for (const w of words) topics.add(w);
      } catch (e) {
        // ignore
      }
    }
    return topics;
  }

  // Returns { word: [counts per book] }
  async getWordsCountDictionary() {
    const wordsDictionary = new Map();
    for (const book of this.books) {
      let wordCounts = {};
      try {
        wordCounts = await book.readWordCount();
      } catch (e) {
        wordCounts = {};
      }
      for (const [word, count] of Object.entries(wordCounts)) {
        if (!wordsDictionary.has(word)) wordsDictionary.set(word, []);
        wordsDictionary.get(word).push(count);
      }
    }

    for (const [word, arr] of wordsDictionary.entries()) {
      while (arr.length < this.books.length) arr.push(0);
    }

    const obj = {};
    for (const [k, v] of wordsDictionary.entries()) obj[k] = v;
    return obj;
  }

  async getMostPopularWords(n) {
    const wordsDictionary = await this.getWordsCountDictionary();
    const totalCounts = Object.fromEntries(
      Object.entries(wordsDictionary).map(([w, counts]) => [
        w,
        counts.reduce((s, x) => s + x, 0),
      ]),
    );
    const sorted = Object.entries(totalCounts).sort((a, b) => b[1] - a[1]);
    return sorted.slice(0, n).map(([w]) => w);
  }

  // Returns { word: [eigen values per book] }
  async getEigenvectorDictionary() {
    const eigenDictionary = new Map();
    for (const book of this.books) {
      let eigenValues = {};
      try {
        eigenValues = await book.readEigenvector();
      } catch (e) {
        eigenValues = {};
      }
      for (const [word, val] of Object.entries(eigenValues || {})) {
        if (!eigenDictionary.has(word)) eigenDictionary.set(word, []);
        eigenDictionary.get(word).push(val);
      }
    }

    for (const [word, arr] of eigenDictionary.entries()) {
      while (arr.length < this.books.length) arr.push(0);
    }

    const obj = {};
    for (const [k, v] of eigenDictionary.entries()) obj[k] = v;
    return obj;
  }

  async getEigenvectorDictionaryOfNMostPopularWords(n) {
    const eigen = await this.getEigenvectorDictionary();
    const words = await this.getMostPopularWords(n);
    const limited = {};
    for (const w of words) limited[w] = eigen[w] || [];
    return limited;
  }

  async getWordsDictionaryOfNPopularWords(n) {
    const dict = await this.getEigenvectorDictionary();
    const words = await this.getMostPopularWords(n);
    const limited = {};
    for (const w of words) limited[w] = dict[w] || [];
    return limited;
  }
}

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const Book = require('../models/Book');
const { uploadFile, deleteFile } = require('../utils/gridfs');

const F = (format, availableCopies) => ({ format, availableCopies });

const books = [
  { title: 'Nineteen Eighty-Four', author: 'George Orwell', category: 'Fiction',
    description: 'A dystopian novel about surveillance, propaganda and the loss of individual freedom.',
    formats: [F('Hardcover', 3), F('Paperback', 5), F('E-Book', 10)] },
  { title: 'To Kill a Mockingbird', author: 'Harper Lee', category: 'Fiction',
    description: 'A young girl in the American South watches her father defend a wrongly accused man.',
    formats: [F('Hardcover', 2), F('Paperback', 4)] },
  { title: 'The Alchemist', author: 'Paulo Coelho', category: 'Fiction',
    description: 'A shepherd boy travels in search of treasure and learns to follow his dreams.',
    formats: [F('Paperback', 6), F('E-Book', 8)] },
  { title: 'Pride and Prejudice', author: 'Jane Austen', category: 'Fiction',
    description: 'A witty story of manners, marriage and misjudgment in Georgian England.',
    formats: [F('Paperback', 3), F('E-Book', 5)] },
  { title: 'The Great Gatsby', author: 'F. Scott Fitzgerald', category: 'Fiction',
    description: "A mysterious millionaire's pursuit of a lost love in 1920s New York.",
    formats: [F('Hardcover', 0), F('Paperback', 2)] },
  { title: 'The Hobbit', author: 'J.R.R. Tolkien', category: 'Fiction',
    description: 'Bilbo Baggins joins a company of dwarves on a quest to reclaim a stolen treasure.',
    formats: [F('Hardcover', 2), F('Paperback', 4), F('E-Book', 6)] },
  { title: 'Dune', author: 'Frank Herbert', category: 'Fiction',
    description: 'Politics, religion and ecology collide on the desert planet Arrakis.',
    formats: [F('Hardcover', 1), F('Paperback', 3)] },

  { title: 'Atomic Habits', author: 'James Clear', category: 'Non-Fiction',
    description: 'A practical system for building good habits and breaking bad ones through small changes.',
    formats: [F('Paperback', 5), F('E-Book', 12)] },
  { title: 'Sapiens', author: 'Yuval Noah Harari', category: 'Non-Fiction',
    description: 'A sweeping history of humankind from the Stone Age to the modern era.',
    formats: [F('Hardcover', 2), F('Paperback', 4)] },
  { title: 'Steve Jobs', author: 'Walter Isaacson', category: 'Non-Fiction',
    description: 'A biography of the Apple co-founder based on interviews with Jobs and those around him.',
    formats: [F('Hardcover', 2), F('E-Book', 5)] },
  { title: 'Educated', author: 'Tara Westover', category: 'Non-Fiction',
    description: 'A memoir of growing up in an isolated family and finding a way into education.',
    formats: [F('Paperback', 3), F('E-Book', 6)] },
  { title: 'Deep Work', author: 'Cal Newport', category: 'Non-Fiction',
    description: 'Why focused, distraction-free work is rare and valuable, and how to build the skill.',
    formats: [F('Paperback', 0), F('E-Book', 7)] },
  { title: "Man's Search for Meaning", author: 'Viktor E. Frankl', category: 'Non-Fiction',
    description: 'A psychiatrist reflects on surviving the Nazi camps and the human search for purpose.',
    formats: [F('Paperback', 4)] },

  { title: 'Introduction to Algorithms', author: 'Cormen, Leiserson, Rivest, Stein', category: 'Academic',
    description: 'A comprehensive textbook on the design and analysis of algorithms.',
    formats: [F('Hardcover', 3), F('E-Book', 5)] },
  { title: 'Clean Code', author: 'Robert C. Martin', category: 'Academic',
    description: 'A guide to writing readable, maintainable software.',
    formats: [F('Paperback', 4), F('E-Book', 8)] },
  { title: 'Database System Concepts', author: 'Silberschatz, Korth, Sudarshan', category: 'Academic',
    description: 'A standard textbook on relational databases, query processing and transactions.',
    formats: [F('Hardcover', 2), F('E-Book', 4)] },
  { title: 'Operating System Concepts', author: 'Silberschatz, Galvin, Gagne', category: 'Academic',
    description: 'Covers processes, memory, storage and security in modern operating systems.',
    formats: [F('Hardcover', 1), F('E-Book', 3)] },
  { title: 'Computer Networking: A Top-Down Approach', author: 'James Kurose, Keith Ross', category: 'Academic',
    description: 'Explains networking from the application layer down to the link layer.',
    formats: [F('Paperback', 3), F('E-Book', 5)] },

  { title: 'Watchmen', author: 'Alan Moore, Dave Gibbons', category: 'Comics',
    description: 'A deconstruction of the superhero genre set in an alternate Cold War America.',
    formats: [F('Paperback', 0)] },
  { title: 'Maus', author: 'Art Spiegelman', category: 'Comics',
    description: 'A graphic memoir of the Holocaust that portrays people as animals.',
    formats: [F('Hardcover', 1), F('Paperback', 2)] },
  { title: 'Persepolis', author: 'Marjane Satrapi', category: 'Comics',
    description: 'A graphic memoir of growing up during the Iranian Revolution.',
    formats: [F('Paperback', 3), F('E-Book', 4)] },
];

const escapeXml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const makeCover = (title, author, index) => {
  const hue = (index * 47) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 300 450">
<rect width="300" height="450" fill="hsl(${hue},45%,35%)"/>
<text x="150" y="210" fill="#ffffff" font-size="20" font-family="Arial" text-anchor="middle">${escapeXml(title.slice(0, 28))}</text>
<text x="150" y="245" fill="#dddddd" font-size="14" font-family="Arial" text-anchor="middle">${escapeXml(author.slice(0, 34))}</text>
</svg>`;
};

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);

  const existing = await Book.find({ coverImage: { $exists: true } }).select('coverImage');
  for (const book of existing) await deleteFile(book.coverImage);
  await Book.deleteMany({});

  for (let i = 0; i < books.length; i++) {
    const { title, author } = books[i];
    books[i].coverImage = await uploadFile({
      originalname: `cover-${i + 1}.svg`,
      mimetype: 'image/svg+xml',
      buffer: Buffer.from(makeCover(title, author, i)),
    });
  }

  await Book.insertMany(books);
  console.log(`Seeded ${books.length} books with covers stored in GridFS`);
  await mongoose.disconnect();
};

seed().catch(async (error) => {
  console.error('Seeding failed:', error);
  await mongoose.disconnect();
  process.exit(1);
});
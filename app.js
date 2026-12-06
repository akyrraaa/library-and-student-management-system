require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const Student = require('./models/Student');
const studentRoutes = require('./routes/studentRoutes');
const authMiddleware = require('./middleware/authMiddleware');
const authRoutes = require('./routes/authRoutes');

const app = express();

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

app.use(helmet());
app.use(compression());
const PORT = process.env.PORT || 3443;

app.set('view engine', 'ejs');

const logRequests = require('./middleware/logger');
const authenticateUser = require('./middleware/auth');
const checkRole = require('./middleware/role');
const errorHandler = require('./middleware/errorHandler');

app.use(express.json());
app.use(logRequests);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    message: 'Too many requests. Please try again later.'
  }
});

let books = [
  { id: 1, title: "The Great Gatsby", author: "F. Scott Fitzgerald", category: "Fiction", year: 1925, availability: true },
  { id: 2, title: "Clean Code", author: "Robert C. Martin", category: "Technology", year: 2008, availability: true },
  { id: 3, title: "Rizal: Without the Overcoat", author: "Ambeth Ocampo", category: "History", year: 1990, availability: false }
];

let authors = [
  { id: 1, name: "F. Scott Fitzgerald" },
  { id: 2, name: "Robert C. Martin" },
  { id: 3, name: "Ambeth Ocampo" }
];

app.get('/', (req, res) => {
  const students = [
    { name: 'Kreshille G. Tagum', course: 'BSIT', year: 4 },
    { name: 'Mailene D.G. Terrado', course: 'BSIT', year: 4 }
  ];
  res.render('index', { students });
});

app.get('/books/view', (req, res) => {
  res.render('books', { books });
});

app.get('/dashboard', (req, res) => {
  const students = [
    { name: 'Kreshille G. Tagum', course: 'BSIT', year: 4 },
    { name: 'Mailene D.G. Terrado', course: 'BSIT', year: 4 }
  ];
  res.render('dashboard', { students, totalBooks: books.length });
});

app.get('/authors', (req, res) => {
  res.json(authors);
});

app.get('/about', (req, res) => {
  res.send('This is a Library Management System built with Node.js and Express.js.');
});

app.get('/contact', (req, res) => {
  res.send('Contact us at: library@example.com | (075) 123-4567');
});

app.get('/books', authenticateUser, checkRole, (req, res) => {
  res.json(books);
});

app.get('/books/:id', (req, res) => {
  const book = books.find(b => b.id === parseInt(req.params.id));
  if (!book) return res.status(404).json({ message: 'Book not found' });
  res.json(book);
});

app.post('/books', (req, res) => {
  const { title, author, category, year, availability } = req.body;
  const newBook = {
    id: books.length > 0 ? books[books.length - 1].id + 1 : 1,
    title, author, category, year, availability
  };
  books.push(newBook);
  res.status(201).json(newBook);
});

app.put('/books/:id', (req, res) => {
  const book = books.find(b => b.id === parseInt(req.params.id));
  if (!book) return res.status(404).json({ message: 'Book not found' });

  const { title, author, category, year, availability } = req.body;
  if (title !== undefined) book.title = title;
  if (author !== undefined) book.author = author;
  if (category !== undefined) book.category = category;
  if (year !== undefined) book.year = year;
  if (availability !== undefined) book.availability = availability;

  res.json(book);
});

app.delete('/books/:id', (req, res) => {
  const index = books.findIndex(b => b.id === parseInt(req.params.id));
  if (index === -1) return res.status(404).json({ message: 'Book not found' });

  const deletedBook = books.splice(index, 1);
  res.json({ message: 'Book deleted', book: deletedBook[0] });
});

if (process.env.NODE_ENV !== 'production') {
  app.get('/test-error', (req, res, next) => {
    next(new Error('Test Error'));
  });

  app.get('/test-db', (req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({
      database: mongoose.connection.name || null, connected
    });
  });
}

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'Student Management API is running.'
  });
});

app.get('/students/view', async (req, res, next) => {
  try {
    const students = await Student.find().lean();
    res.render('student', { students });
  } catch (error) {
    next(error);
  }
});

if (process.env.ENABLE_DEMO_TOKEN === 'true') {
  app.use('/auth', authRoutes);
  console.warn('WARNING: /auth/demo-token is ENABLED (lab/testing only).');
}


app.use('/students', apiLimiter, authMiddleware, studentRoutes);

app.use(errorHandler);

const startServer = async () => {
  try {
    await connectDB();
    await Student.init(); 
    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Startup failed:', error.message);
    process.exit(1);
  }
};

startServer();
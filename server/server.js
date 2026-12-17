const express = require('express');
const connectDB = require('./config/db');
require('dotenv').config();

const app = express();
app.use(cors({ origin:process.env.CLIENT_URL}))
app.use(express.json());

// Connect to MongoDB
connectDB();

app.get('/', (req, res) => {
  res.send('Hello World!');
});
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
})
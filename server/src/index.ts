import express from 'express';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', app: 'GiG API' });
});

app.listen(PORT, () => {
  console.log(`🚀 GiG API server running on http://localhost:${PORT}`);
});
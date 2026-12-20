import 'dotenv/config';
import app from './app.js';

const PORT = Number(process.env.PORT) || 5173;

const server = app.listen(PORT, '127.0.0.1', () => {
  console.log(`Blue Jeans Baby store: http://127.0.0.1:${PORT}`);
  console.log(`Admin panel: http://127.0.0.1:${PORT}/admin`);
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Set PORT in .env to a free port.`);
  } else {
    console.error('Server error:', error);
  }
  process.exit(1);
});

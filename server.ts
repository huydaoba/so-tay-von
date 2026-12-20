import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PYTHON_SCRIPT_PATH = path.resolve(__dirname, 'dice_roller.py');
const PYTHON_BIN = process.env.PYTHON_BIN || 'python3';

function executePythonRoll(): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    execFile(
      PYTHON_BIN,
      [PYTHON_SCRIPT_PATH],
      { timeout: 5000, encoding: 'utf8', maxBuffer: 64 * 1024 },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr?.trim() || error.message));
          return;
        }
        try {
          const parsed = JSON.parse(stdout.trim());
          resolve(parsed);
        } catch {
          reject(new Error('Không thể đọc dữ liệu JSON từ Python.'));
        }
      }
    );
  });
}

function getPythonVersion(): Promise<string> {
  return new Promise((resolve) => {
    execFile(PYTHON_BIN, ['--version'], { timeout: 3000, encoding: 'utf8' }, (err, stdout, stderr) => {
      if (err) {
        resolve('python3');
        return;
      }
      resolve((stdout || stderr || 'python3').trim());
    });
  });
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/roll', async (_req, res) => {
    try {
      const result = await executePythonRoll();
      res.setHeader('Cache-Control', 'no-store');
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Lỗi không xác định khi chạy Python.';
      res.status(500).json({ error: `Không thể chạy mã Python gieo xúc xắc: ${message}` });
    }
  });

  app.get('/api/python-source', async (_req, res) => {
    try {
      const source = fs.readFileSync(PYTHON_SCRIPT_PATH, 'utf8');
      const pythonVersion = await getPythonVersion();
      res.json({
        filename: 'dice_roller.py',
        pythonVersion,
        source,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không đọc được tệp mã Python.';
      res.status(500).json({ error: message });
    }
  });

  const isProduction = process.env.NODE_ENV === 'production' || fs.existsSync(path.resolve(__dirname, 'dist', 'index.html'));

  if (process.env.NODE_ENV !== 'production' && !fs.existsSync(path.resolve(__dirname, '.production'))) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();

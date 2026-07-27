import { Router } from 'express';
import crypto from 'node:crypto';
import { env } from '../../config.js';

export const authRouter = Router();

function passwordsMatch(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

authRouter.post('/login', (req, res) => {
  const { password } = req.body ?? {};
  if (typeof password !== 'string' || !env.dashboardPassword || !passwordsMatch(password, env.dashboardPassword)) {
    return res.status(401).json({ error: 'Incorrect password' });
  }
  req.session.authenticated = true;
  res.json({ ok: true });
});

authRouter.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});

authRouter.get('/me', (req, res) => {
  if (req.session?.authenticated) {
    return res.json({ authenticated: true });
  }
  res.status(401).json({ authenticated: false });
});

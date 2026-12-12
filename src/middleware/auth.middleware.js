import { createHash, timingSafeEqual } from 'node:crypto';

function hashToken(token) {
  return createHash('sha256').update(token).digest();
}

export function createAuthMiddleware(apiToken) {
  const expectedHash = hashToken(apiToken);

  return function authenticate(req, res, next) {
    const authorization = req.get('authorization') ?? '';
    const match = authorization.match(/^Bearer ([a-f0-9]{64})$/i);

    if (!match) {
      res.set('WWW-Authenticate', 'Bearer');

      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Valid authentication token is required',
        },
      });
    }

    const receivedHash = hashToken(match[1]);
    const authenticated = timingSafeEqual(expectedHash, receivedHash);

    if (!authenticated) {
      res.set('WWW-Authenticate', 'Bearer');

      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid authentication token',
        },
      });
    }

    return next();
  };
}

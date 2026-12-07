import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler } from './middleware/error-handler.js';
import { globalLimiter } from './middleware/rate-limit.js';
import { notFound } from './middleware/not-found.js';
import { requestId } from './middleware/request-id.js';
import { authRouter } from './routes/auth.routes.js';
import { equipmentRouter } from './routes/equipment.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { locationsRouter } from './routes/locations.routes.js';
import { movementsRouter } from './routes/movements.routes.js';
import { usersRouter } from './routes/users.routes.js';

const publicDir = `${import.meta.dirname}/../public`;

export const app = express();

app.disable('x-powered-by');
app.use(requestId);
app.use(
  pinoHttp({
    logger,
    genReqId: (req) => req.id,
    autoLogging: {
      ignore: (req) => req.url === '/api/health',
    },
  }),
);
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN === '*' ? '*' : env.CORS_ORIGIN.split(',').map((item) => item.trim()),
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(globalLimiter);

app.use(express.static(publicDir));

app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/equipment', equipmentRouter);
app.use('/api/locations', locationsRouter);
app.use('/api/movements', movementsRouter);
app.use('/api/users', usersRouter);

app.use(notFound);
app.use(errorHandler);

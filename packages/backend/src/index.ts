import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';

import { authRouter } from './routes/auth.js';
import { onboardingRouter } from './routes/onboarding.js';
import { organizationRouter } from './routes/organization.js';
import { chargingRouter } from './routes/charging.js';
import { thgRouter } from './routes/thg.js';
import { smartChargingRouter } from './routes/smartCharging.js';
import { gamificationRouter } from './routes/gamification.js';
import { poolVehiclesRouter } from './routes/poolVehicles.js';
import { errorHandler } from './middleware/errorHandler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/onboarding', onboardingRouter);
app.use('/api/v1/organizations', organizationRouter);
app.use('/api/v1/charging', chargingRouter);
app.use('/api/v1/thg', thgRouter);
app.use('/api/v1/smart-charging', smartChargingRouter);
app.use('/api/v1/gamification', gamificationRouter);
app.use('/api/v1/pool-vehicles', poolVehiclesRouter);

// Error handler
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

export default app;

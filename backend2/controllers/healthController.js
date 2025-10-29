import * as healthService from '../services/healthService.js';

export function getHealthStatus(req, res) {
  const status = healthService.getHealthStatusService();
  res.status(200).json(status);
}

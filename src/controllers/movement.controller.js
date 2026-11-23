import * as movementService from '../services/movement.service.js';

export async function list(req, res) {
  const result = await movementService.listMovements(req.validated.query);
  res.status(200).json(result);
}

export async function getById(req, res) {
  const movement = await movementService.getMovement(req.validated.params.id);
  res.status(200).json({ data: movement });
}

export async function create(req, res) {
  const movement = await movementService.createMovement(req.validated.body, req.user.id);
  res.status(201).json({ data: movement });
}

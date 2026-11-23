import * as equipmentService from '../services/equipment.service.js';

export async function list(req, res) {
  const result = await equipmentService.listEquipment(req.validated.query);
  res.status(200).json(result);
}

export async function getById(req, res) {
  const equipment = await equipmentService.getEquipment(req.validated.params.id);
  res.status(200).json({ data: equipment });
}

export async function create(req, res) {
  const equipment = await equipmentService.createEquipment(req.validated.body);
  res.status(201).json({ data: equipment });
}

export async function update(req, res) {
  const equipment = await equipmentService.updateEquipment(
    req.validated.params.id,
    req.validated.body,
  );
  res.status(200).json({ data: equipment });
}

export async function remove(req, res) {
  const result = await equipmentService.deleteEquipment(req.validated.params.id);
  res.status(200).json({ data: result });
}

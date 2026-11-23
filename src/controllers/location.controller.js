import * as locationService from '../services/location.service.js';

export async function list(req, res) {
  const result = await locationService.listLocations(req.validated.query);
  res.status(200).json(result);
}

export async function getById(req, res) {
  const location = await locationService.getLocation(req.validated.params.id);
  res.status(200).json({ data: location });
}

export async function create(req, res) {
  const location = await locationService.createLocation(req.validated.body);
  res.status(201).json({ data: location });
}

export async function update(req, res) {
  const location = await locationService.updateLocation(
    req.validated.params.id,
    req.validated.body,
  );
  res.status(200).json({ data: location });
}

export async function remove(req, res) {
  const result = await locationService.deleteLocation(req.validated.params.id);
  res.status(200).json({ data: result });
}

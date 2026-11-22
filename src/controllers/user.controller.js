import * as userService from '../services/user.service.js';

export async function list(req, res) {
  const result = await userService.listUsers(req.validated.query);
  res.status(200).json(result);
}

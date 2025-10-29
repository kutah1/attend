import * as authService from '../services/authService.js';

export function registerUser(req, res) {
  const newUser = authService.registerUserService(req.body);
  res.send(newUser);
}
export function loginUser(req, res) {
  const user = authService.loginUserService(req.body);
  res.send(user);
}
export function logoutUser(req, res) {
  const result = authService.logoutUserService();
  res.send(result);
}

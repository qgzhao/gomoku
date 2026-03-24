import { http } from './http'

export const authApi = {
  register: (data: { phone: string; nickname: string; password: string }) => http.post('/auth/register', data),
  login:    (data: { phone: string; password: string })                   => http.post('/auth/login', data),
}

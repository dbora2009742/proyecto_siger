import axios from 'axios'

const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/api\/?$/, '') + '/api'

const authHeader = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
})

export const getResumenDashboard = () =>
  axios.get(`${BASE}/dashboard/resumen`, authHeader())
import axios from 'axios';
import { showAlert } from './alerts';

// Адреса относительные: запрос уходит на тот же хост, с которого открыта
// страница. Жёсткий http://localhost:3000 ломал вход вне этой машины и
// блокировался политикой CSP (connect-src разрешает только 'self').
export const login = async (email, password) => {
  try {
    const res = await axios({
      method: 'POST',
      url: '/api/v1/users/login',
      data: { email, password },
    });
    if (res.data.status === 'success') {
      showAlert('success', 'Logged in successfully!');
      window.setTimeout(() => {
        window.location.assign('/');
      }, 1500);
    }
  } catch (err) {
    showAlert('error', err.response?.data?.message || 'Login failed');
  }
};

export const logout = async () => {
  try {
    const res = await axios({
      method: 'GET',
      url: '/api/v1/users/logout',
    });

    if (res.data.status === 'success') {
      showAlert('success', 'You are logged out');
      window.location.reload();
    }
  } catch (err) {
    showAlert('error', 'Error logging out! Try again.');
  }
};

import api from './api';

export const authClient = {
    requestMagicLink: async (email: string, redirect?: string) => {
        const response = await api.post('/auth/magic-link/request', {
            email,
            ...(redirect ? { redirect } : {}),
        });
        return response.data;
    },

    verifyMagicLink: async (token: string) => {
        const response = await api.post('/auth/magic-link/verify', { token });
        return response.data;
    },

    devLogin: async () => {
        const response = await api.post('/auth/dev-login');
        return response.data;
    },

    verifyPassword: async (password: string) => {
        const response = await api.post('/auth/verify', { password });
        return response.data;
    },

    logout: async () => {
        const response = await api.post('/auth/logout');
        return response.data;
    },

    getSession: async () => {
        const response = await api.get('/auth/session');
        return response.data.data;
    },
};

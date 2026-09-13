const TOKEN_KEY = "fc.auth";

export function getAuth() {
    const raw = localStorage.getItem(TOKEN_KEY);
    return raw ? JSON.parse(raw) : null;
}

export function setAuth(auth) {
    if (!auth) {
        localStorage.removeItem(TOKEN_KEY);
        return;
    }
    localStorage.setItem(TOKEN_KEY, JSON.stringify(auth));
}

export function decodeToken(token) {
    try {
        const payload = token.split(".")[1];
        const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
        return JSON.parse(json);
    } catch {
        return {};
    }
}

export function currentUser() {
    const auth = getAuth();
    if (!auth?.accessToken) {
        return null;
    }

    const payload = decodeToken(auth.accessToken);
    const roleClaim =
        payload.role ??
        payload["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"];
    const roles = roleClaim ? (Array.isArray(roleClaim) ? roleClaim : [roleClaim]) : [];

    return {
        name: payload.name ?? payload.unique_name ?? "user",
        email: payload.email,
        roles,
        canManage: roles.includes("Admin") || roles.includes("Manager"),
        canDelete: roles.includes("Admin")
    };
}

async function parseError(response) {
    const text = await response.text();
    if (!text) {
        return `${response.status} ${response.statusText}`;
    }

    try {
        const data = JSON.parse(text);
        if (data.error) {
            return data.error;
        }
        if (data.errors) {
            return Object.values(data.errors).flat().join(" ");
        }
        if (data.title) {
            return data.title;
        }
    } catch {
        return text;
    }

    return text;
}

let refreshPromise = null;

async function refreshTokens() {
    const auth = getAuth();
    if (!auth?.refreshToken) {
        return false;
    }

    const response = await fetch("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: auth.refreshToken })
    });

    if (!response.ok) {
        setAuth(null);
        return false;
    }

    setAuth(await response.json());
    return true;
}

export async function api(path, options = {}) {
    const headers = { ...(options.headers ?? {}) };
    const auth = getAuth();
    if (auth?.accessToken) {
        headers.Authorization = `Bearer ${auth.accessToken}`;
    }
    if (options.body && !(options.body instanceof FormData)) {
        headers["Content-Type"] = "application/json";
    }

    const exec = () => fetch(path, { ...options, headers });
    let response = await exec();

    if (response.status === 401 && auth?.refreshToken && !path.startsWith("/api/auth/")) {
        refreshPromise ??= refreshTokens().finally(() => {
            refreshPromise = null;
        });
        const ok = await refreshPromise;
        if (ok) {
            const next = getAuth();
            headers.Authorization = `Bearer ${next.accessToken}`;
            response = await exec();
        }
    }

    if (response.status === 204) {
        return null;
    }

    if (!response.ok) {
        throw new Error(await parseError(response));
    }

    const text = await response.text();
    return text ? JSON.parse(text) : null;
}

(function () {
    const STORAGE_KEY = "lopin-desktop-license";
    const DEVICE_KEY = "lopin-desktop-device-id";
    const DEFAULT_VERIFY_EVERY_MS = 45 * 1000;

    const config = globalThis.LOPIN_LICENSE_CONFIG || {};

    function storageGet(key) {
        try {
            return Promise.resolve(JSON.parse(localStorage.getItem(key) || "null"));
        } catch (error) {
            return Promise.resolve(null);
        }
    }

    function storageSet(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
        return Promise.resolve();
    }

    function storageRemove(key) {
        localStorage.removeItem(key);
        return Promise.resolve();
    }

    async function createDeviceId() {
        const fingerprintParts = [
            globalThis.navigator?.userAgent || "",
            globalThis.navigator?.platform || "",
            globalThis.navigator?.language || "",
            String(globalThis.navigator?.hardwareConcurrency || ""),
            globalThis.screen ? `${screen.width}x${screen.height}x${screen.colorDepth || ""}` : "",
            globalThis.Intl?.DateTimeFormat ? Intl.DateTimeFormat().resolvedOptions().timeZone || "" : "desktop"
        ];
        const fingerprint = fingerprintParts.join("|");

        if (globalThis.crypto && crypto.subtle && globalThis.TextEncoder) {
            const bytes = new TextEncoder().encode(fingerprint);
            const digest = await crypto.subtle.digest("SHA-256", bytes);
            const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
            return `lopin-desktop-${hash.slice(0, 32)}`;
        }

        return `lopin-desktop-${fingerprint.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 32)}`;
    }

    async function getDeviceId() {
        let deviceId = await storageGet(DEVICE_KEY);

        if (!deviceId) {
            deviceId = await createDeviceId();
            await storageSet(DEVICE_KEY, deviceId);
        }

        return deviceId;
    }

    function getApiBaseUrl() {
        return String(config.apiBaseUrl || "").replace(/\/+$/, "");
    }

    function isConfigured() {
        return Boolean(getApiBaseUrl());
    }

    function normalizeLicense(payload) {
        const expiresAt = payload.expiresAt || payload.expires_at || null;

        return {
            token: payload.token || payload.sessionToken || payload.session_token || "",
            username: payload.username || "",
            plan: payload.plan || "standard",
            planLabel: payload.planLabel || payload.plan_label || payload.plan || "standard",
            expiresAt,
            activatedAt: payload.activatedAt || payload.activated_at || new Date().toISOString(),
            lastVerifiedAt: Date.now()
        };
    }

    function isLifetime(expiresAt) {
        return !expiresAt || String(expiresAt).toLowerCase() === "lifetime";
    }

    function isExpired(expiresAt) {
        if (isLifetime(expiresAt)) {
            return false;
        }

        return new Date(expiresAt).getTime() <= Date.now();
    }

    function getExpiryText(license) {
        if (!license || isLifetime(license.expiresAt)) {
            return "Lifetime";
        }

        return new Date(license.expiresAt).toLocaleString();
    }

    function getPlanText(license) {
        if (!license) {
            return "-";
        }

        return license.planLabel || license.plan || "standard";
    }

    function getRemainingText(license) {
        if (!license || isLifetime(license.expiresAt)) {
            return "Lifetime";
        }

        const remainingMs = new Date(license.expiresAt).getTime() - Date.now();

        if (remainingMs <= 0) {
            return "Expired";
        }

        const minute = 60 * 1000;
        const hour = 60 * minute;
        const day = 24 * hour;

        if (remainingMs >= day) {
            return `${Math.ceil(remainingMs / day)} day(s)`;
        }

        if (remainingMs >= hour) {
            return `${Math.ceil(remainingMs / hour)} hour(s)`;
        }

        return `${Math.ceil(remainingMs / minute)} minute(s)`;
    }

    async function request(path, body) {
        const baseUrl = getApiBaseUrl();

        if (!baseUrl) {
            throw new Error("License server is not configured.");
        }

        const response = await fetch(`${baseUrl}${path}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
        });

        const contentType = String(response.headers.get("content-type") || "").toLowerCase();
        const rawText = await response.text();
        let payload = {};

        if (rawText) {
            if (contentType.includes("application/json")) {
                try {
                    payload = JSON.parse(rawText);
                } catch (error) {
                    throw new Error("License server returned invalid JSON.");
                }
            } else if (rawText.trim().startsWith("<")) {
                throw new Error("License server returned an HTML page. Check your Netlify admin site URL.");
            }
        }

        if (!response.ok || payload.valid === false) {
            let message = payload.message || "";

            if (!message && response.status === 404) {
                message = "This Netlify site is still on the old admin version. Deploy the latest LOPIN admin package.";
            }

            if (/usage exceeded/i.test(message)) {
                message = "This Netlify site is still using the old desktop license rules. Deploy the latest LOPIN admin package, then try again.";
            }

            if (!message && rawText && !contentType.includes("application/json")) {
                message = rawText.trim().slice(0, 220);
            }

            const error = new Error(message || "License check failed.");
            error.statusCode = response.status || 500;
            throw error;
        }

        return payload;
    }

    async function activate(username, code) {
        const cleanUsername = String(username || "").trim();
        const cleanCode = String(code || "").trim();

        if (!cleanUsername || !cleanCode) {
            throw new Error("Enter username and activation code.");
        }

        const deviceId = await getDeviceId();
        const payload = await request("/activate", {
            username: cleanUsername,
            code: cleanCode,
            deviceId,
            clientType: "desktop",
            clientName: "LOPIN Desktop Studio",
            userAgent: globalThis.navigator?.userAgent || ""
        });
        const license = normalizeLicense({ ...payload, username: payload.username || cleanUsername });

        if (!license.token) {
            throw new Error("License server did not return a session token.");
        }

        if (isExpired(license.expiresAt)) {
            throw new Error("This license is expired.");
        }

        await storageSet(STORAGE_KEY, license);
        return license;
    }

    async function getStoredLicense() {
        return storageGet(STORAGE_KEY);
    }

    async function verify(force) {
        const license = await getStoredLicense();

        if (!license || !license.token) {
            return { valid: false, reason: "missing" };
        }

        if (isExpired(license.expiresAt)) {
            await storageRemove(STORAGE_KEY);
            return { valid: false, reason: "expired" };
        }

        if (!isConfigured()) {
            return {
                valid: true,
                reason: "local",
                license
            };
        }

        const verifyEveryMs = Number(config.verifyEveryMs || DEFAULT_VERIFY_EVERY_MS);
        const shouldVerify = force || !license.lastVerifiedAt || Date.now() - license.lastVerifiedAt > verifyEveryMs;

        if (!shouldVerify) {
            return {
                valid: true,
                reason: "cached",
                license
            };
        }

        try {
            const deviceId = await getDeviceId();
            const payload = await request("/verify", {
                token: license.token,
                deviceId,
                clientType: "desktop",
                clientName: "LOPIN Desktop Studio",
                userAgent: globalThis.navigator?.userAgent || ""
            });
            const verifiedLicense = normalizeLicense({ ...license, ...payload });

            await storageSet(STORAGE_KEY, verifiedLicense);
            return {
                valid: true,
                reason: "verified",
                license: verifiedLicense
            };
        } catch (error) {
            if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
                await storageRemove(STORAGE_KEY);
                return {
                    valid: false,
                    reason: "revoked",
                    message: error.message
                };
            }

            return {
                valid: true,
                reason: "offline-cache",
                license
            };
        }
    }

    async function clear() {
        await storageRemove(STORAGE_KEY);
    }

    async function supportRequest(enabled, note = "") {
        const license = await getStoredLicense();

        if (!license || !license.token) {
            throw new Error("Activate the desktop app first.");
        }

        return request("/.netlify/functions/support-request", {
            token: license.token,
            enabled: enabled !== false,
            note: String(note || "").trim().slice(0, 240)
        });
    }

    async function supportSync(update = {}) {
        const license = await getStoredLicense();

        if (!license || !license.token) {
            throw new Error("Activate the desktop app first.");
        }

        return request("/.netlify/functions/support-sync", {
            token: license.token,
            update
        });
    }

    async function submitTicket(text) {
        const verifyResult = await verify(true);

        if (!verifyResult.valid) {
            throw new Error(verifyResult.message || RENEW_MESSAGE);
        }

        const license = verifyResult.license || await getStoredLicense();

        if (!license || !license.token) {
            throw new Error("Activate the desktop app first.");
        }

        return request("/.netlify/functions/ticket-submit", {
            token: license.token,
            text: String(text || "").trim()
        });
    }

    async function listTickets() {
        const verifyResult = await verify(true);

        if (!verifyResult.valid) {
            throw new Error(verifyResult.message || RENEW_MESSAGE);
        }

        const license = verifyResult.license || await getStoredLicense();

        if (!license || !license.token) {
            throw new Error("Activate the desktop app first.");
        }

        return request("/.netlify/functions/ticket-list", {
            token: license.token
        });
    }

    globalThis.LopinDesktopLicense = {
        activate,
        clear,
        getApiBaseUrl,
        getDeviceId,
        getExpiryText,
        getPlanText,
        getRemainingText,
        getStoredLicense,
        isConfigured,
        isExpired,
        listTickets,
        supportRequest,
        supportSync,
        submitTicket,
        verify
    };
})();

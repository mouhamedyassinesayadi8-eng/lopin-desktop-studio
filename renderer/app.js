document.addEventListener("DOMContentLoaded", async () => {
    const RENEW_MESSAGE = "Your subscription has expired. Purchase another plan from @lopin_edit.";
    const ROUTES = {
        upload: {
            label: "TikTok Upload",
            hint: "Login to TikTok and drop your video inside the browser.",
            url: "https://www.tiktok.com/upload"
        },
        studio: {
            label: "TikTok Studio",
            hint: "Manage drafts, analytics, and upload tools in Studio.",
            url: "https://www.tiktok.com/tiktokstudio"
        }
    };

    const modeBadge = document.getElementById("modeBadge");
    const syncBadge = document.getElementById("syncBadge");
    const pageLabel = document.getElementById("pageLabel");
    const pageHint = document.getElementById("pageHint");
    const pageUrl = document.getElementById("pageUrl");
    const licenseUserValue = document.getElementById("licenseUserValue");
    const licensePlanValue = document.getElementById("licensePlanValue");
    const licenseExpiresValue = document.getElementById("licenseExpiresValue");
    const licenseRemainingValue = document.getElementById("licenseRemainingValue");
    const statusPanel = document.getElementById("statusPanel");
    const loadingOverlay = document.getElementById("loadingOverlay");
    const studioView = document.getElementById("studioView");
    const goUploadBtn = document.getElementById("goUploadBtn");
    const goStudioBtn = document.getElementById("goStudioBtn");
    const reloadBtn = document.getElementById("reloadBtn");
    const focusBtn = document.getElementById("focusBtn");
    const activateBtn = document.getElementById("activateBtn");
    const deactivateBtn = document.getElementById("deactivateBtn");
    const open120PanelBtn = document.getElementById("open120PanelBtn");
    const logoutBtn = document.getElementById("logoutBtn");
    const profileLink = document.getElementById("profileLink");
    const appVersion = document.getElementById("appVersion");
    const patch120Card = document.getElementById("patch120Card");
    const patch120Headline = document.getElementById("patch120Headline");
    const patch120Text = document.getElementById("patch120Text");
    const patch120Badge = document.getElementById("patch120Badge");
    const pick120VideoBtn = document.getElementById("pick120VideoBtn");
    const pick120ExportBtn = document.getElementById("pick120ExportBtn");
    const patch120VideoPath = document.getElementById("patch120VideoPath");
    const patch120ExportPath = document.getElementById("patch120ExportPath");
    const start120PatchBtn = document.getElementById("start120PatchBtn");
    const patchStepSource = document.getElementById("patchStepSource");
    const patchStepExport = document.getElementById("patchStepExport");
    const patchStepRun = document.getElementById("patchStepRun");
    const patchStepDone = document.getElementById("patchStepDone");
    const patch120ResultCard = document.getElementById("patch120ResultCard");
    const patch120OutputPath = document.getElementById("patch120OutputPath");
    const open120FolderBtn = document.getElementById("open120FolderBtn");
    const show120FileBtn = document.getElementById("show120FileBtn");
    const supportHeadline = document.getElementById("supportHeadline");
    const supportText = document.getElementById("supportText");
    const supportBadge = document.getElementById("supportBadge");
    const ticketMessageInput = document.getElementById("ticketMessageInput");
    const submitTicketBtn = document.getElementById("submitTicketBtn");
    const refreshTicketsBtn = document.getElementById("refreshTicketsBtn");
    const ticketThreadList = document.getElementById("ticketThreadList");
    const ticketState = document.getElementById("ticketState");

    let currentLicense = null;
    let licenseTimer = null;
    let isLeaving = false;
    let injectScripts = null;
    let tickets = [];
    let patchInputFile = "";
    let patchExportFolder = "";
    let patchOutputFile = "";
    let patchRunning = false;

    function escapeHtml(value) {
        return String(value || "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll("\"", "&quot;")
            .replaceAll("'", "&#39;");
    }

    function setStatus(title, message, tone = "info") {
        statusPanel.innerHTML = `<strong>${escapeHtml(title)}</strong><span>${escapeHtml(message)}</span>`;
        statusPanel.classList.toggle("is-error", tone === "error");
        syncBadge.textContent = tone === "error" ? "ATTENTION" : "SYNC OK";
        syncBadge.classList.toggle("is-warn", tone === "error");
    }

    function setLoading(isLoading, label) {
        loadingOverlay.classList.toggle("is-hidden", !isLoading);
        if (label) {
            loadingOverlay.querySelector("strong").textContent = label;
        }
    }

    function updateRoute(route) {
        pageLabel.textContent = route.label;
        pageHint.textContent = route.hint;
        pageUrl.textContent = route.url;
    }

    function setPatchPath(element, value, emptyText) {
        element.textContent = value || emptyText;
    }

    function setPatchStepState(element, state) {
        element.classList.toggle("is-ready", state === "ready");
        element.classList.toggle("is-active", state === "active");
        element.classList.toggle("is-done", state === "done");
    }

    function updatePatchStartAvailability() {
        start120PatchBtn.disabled = patchRunning || !patchInputFile || !patchExportFolder;
        pick120VideoBtn.disabled = patchRunning;
        pick120ExportBtn.disabled = patchRunning;
        open120FolderBtn.disabled = !patchOutputFile;
        show120FileBtn.disabled = !patchOutputFile;
    }

    function renderPatchFlow() {
        setPatchStepState(
            patchStepSource,
            patchInputFile ? (patchRunning ? "done" : "ready") : ""
        );

        setPatchStepState(
            patchStepExport,
            patchExportFolder ? (patchRunning ? "done" : "ready") : ""
        );

        if (patchRunning) {
            setPatchStepState(patchStepRun, "active");
        } else if (patchOutputFile) {
            setPatchStepState(patchStepRun, "done");
        } else {
            setPatchStepState(patchStepRun, "");
        }

        if (patchOutputFile) {
            setPatchStepState(patchStepDone, "done");
        } else {
            setPatchStepState(patchStepDone, "");
        }

        patch120ResultCard.classList.toggle("hidden", !patchOutputFile);
        updatePatchStartAvailability();
    }

    function updatePatchUi(headline, message, badge = "IDLE", tone = "idle") {
        patch120Headline.textContent = headline;
        patch120Text.textContent = message;
        patch120Badge.textContent = badge;
        patch120Badge.classList.toggle("is-active", tone === "active" || tone === "done");
        patch120Badge.classList.toggle("is-warn", tone === "error");
    }

    function updateLicenseSummary(license) {
        licenseUserValue.textContent = license.username || "-";
        licensePlanValue.textContent = LopinDesktopLicense.getPlanText(license);
        licenseExpiresValue.textContent = LopinDesktopLicense.getExpiryText(license);
        licenseRemainingValue.textContent = LopinDesktopLicense.getRemainingText(license);
    }

    function formatDateTime(value) {
        return value ? new Date(value).toLocaleString() : "-";
    }

    function renderTickets() {
        if (!tickets.length) {
            ticketThreadList.innerHTML = '<div class="support-chat-empty">No tickets yet. Send your first issue above, and the admin reply will appear here later.</div>';
            ticketState.textContent = "No tickets yet";
            return;
        }

        ticketThreadList.innerHTML = tickets.map((ticket) => `
            <div class="support-chat-message">
                <strong>#${escapeHtml(ticket.id.slice(0, 8))} · ${escapeHtml(ticket.statusText || "Waiting")}</strong>
                <span>${escapeHtml(formatDateTime(ticket.updatedAt))}</span>
                <div class="ticket-thread">
                    ${(ticket.messages || []).map((message) => `
                        <div class="support-chat-message ${message.senderType === "desktop" ? "is-self" : ""}">
                            <strong>${escapeHtml(message.senderLabel || (message.senderType === "admin" ? "Admin" : "You"))}</strong>
                            <span>${escapeHtml(message.text)}</span>
                        </div>
                    `).join("")}
                </div>
            </div>
        `).join("");

        ticketThreadList.scrollTop = 0;

        const answeredCount = tickets.filter((ticket) => ticket.status === "answered").length;
        ticketState.textContent = answeredCount
            ? `${answeredCount} answered / ${tickets.length} total`
            : `${tickets.length} ticket(s) waiting`;
    }

    function updateTicketUi(headline, message, badge = "TICKETS READY", tone = "idle") {
        supportHeadline.textContent = headline;
        supportText.textContent = message;
        supportBadge.textContent = badge;
        supportBadge.classList.toggle("is-active", tone === "active");
        supportBadge.classList.toggle("is-warn", tone === "error");
        submitTicketBtn.disabled = false;
        refreshTicketsBtn.disabled = false;
    }

    async function goToLogin(message) {
        if (isLeaving) {
            return;
        }

        isLeaving = true;
        window.clearInterval(licenseTimer);
        await LopinDesktopLicense.clear();
        await window.lopinDesktop.returnToLogin(message || RENEW_MESSAGE);
    }

    async function verifyAccess(force) {
        const result = await LopinDesktopLicense.verify(force);

        if (!result.valid) {
            await goToLogin(result.message || RENEW_MESSAGE);
            return null;
        }

        currentLicense = result.license || currentLicense;
        updateLicenseSummary(currentLicense);
        return result;
    }

    async function loadInjectScripts() {
        if (injectScripts) {
            return injectScripts;
        }

        const [contentScript, bridgeScript] = await Promise.all([
            fetch("./inject/content.js").then((response) => response.text()),
            fetch("./inject/lopin-page-bridge.js").then((response) => response.text())
        ]);

        injectScripts = { contentScript, bridgeScript };
        return injectScripts;
    }

    async function ensureBridgeLoaded() {
        const scripts = await loadInjectScripts();
        const raw = await studioView.executeJavaScript(`
            (() => {
                try {
                    (0, eval)(${JSON.stringify(scripts.contentScript)});
                    (0, eval)(${JSON.stringify(scripts.bridgeScript)});
                    return JSON.stringify({ ok: true });
                } catch (error) {
                    return JSON.stringify({ ok: false, message: error.message });
                }
            })();
        `);

        const result = JSON.parse(raw || "{}");

        if (!result.ok) {
            throw new Error(result.message || "Could not inject the LOPIN upload bridge.");
        }
    }

    async function runGuestFunction(functionName) {
        await ensureBridgeLoaded();

        const raw = await studioView.executeJavaScript(`
            (() => {
                if (typeof window[${JSON.stringify(functionName)}] !== "function") {
                    return JSON.stringify({
                        status: "loading",
                        message: "LOPIN method is still loading inside TikTok."
                    });
                }

                try {
                    const result = window[${JSON.stringify(functionName)}]();
                    return JSON.stringify(result || {
                        status: "success",
                        message: ${JSON.stringify(functionName)} === "_hijackTikTokBlob"
                            ? "LOPIN upload method activated."
                            : "LOPIN upload method restored."
                    });
                } catch (error) {
                    return JSON.stringify({
                        status: "error",
                        message: error.message
                    });
                }
            })();
        `);

        return JSON.parse(raw || "{}");
    }

    async function goToRoute(route) {
        updateRoute(route);
        setLoading(true, `Opening ${route.label}...`);
        await studioView.loadURL(route.url);
    }

    async function loadTickets(silent = false) {
        try {
            const payload = await LopinDesktopLicense.listTickets();
            tickets = Array.isArray(payload.tickets) ? payload.tickets : [];
            renderTickets();

            const answeredCount = tickets.filter((ticket) => ticket.status === "answered").length;

            if (answeredCount) {
                updateTicketUi(
                    "Admin replies are ready",
                    "Open your ticket history below to read the latest answer from the admin.",
                    "REPLIES READY",
                    "active"
                );
            } else if (!silent) {
                updateTicketUi(
                    "Support tickets are ready",
                    "Send a problem above, and come back here later to see the admin reply.",
                    "TICKETS READY",
                    "idle"
                );
            }
        } catch (error) {
            if (String(error.message || "") === RENEW_MESSAGE) {
                await goToLogin(RENEW_MESSAGE);
                return;
            }

            if (!silent) {
                updateTicketUi("Ticket sync failed", error.message, "TICKETS ERROR", "error");
            }
        }
    }

    async function submitTicket() {
        const text = ticketMessageInput.value.trim();

        if (!text) {
            updateTicketUi("Ticket message missing", "Write the problem first, then send it to the admin.", "TICKETS ERROR", "error");
            return;
        }

        submitTicketBtn.disabled = true;
        updateTicketUi("Sending ticket", "Saving your problem for the admin dashboard...", "SENDING", "active");

        try {
            const payload = await LopinDesktopLicense.submitTicket(text);
            tickets = Array.isArray(payload.tickets) ? payload.tickets : [];
            ticketMessageInput.value = "";
            renderTickets();
            updateTicketUi(
                "Ticket sent",
                "Your problem was saved. The admin can answer it from the dashboard, and the reply will appear here.",
                "TICKET SENT",
                "active"
            );
        } catch (error) {
            if (String(error.message || "") === RENEW_MESSAGE) {
                await goToLogin(RENEW_MESSAGE);
                return;
            }

            updateTicketUi("Ticket failed", error.message, "TICKETS ERROR", "error");
        } finally {
            submitTicketBtn.disabled = false;
        }
    }

    async function pickPatchVideo() {
        const selectedPath = await window.lopinDesktop.pickPatchVideo();

        if (!selectedPath) {
            return;
        }

        patchInputFile = selectedPath;
        patchOutputFile = "";
        patch120OutputPath.textContent = "Your patched video path will appear here.";
        setPatchPath(patch120VideoPath, patchInputFile, "No video selected yet.");
        updatePatchUi(
            "Source video selected",
            "Now choose the export folder, then start the patch.",
            patchExportFolder ? "READY" : "SOURCE OK",
            "idle"
        );
        renderPatchFlow();
    }

    async function pickPatchExportFolder() {
        const selectedPath = await window.lopinDesktop.pickExportFolder();

        if (!selectedPath) {
            return;
        }

        patchExportFolder = selectedPath;
        patchOutputFile = "";
        patch120OutputPath.textContent = "Your patched video path will appear here.";
        setPatchPath(patch120ExportPath, patchExportFolder, "No export folder selected yet.");
        updatePatchUi(
            "Export folder selected",
            "You can start the patch as soon as the source video is ready.",
            patchInputFile ? "READY" : "EXPORT OK",
            "idle"
        );
        renderPatchFlow();
    }

    async function startPatch120Fps() {
        if (!patchInputFile) {
            updatePatchUi("Source video missing", "Choose a video before starting the patch.", "PATCH ERROR", "error");
            return;
        }

        if (!patchExportFolder) {
            updatePatchUi("Export folder missing", "Choose the export folder before starting the patch.", "PATCH ERROR", "error");
            return;
        }

        const access = await verifyAccess(true);

        if (!access) {
            return;
        }

        patchRunning = true;
        patchOutputFile = "";
        patch120OutputPath.textContent = "The patch is running now...";
        updatePatchUi(
            "120FPS patch is running",
            "Applying the LOPIN script to your video. The export folder will open when the result is ready.",
            "PATCHING",
            "active"
        );
        setStatus("120FPS patch running", "We are processing the selected video and exporting the result.");
        renderPatchFlow();

        try {
            const result = await window.lopinDesktop.run120FpsPatch({
                inputPath: patchInputFile,
                exportDir: patchExportFolder
            });

            patchOutputFile = result.outputPath || "";
            patch120OutputPath.textContent = patchOutputFile || "Patched video ready.";
            updatePatchUi(
                "Patch completed",
                "The script finished successfully. The export folder has been opened and the output path is saved below.",
                "DONE",
                "done"
            );
            setStatus("120FPS patch completed", "Your patched video is ready in the selected export folder.");
        } catch (error) {
            patchOutputFile = "";
            patch120OutputPath.textContent = "Your patched video path will appear here.";
            updatePatchUi("Patch failed", error.message, "PATCH ERROR", "error");
            setStatus("120FPS patch failed", error.message, "error");
        } finally {
            patchRunning = false;
            renderPatchFlow();
        }
    }

    function startMonitor() {
        window.clearInterval(licenseTimer);
        licenseTimer = window.setInterval(async () => {
            if (isLeaving) {
                return;
            }

            const result = await verifyAccess(true);

            if (!result) {
                return;
            }

            if (result.reason === "offline-cache") {
                setStatus("Offline cache active", "The app kept your session alive locally while the server could not answer.");
                return;
            }

            setStatus("Desktop access active", `${currentLicense.username} is connected and synced with the license server.`);
            await loadTickets(true);
        }, 30 * 1000);
    }

    goUploadBtn.addEventListener("click", () => goToRoute(ROUTES.upload));
    goStudioBtn.addEventListener("click", () => goToRoute(ROUTES.studio));
    reloadBtn.addEventListener("click", () => studioView.reload());
    focusBtn.addEventListener("click", () => studioView.focus());
    open120PanelBtn.addEventListener("click", () => {
        patch120Card.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });

    activateBtn.addEventListener("click", async () => {
        try {
            setStatus("Activating 60FPS", "Injecting the LOPIN upload method inside TikTok...");
            const result = await runGuestFunction("_hijackTikTokBlob");
            modeBadge.textContent = result.status === "success" ? "ENGINE ON" : "ENGINE WAIT";
            setStatus("Upload method", result.message || "The browser responded to the 60FPS request.", result.status === "error" ? "error" : "info");
        } catch (error) {
            setStatus("Injection failed", error.message, "error");
        }
    });

    deactivateBtn.addEventListener("click", async () => {
        try {
            const result = await runGuestFunction("_restoreTikTokBlob");
            modeBadge.textContent = "ENGINE IDLE";
            setStatus("Upload method restored", result.message || "The browser returned to its original state.", result.status === "error" ? "error" : "info");
        } catch (error) {
            setStatus("Restore failed", error.message, "error");
        }
    });

    pick120VideoBtn.addEventListener("click", pickPatchVideo);
    pick120ExportBtn.addEventListener("click", pickPatchExportFolder);
    start120PatchBtn.addEventListener("click", startPatch120Fps);
    open120FolderBtn.addEventListener("click", async () => {
        if (!patchExportFolder) {
            return;
        }

        await window.lopinDesktop.openPath(patchExportFolder);
    });
    show120FileBtn.addEventListener("click", async () => {
        if (!patchOutputFile) {
            return;
        }

        await window.lopinDesktop.showItemInFolder(patchOutputFile);
    });

    submitTicketBtn.addEventListener("click", submitTicket);
    refreshTicketsBtn.addEventListener("click", () => loadTickets(false));
    ticketMessageInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            submitTicket();
        }
    });

    logoutBtn.addEventListener("click", async () => {
        await goToLogin("Logged out. Enter username and activation code again.");
    });

    profileLink.addEventListener("click", async (event) => {
        event.preventDefault();
        await window.lopinDesktop.openExternal(profileLink.href);
    });

    studioView.addEventListener("did-start-loading", () => {
        setLoading(true, "Opening TikTok Studio...");
    });

    studioView.addEventListener("did-stop-loading", async () => {
        setLoading(false);
        pageUrl.textContent = studioView.getURL() || pageUrl.textContent;

        try {
            await ensureBridgeLoaded();
            setStatus("Browser ready", "TikTok is loaded and the LOPIN bridge is attached.");
        } catch (error) {
            setStatus("Bridge warning", error.message, "error");
        }
    });

    studioView.addEventListener("page-title-updated", (event) => {
        if (event.title) {
            pageLabel.textContent = event.title;
        }
    });

    studioView.addEventListener("did-navigate", () => {
        pageUrl.textContent = studioView.getURL() || pageUrl.textContent;
    });

    studioView.addEventListener("did-navigate-in-page", () => {
        pageUrl.textContent = studioView.getURL() || pageUrl.textContent;
    });

    const context = await window.lopinDesktop.getAppContext();
    appVersion.textContent = `v${context.version || "1.0.0"}`;
    setPatchPath(patch120VideoPath, "", "No video selected yet.");
    setPatchPath(patch120ExportPath, "", "No export folder selected yet.");
    updatePatchUi(
        "Drop in a source video and run the patch",
        "Pick one video, choose the export folder first, then start the patch. The result path will appear here when the script finishes.",
        "IDLE",
        "idle"
    );
    renderPatchFlow();

    const result = await verifyAccess(true);
    if (!result) {
        return;
    }

    if (result.reason === "offline-cache") {
        setStatus("Offline cache active", "We opened the app from the stored desktop session.");
    } else {
        setStatus("Desktop access active", `${currentLicense.username} is connected and synced with the license server.`);
    }

    await loadTickets(true);
    updateTicketUi(
        "Support tickets are ready",
        "Send a problem above, and check the history below for admin replies.",
        "TICKETS READY",
        "idle"
    );

    updateRoute(ROUTES.upload);
    studioView.setAttribute("src", ROUTES.upload.url);
    setLoading(true, "Opening TikTok Upload...");
    startMonitor();
});

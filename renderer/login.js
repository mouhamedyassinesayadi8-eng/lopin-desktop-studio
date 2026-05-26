document.addEventListener("DOMContentLoaded", async () => {
    const noticeCard = document.getElementById("noticeCard");
    const noticeTitle = document.getElementById("noticeTitle");
    const noticeText = document.getElementById("noticeText");
    const loginForm = document.getElementById("loginForm");
    const username = document.getElementById("username");
    const code = document.getElementById("code");
    const activateBtn = document.getElementById("activateBtn");
    const continueSection = document.getElementById("continueSection");
    const openStudioBtn = document.getElementById("openStudioBtn");
    const useAnotherBtn = document.getElementById("useAnotherBtn");
    const statusBox = document.getElementById("statusBox");
    const appVersion = document.getElementById("appVersion");
    const summaryUser = document.getElementById("summaryUser");
    const summaryPlan = document.getElementById("summaryPlan");
    const summaryExpires = document.getElementById("summaryExpires");
    const summaryRemaining = document.getElementById("summaryRemaining");
    const startupSound = document.getElementById("startupSound");

    const defaultMessage = "Enter your username and activation code.";
    let currentLicense = null;
    let startupSoundPlayed = false;

    async function playStartupSound() {
        if (startupSoundPlayed || !startupSound) {
            return;
        }

        try {
            startupSound.currentTime = 0;
            await startupSound.play();
            startupSoundPlayed = true;
        } catch (_error) {
            // If autoplay is blocked, we retry on the first user interaction below.
        }
    }

    function setupStartupSoundFallback() {
        const retryPlayback = async () => {
            await playStartupSound();

            if (startupSoundPlayed) {
                window.removeEventListener("pointerdown", retryPlayback, true);
                window.removeEventListener("keydown", retryPlayback, true);
            }
        };

        window.addEventListener("pointerdown", retryPlayback, true);
        window.addEventListener("keydown", retryPlayback, true);
    }

    function setNotice(title, message, tone) {
        noticeTitle.textContent = title;
        noticeText.textContent = message;
        noticeCard.classList.toggle("is-error", tone === "error");
        noticeCard.classList.toggle("is-success", tone === "success");
    }

    function setStatus(message, isError) {
        statusBox.textContent = message;
        statusBox.classList.toggle("is-error", Boolean(isError));
    }

    function fillSummary(license) {
        summaryUser.textContent = license.username || "-";
        summaryPlan.textContent = LopinDesktopLicense.getPlanText(license);
        summaryExpires.textContent = LopinDesktopLicense.getExpiryText(license);
        summaryRemaining.textContent = LopinDesktopLicense.getRemainingText(license);
    }

    function showForm(message, tone = "info") {
        currentLicense = null;
        continueSection.classList.add("hidden");
        loginForm.classList.remove("hidden");
        setNotice(
            tone === "error" ? "Access required" : "Ready",
            message || defaultMessage,
            tone
        );
        setStatus(message || "Waiting for license...", tone === "error");
    }

    function showContinue(license, message) {
        currentLicense = license;
        fillSummary(license);
        loginForm.classList.add("hidden");
        continueSection.classList.remove("hidden");
        setNotice("License ready", message || `Welcome back, ${license.username}.`, "success");
        setStatus("Access stored. Open Studio when you are ready.", false);
    }

    async function handleForcedMessage(message) {
        if (!message) {
            return;
        }

        await LopinDesktopLicense.clear();
        code.value = "";
        showForm(message, "error");
    }

    window.lopinDesktop.onLoginMessage(handleForcedMessage);

    const context = await window.lopinDesktop.getLoginContext();
    appVersion.textContent = `v${context.version || "1.0.0"}`;
    setupStartupSoundFallback();
    void playStartupSound();

    openStudioBtn.addEventListener("click", async () => {
        openStudioBtn.disabled = true;
        setStatus("Opening TikTok Studio browser...", false);

        try {
            await window.lopinDesktop.showMainWindow();
        } finally {
            openStudioBtn.disabled = false;
        }
    });

    useAnotherBtn.addEventListener("click", async () => {
        await LopinDesktopLicense.clear();
        code.value = "";
        showForm("Enter another code.", "info");
        username.focus();
    });

    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        activateBtn.disabled = true;
        setStatus("Checking license with the server...", false);

        try {
            const license = await LopinDesktopLicense.activate(username.value, code.value);
            code.value = "";
            showContinue(license, "Activation successful. Opening Studio...");
            await window.lopinDesktop.showMainWindow();
        } catch (error) {
            showForm(error.message, "error");
        } finally {
            activateBtn.disabled = false;
        }
    });

    if (context.message) {
        await handleForcedMessage(context.message);
        return;
    }

    const result = await LopinDesktopLicense.verify(false);

    if (result.valid) {
        showContinue(result.license, "Stored access found. You can open Studio now.");
    } else {
        showForm(defaultMessage, "info");
    }
});

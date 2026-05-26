const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { autoUpdater } = require("electron-updater");

const {
    app,
    BrowserWindow,
    desktopCapturer,
    dialog,
    ipcMain,
    session,
    shell
} = require("electron");

let loginWindow = null;
let mainWindow = null;

let loginNotice = "";

function runProcess(file, args, options = {}) {

    return new Promise((resolve, reject) => {

        const child = spawn(
            file,
            args,
            {
                windowsHide: true,
                ...options
            }
        );

        let stdout = "";
        let stderr = "";

        child.stdout.on(
            "data",
            (chunk) => {

                stdout += chunk.toString();
            }
        );

        child.stderr.on(
            "data",
            (chunk) => {

                stderr += chunk.toString();
            }
        );

        child.on(
            "error",
            reject
        );

        child.on(
            "close",
            (code) => {

                if (code === 0) {

                    resolve({
                        stdout,
                        stderr
                    });

                    return;
                }

                reject(
                    new Error(
                        stderr.trim()
                        ||
                        stdout.trim()
                        ||
                        `Process exited with code ${code}.`
                    )
                );
            }
        );
    });
}

function getPrimaryWindow() {

    if (
        mainWindow
        &&
        !mainWindow.isDestroyed()
    ) {

        return mainWindow;
    }

    if (
        loginWindow
        &&
        !loginWindow.isDestroyed()
    ) {

        return loginWindow;
    }

    return null;
}

function wireAutoUpdater() {

    if (!app.isPackaged) {

        console.log("GitHub auto-update is disabled in development mode.");
        return;
    }

    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on(
        "checking-for-update",
        () => {

            console.log("Checking GitHub Releases for updates...");
        }
    );

    autoUpdater.on(
        "update-available",
        (info) => {

            console.log(
                `Update available: ${info.version || "unknown version"}`
            );
        }
    );

    autoUpdater.on(
        "update-not-available",
        () => {

            console.log("No desktop update found.");
        }
    );

    autoUpdater.on(
        "download-progress",
        (progress) => {

            const percent =
                Math.round(
                    Number(progress.percent || 0)
                );

            console.log(
                `Downloading update: ${percent}%`
            );
        }
    );

    autoUpdater.on(
        "error",
        (error) => {

            console.error(
                "Desktop auto-update failed:",
                error
            );
        }
    );

    autoUpdater.on(
        "update-downloaded",
        async (info) => {

            const targetWindow =
                getPrimaryWindow();

            const prompt = {
                type: "info",
                buttons: [
                    "Restart and Install",
                    "Later"
                ],
                defaultId: 0,
                cancelId: 1,
                title: "Update Ready",
                message: `LOPIN Desktop Studio ${info.version || "new version"} is ready to install.`,
                detail: "Restart the app now to finish the update."
            };

            const result =
                targetWindow
                &&
                !targetWindow.isDestroyed()
                    ? await dialog.showMessageBox(targetWindow, prompt)
                    : await dialog.showMessageBox(prompt);

            if (result.response === 0) {

                setImmediate(() => {

                    autoUpdater.quitAndInstall();
                });
            }
        }
    );

    autoUpdater.checkForUpdatesAndNotify().catch((error) => {

        console.error(
            "Could not start the update check:",
            error
        );
    });
}

async function ensureFfmpegReady() {

    try {

        await runProcess(
            "ffmpeg",
            ["-version"]
        );

    } catch (_error) {

        throw new Error(
            "FFmpeg is not installed or not available in PATH."
        );
    }
}

async function findAvailableOutputPath(exportDir, inputPath) {

    const parsed =
        path.parse(inputPath);

    const baseStem =
        `${parsed.name} [LOPIN 120FPS Patch]`;

    let attempt = 0;

    while (true) {

        const suffix =
            attempt === 0
                ? ""
                : ` (${attempt + 1})`;

        const candidate =
            path.join(
                exportDir,
                `${baseStem}${suffix}.mp4`
            );

        try {

            await fs.promises.access(candidate);
            attempt += 1;

        } catch (_error) {

            return candidate;
        }
    }
}

async function run120FpsPatch(payload) {

    const data =
        payload && typeof payload === "object"
            ? payload
            : {};

    const inputPath =
        String(data.inputPath || "").trim();

    const exportDir =
        String(data.exportDir || "").trim();

    if (!inputPath) {

        throw new Error(
            "Choose a source video first."
        );
    }

    if (!exportDir) {

        throw new Error(
            "Choose an export folder first."
        );
    }

    await ensureFfmpegReady();

    const inputStat =
        await fs.promises.stat(inputPath);

    const exportStat =
        await fs.promises.stat(exportDir);

    if (!inputStat.isFile()) {

        throw new Error(
            "The selected source video is not a file."
        );
    }

    if (!exportStat.isDirectory()) {

        throw new Error(
            "The selected export location is not a folder."
        );
    }

    const outputPath =
        await findAvailableOutputPath(
            exportDir,
            inputPath
        );

    try {

        await runProcess(
            "ffmpeg",
            [
                "-y",
                "-i",
                inputPath,
                "-filter_complex",
                "[0:v]setpts=2.0*PTS[v];[0:a]asetpts=2.0*PTS[a]",
                "-map",
                "[v]",
                "-map",
                "[a]",
                "-c:v",
                "libx264",
                "-r",
                "30",
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                "-b:a",
                "320k",
                outputPath
            ],
            {
                cwd: exportDir
            }
        );

    } catch (error) {

        const message =
            String(error.message || "");

        const missingAudio =
            message.includes("matches no streams")
            ||
            message.includes("does not contain any stream")
            ||
            message.includes("Stream specifier")
            ||
            message.includes("Output with label 'a' does not exist");

        if (!missingAudio) {

            throw error;
        }

        await runProcess(
            "ffmpeg",
            [
                "-y",
                "-i",
                inputPath,
                "-vf",
                "setpts=2.0*PTS",
                "-c:v",
                "libx264",
                "-r",
                "30",
                "-pix_fmt",
                "yuv420p",
                outputPath
            ],
            {
                cwd: exportDir
            }
        );
    }

    shell.showItemInFolder(outputPath);

    return {
        ok: true,
        inputPath,
        exportDir,
        outputPath
    };
}

function createBaseWindow(options) {

    return new BrowserWindow({

        backgroundColor: "#050b14",

        autoHideMenuBar: true,

        ...options,

        webPreferences: {

            partition: "persist:tiktok_session",

            preload: path.join(__dirname, "preload.js"),

            contextIsolation: true,

            nodeIntegration: false,

            sandbox: false,

            webviewTag: true,

            ...options.webPreferences
        }
    });
}

function pushLoginNotice() {

    if (
        loginWindow
        &&
        !loginWindow.isDestroyed()
    ) {

        loginWindow.webContents.send(
            "desktop:login-message",
            loginNotice
        );
    }
}

function createLoginWindow() {

    if (
        loginWindow
        &&
        !loginWindow.isDestroyed()
    ) {

        return loginWindow;
    }

    loginWindow = createBaseWindow({

        width: 470,

        height: 690,

        minWidth: 470,

        minHeight: 690,

        maxWidth: 470,

        maxHeight: 760,

        resizable: false,

        show: false,

        title: "LOPIN Access"
    });

    loginWindow.loadFile(
        path.join(
            __dirname,
            "renderer",
            "login.html"
        )
    );

    loginWindow.once(
        "ready-to-show",
        () => {

            loginWindow.show();

            pushLoginNotice();
        }
    );

    loginWindow.on(
        "closed",
        () => {

            loginWindow = null;

            if (
                !mainWindow
                ||
                mainWindow.isDestroyed()
            ) {

                app.quit();
            }
        }
    );

    return loginWindow;
}

function createMainWindow() {

    if (
        mainWindow
        &&
        !mainWindow.isDestroyed()
    ) {

        return mainWindow;
    }

    mainWindow = createBaseWindow({

        width: 1560,

        height: 960,

        minWidth: 1220,

        minHeight: 760,

        show: false,

        title: "LOPIN Desktop Studio"
    });

    mainWindow.loadFile(
        path.join(
            __dirname,
            "renderer",
            "app.html"
        )
    );

    // SAVE TIKTOK SESSION

    mainWindow.webContents.session.cookies.flushStore();

    mainWindow.on(
        "closed",
        () => {

            mainWindow = null;

            if (
                loginWindow
                &&
                !loginWindow.isDestroyed()
            ) {

                loginWindow.close();
            }
        }
    );

    return mainWindow;
}

async function showMainWindow() {

    const window =
        createMainWindow();

    if (window.isMinimized()) {

        window.restore();
    }

    if (
        window.webContents.isLoading()
    ) {

        window.webContents.once(
            "did-finish-load",
            () => {

                if (
                    loginWindow
                    &&
                    !loginWindow.isDestroyed()
                ) {

                    loginWindow.hide();
                }

                window.show();

                window.focus();
            }
        );

        return true;
    }

    if (
        loginWindow
        &&
        !loginWindow.isDestroyed()
    ) {

        loginWindow.hide();
    }

    window.reload();

    window.show();

    window.focus();

    return true;
}

async function returnToLogin(message = "") {

    loginNotice =
        String(message || "").trim();

    if (
        mainWindow
        &&
        !mainWindow.isDestroyed()
    ) {

        mainWindow.hide();
    }

    const window =
        createLoginWindow();

    if (
        window.webContents.isLoading()
    ) {

        window.webContents.once(
            "did-finish-load",
            pushLoginNotice
        );

    } else {

        pushLoginNotice();
    }

    window.show();

    window.focus();

    return true;
}

app.whenReady().then(() => {

    session.defaultSession.setDisplayMediaRequestHandler(

        async (_request, callback) => {

            const sources =
                await desktopCapturer.getSources({

                    types: [
                        "screen",
                        "window"
                    ],

                    thumbnailSize: {
                        width: 320,
                        height: 180
                    }
                });

            callback({

                video: sources[0],

                audio: false
            });
        },

        {
            useSystemPicker: true
        }
    );

    createLoginWindow();
    wireAutoUpdater();

    app.on(
        "activate",
        () => {

            if (
                BrowserWindow.getAllWindows().length === 0
            ) {

                createLoginWindow();

            } else if (
                loginWindow
                &&
                !loginWindow.isDestroyed()
            ) {

                loginWindow.show();

                loginWindow.focus();
            }
        }
    );
});

app.on(
    "window-all-closed",
    () => {

        app.quit();
    }
);

ipcMain.handle(
    "desktop:get-login-context",
    () => ({

        version: app.getVersion(),

        message: loginNotice
    })
);

ipcMain.handle(
    "desktop:get-app-context",
    () => ({

        version: app.getVersion()
    })
);

ipcMain.handle(
    "desktop:show-main",
    showMainWindow
);

ipcMain.handle(
    "desktop:return-to-login",
    (_event, message) =>
        returnToLogin(message)
);

ipcMain.handle(
    "desktop:open-external",
    (_event, url) =>
        shell.openExternal(
            String(url || "")
        )
);

ipcMain.handle(
    "desktop:pick-patch-video",
    async () => {

        const targetWindow =
            mainWindow && !mainWindow.isDestroyed()
                ? mainWindow
                : loginWindow;

        const result =
            await dialog.showOpenDialog(
                targetWindow || undefined,
                {
                    title: "Choose source video",
                    properties: ["openFile"],
                    filters: [
                        {
                            name: "Video files",
                            extensions: [
                                "mp4",
                                "mov",
                                "mkv",
                                "avi",
                                "webm",
                                "flv",
                                "wmv"
                            ]
                        }
                    ]
                }
            );

        if (
            result.canceled
            ||
            !result.filePaths.length
        ) {

            return null;
        }

        return result.filePaths[0];
    }
);

ipcMain.handle(
    "desktop:pick-export-folder",
    async () => {

        const targetWindow =
            mainWindow && !mainWindow.isDestroyed()
                ? mainWindow
                : loginWindow;

        const result =
            await dialog.showOpenDialog(
                targetWindow || undefined,
                {
                    title: "Choose export folder",
                    properties: ["openDirectory", "createDirectory"]
                }
            );

        if (
            result.canceled
            ||
            !result.filePaths.length
        ) {

            return null;
        }

        return result.filePaths[0];
    }
);

ipcMain.handle(
    "desktop:run-120fps-patch",
    (_event, payload) =>
        run120FpsPatch(payload)
);

ipcMain.handle(
    "desktop:open-path",
    async (_event, targetPath) => {

        const value =
            String(targetPath || "").trim();

        if (!value) {

            return false;
        }

        const error =
            await shell.openPath(value);

        if (error) {

            throw new Error(error);
        }

        return true;
    }
);

ipcMain.handle(
    "desktop:show-item-in-folder",
    (_event, targetPath) => {

        const value =
            String(targetPath || "").trim();

        if (!value) {

            return false;
        }

        shell.showItemInFolder(value);
        return true;
    }
);

ipcMain.handle(
    "desktop:remote-input",
    (_event, payload) => {

        if (
            !mainWindow
            ||
            mainWindow.isDestroyed()
        ) {

            return false;
        }

        const event =
            payload &&
            typeof payload === "object"
                ? payload
                : null;

        if (!event || !event.type) {

            return false;
        }

        mainWindow.focus();

        mainWindow.webContents.focus();

        mainWindow.webContents.sendInputEvent(event);

        return true;
    }
);

ipcMain.handle(
    "desktop:remote-insert-text",
    (_event, text) => {

        if (
            !mainWindow
            ||
            mainWindow.isDestroyed()
        ) {

            return false;
        }

        mainWindow.focus();

        mainWindow.webContents.focus();

        mainWindow.webContents.insertText(
            String(text || "")
        );

        return true;
    }
);

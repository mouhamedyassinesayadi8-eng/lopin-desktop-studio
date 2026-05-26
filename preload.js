const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("lopinDesktop", {
    getLoginContext: () => ipcRenderer.invoke("desktop:get-login-context"),
    getAppContext: () => ipcRenderer.invoke("desktop:get-app-context"),
    showMainWindow: () => ipcRenderer.invoke("desktop:show-main"),
    returnToLogin: (message) => ipcRenderer.invoke("desktop:return-to-login", message),
    openExternal: (url) => ipcRenderer.invoke("desktop:open-external", url),
    pickPatchVideo: () => ipcRenderer.invoke("desktop:pick-patch-video"),
    pickExportFolder: () => ipcRenderer.invoke("desktop:pick-export-folder"),
    run120FpsPatch: (payload) => ipcRenderer.invoke("desktop:run-120fps-patch", payload),
    openPath: (targetPath) => ipcRenderer.invoke("desktop:open-path", targetPath),
    showItemInFolder: (targetPath) => ipcRenderer.invoke("desktop:show-item-in-folder", targetPath),
    sendRemoteInput: (payload) => ipcRenderer.invoke("desktop:remote-input", payload),
    insertRemoteText: (text) => ipcRenderer.invoke("desktop:remote-insert-text", text),
    onLoginMessage: (callback) => {
        if (typeof callback !== "function") {
            return;
        }

        ipcRenderer.removeAllListeners("desktop:login-message");
        ipcRenderer.on("desktop:login-message", (_event, message) => callback(message));
    }
});

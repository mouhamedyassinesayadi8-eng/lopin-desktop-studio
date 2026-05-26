(function () {
    if (window.__lopinPageBridgeReady) {
        return;
    }

    window.__lopinPageBridgeReady = true;

    function sendResult(result) {
        window.dispatchEvent(new CustomEvent('lopin-activation-result', {
            detail: JSON.stringify(result)
        }));
    }

    window.addEventListener('lopin-request-activate', () => {
        if (typeof window._hijackTikTokBlob !== 'function') {
            sendResult({
                status: 'loading',
                message: 'LOPIN METHOD LOADING...'
            });
            return;
        }

        try {
            sendResult(window._hijackTikTokBlob() || {
                status: 'success',
                message: 'LOPIN UPLOAD METHOD ACTIVATED'
            });
        } catch (error) {
            sendResult({
                status: 'error',
                message: `LOPIN METHOD ERROR: ${error.message}`
            });
        }
    });

    window.addEventListener('lopin-request-deactivate', () => {
        if (typeof window._restoreTikTokBlob !== 'function') {
            sendResult({
                status: 'error',
                message: 'LOPIN METHOD COULD NOT BE RESTORED.'
            });
            return;
        }

        try {
            sendResult(window._restoreTikTokBlob() || {
                status: 'success',
                message: 'LOPIN METHOD RESTORED'
            });
        } catch (error) {
            sendResult({
                status: 'error',
                message: `LOPIN RESTORE ERROR: ${error.message}`
            });
        }
    });
})();

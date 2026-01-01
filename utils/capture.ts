
/**
 * CAPTURE UTILITY MODULE
 * Wraps html2canvas functionality to provide clean interface for UI components.
 */

// Declare global html2canvas since it is loaded via script tag in index.html
declare global {
    interface Window {
        html2canvas: (element: HTMLElement, options?: any) => Promise<HTMLCanvasElement>;
    }
}

export const captureStage = async (targetId: string = 'stage'): Promise<string | null> => {
    try {
        const element = document.getElementById(targetId);
        if (!element) {
            console.error("Capture Target Not Found:", targetId);
            return null;
        }

        // Configuration for best results
        const options = {
            useCORS: true, // Allow cross-origin images
            backgroundColor: null, // Transparent background if possible, or let CSS handle it
            logging: false,
            scale: 2, // High resolution
            ignoreElements: (el: Element) => {
                // Ignore UI overlays during capture if they are inside the target
                // For 'stage', usually modals are outside, but toolbars might be inside or overlapping
                return el.classList.contains('map-toolbar') || el.classList.contains('hint-bar') || el.classList.contains('context-menu');
            }
        };

        if (typeof window.html2canvas !== 'function') {
            throw new Error("html2canvas library not loaded.");
        }

        const canvas = await window.html2canvas(element, options);
        return canvas.toDataURL("image/png");
    } catch (e) {
        console.error("Capture Failed:", e);
        return null;
    }
};

export const downloadImage = (dataUrl: string, filename: string = 'capture.png') => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
};

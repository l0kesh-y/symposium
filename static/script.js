const defaultPrograms = {
    python: `print("Hello World")`,
    javascript: `console.log("Hello World");`,
    java: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello World");
    }
}`,
    c: `#include <stdio.h>

int main() {
    printf("Hello World\\n");
    return 0;
}`,
    cpp: `#include <iostream>

int main() {
    std::cout << "Hello World" << std::endl;
    return 0;
}`
};

const state = {
    proctoring: true,
    violations: 0,
    locked: false,
    fullscreenRequested: false
};

const elements = {};

document.addEventListener("DOMContentLoaded", () => {
    elements.language = document.getElementById("language");
    elements.codeEditor = document.getElementById("codeEditor");
    elements.inputEditor = document.getElementById("inputEditor");
    elements.output = document.getElementById("output");
    elements.loading = document.getElementById("loading");
    elements.runBtn = document.getElementById("runBtn");
    elements.focusStatus = document.getElementById("focusStatus");
    elements.violationCount = document.getElementById("violationCount");
    elements.lockOverlay = document.getElementById("lockOverlay");
    elements.lockReason = document.getElementById("lockReason");

    elements.focusStatus.textContent = "Focus: On";

    changeLanguage();
    elements.language.addEventListener("change", changeLanguage);

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("fullscreenchange", handleFullscreenChange);

    document.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            executeCode();
        }
    });

    elements.codeEditor.addEventListener("keydown", (e) => {
        if (e.key === "Tab") {
            e.preventDefault();
            const start = elements.codeEditor.selectionStart;
            const end = elements.codeEditor.selectionEnd;
            const value = elements.codeEditor.value;
            elements.codeEditor.value = value.substring(0, start) + "    " + value.substring(end);
            elements.codeEditor.selectionStart = elements.codeEditor.selectionEnd = start + 4;
        }
    });

    const blockClipboard = (e) => {
        e.preventDefault();
        showNotice("Copy, cut, paste, and drop are disabled in the editor.");
    };

    elements.codeEditor.addEventListener("paste", blockClipboard);
    elements.codeEditor.addEventListener("copy", blockClipboard);
    elements.codeEditor.addEventListener("cut", blockClipboard);
    elements.codeEditor.addEventListener("drop", blockClipboard);
    elements.codeEditor.addEventListener("contextmenu", (e) => e.preventDefault());

    document.addEventListener("click", () => {
        if (!state.fullscreenRequested) {
            state.fullscreenRequested = true;
            requestFullscreen();
        }
    }, { once: true });
});

function changeLanguage() {
    const lang = elements.language.value;
    elements.codeEditor.value = defaultPrograms[lang] || "";
    clearOutput();
}

function handleVisibilityChange() {
    if (!state.proctoring) return;
    if (document.hidden) {
        registerViolation("Tab switch detected. Session locked.");
    }
}

function handleBlur() {
    if (!state.proctoring) return;
    registerViolation("Focus lost. Session locked.");
}

function handleFullscreenChange() {
    if (!state.proctoring) return;
    if (!document.fullscreenElement) {
        registerViolation("Fullscreen exited. Session locked.");
    }
}

function registerViolation(reason) {
    if (state.locked) return;
    state.violations += 1;
    elements.violationCount.textContent = `Violations: ${state.violations}`;
    lockSession(reason);
}

function lockSession(reason) {
    state.locked = true;
    elements.runBtn.disabled = true;
    elements.lockReason.textContent = reason;
    elements.lockOverlay.style.display = "grid";
}

function hideLockOverlay() {
    elements.lockOverlay.style.display = "none";
}

function resetSession() {
    state.locked = false;
    elements.runBtn.disabled = false;
    hideLockOverlay();
    requestFullscreen();
}

function requestFullscreen() {
    const elem = document.documentElement;
    if (elem.requestFullscreen) {
        elem.requestFullscreen();
    }
}

function showNotice(message) {
    elements.output.textContent = message;
    elements.output.style.color = "#f97316";
}

async function executeCode() {
    if (state.proctoring) {
        if (document.hidden || !document.hasFocus()) {
            registerViolation("Attempted to run while not focused.");
            return;
        }
        if (state.locked) {
            elements.output.textContent = "Session locked. Reset to continue.";
            elements.output.style.color = "#f97316";
            return;
        }
    }

    const code = elements.codeEditor.value.trim();
    const language = elements.language.value;
    const input = elements.inputEditor.value;

    if (!code) {
        elements.output.textContent = "Error: Please write some code first.";
        elements.output.style.color = "#f97316";
        return;
    }

    try {
        elements.runBtn.disabled = true;
        elements.output.style.display = "none";
        elements.loading.style.display = "flex";

        const response = await fetch("/compile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code, language, input })
        });

        const data = await response.json();
        elements.loading.style.display = "none";
        elements.output.style.display = "block";

        if (data.output) {
            const isError = data.isError === true;
            elements.output.textContent = data.output;
            elements.output.style.color = isError ? "#f97316" : "#a7f3d0";
        } else {
            elements.output.textContent = "No output received.";
            elements.output.style.color = "#f3f6ff";
        }
    } catch (error) {
        elements.loading.style.display = "none";
        elements.output.style.display = "block";
        elements.output.textContent = `Network Error: ${error.message}`;
        elements.output.style.color = "#f97316";
    } finally {
        if (!state.locked) {
            elements.runBtn.disabled = false;
        }
    }
}

function clearOutput() {
    elements.output.textContent = "Ready to execute code...";
    elements.output.style.color = "#a7f3d0";
}

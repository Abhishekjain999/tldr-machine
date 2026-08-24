import * as pdfjsLib from "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.5.136/pdf.min.mjs";

pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.5.136/pdf.worker.min.mjs";

const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");
const filePreview = document.getElementById("filePreview");
const fileName = document.getElementById("fileName");
const fileSize = document.getElementById("fileSize");
const removeFile = document.getElementById("removeFile");
const textInput = document.getElementById("textInput");
const runBtn = document.getElementById("runBtn");
const loading = document.getElementById("loading");
const errorBox = document.getElementById("errorBox");
const result = document.getElementById("result");
const summaryText = document.getElementById("summaryText");
const originalWords = document.getElementById("originalWords");
const summaryWords = document.getElementById("summaryWords");
const reduction = document.getElementById("reduction");
const copyBtn = document.getElementById("copyBtn");
const downloadBtn = document.getElementById("downloadBtn");
const startOverBtn = document.getElementById("startOverBtn");

let selectedFile = null;
let selectedStyle = "short";
let lastSummary = "";

document.querySelectorAll(".mode").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".mode").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    selectedStyle = btn.dataset.style;
  });
});

dropZone.addEventListener("click", () => fileInput.click());
dropZone.addEventListener("keydown", e => {
  if (e.key === "Enter" || e.key === " ") fileInput.click();
});
fileInput.addEventListener("change", e => {
  if (e.target.files[0]) setFile(e.target.files[0]);
});

["dragenter", "dragover"].forEach(eventName => {
  dropZone.addEventListener(eventName, e => {
    e.preventDefault();
    dropZone.classList.add("dragging");
  });
});
["dragleave", "drop"].forEach(eventName => {
  dropZone.addEventListener(eventName, e => {
    e.preventDefault();
    dropZone.classList.remove("dragging");
  });
});
dropZone.addEventListener("drop", e => {
  const file = e.dataTransfer.files[0];
  if (file) setFile(file);
});

removeFile.addEventListener("click", () => {
  selectedFile = null;
  fileInput.value = "";
  filePreview.classList.add("hidden");
});

function setFile(file) {
  const allowed = [".txt", ".md", ".pdf", ".docx"];
  const lower = file.name.toLowerCase();
  if (!allowed.some(ext => lower.endsWith(ext))) {
    showError("That file type isn't supported. Use .txt, .md, .pdf or .docx.");
    return;
  }

  selectedFile = file;
  fileName.textContent = file.name;
  fileSize.textContent = formatBytes(file.size);
  filePreview.classList.remove("hidden");
  hideError();
}

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i ? 1 : 0)} ${units[i]}`;
}

async function extractFileText(file) {
  const lower = file.name.toLowerCase();

  if (lower.endsWith(".txt") || lower.endsWith(".md")) {
    return await file.text();
  }

  if (lower.endsWith(".docx")) {
    if (!window.mammoth) throw new Error("DOCX parser did not load. Refresh the page and try again.");
    const buffer = await file.arrayBuffer();
    const result = await window.mammoth.extractRawText({ arrayBuffer: buffer });
    return result.value;
  }

  if (lower.endsWith(".pdf")) {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      pages.push(content.items.map(item => item.str).join(" "));
    }
    return pages.join("\n\n");
  }

  throw new Error("Unsupported file type.");
}

runBtn.addEventListener("click", summarize);

async function summarize() {
  hideError();
  result.classList.add("hidden");

  try {
    let text = textInput.value.trim();

    if (!text && selectedFile) {
      text = (await extractFileText(selectedFile)).trim();
    }

    if (!text) {
      showError("give me something to summarize first 😭");
      return;
    }

    // Prevent accidentally sending an enormous browser payload.
    // Increase this only if your chosen model/account supports larger contexts.
    const maxChars = 120000;
    if (text.length > maxChars) {
      text = text.slice(0, maxChars);
      showError("This document is very large, so only the first ~120k characters will be summarized.");
    }

    setLoading(true);

    const response = await fetch("/api/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, style: selectedStyle })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "The summarizer failed.");
    }

    lastSummary = data.summary || "";
    summaryText.textContent = lastSummary;

    originalWords.textContent = `${data.originalWordCount.toLocaleString()} words`;
    summaryWords.textContent = `${data.summaryWordCount.toLocaleString()} words`;
    reduction.textContent = `${data.reduction}%`;

    result.classList.remove("hidden");
    result.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    showError(err.message || "Something went wrong.");
  } finally {
    setLoading(false);
  }
}

function setLoading(on) {
  loading.classList.toggle("hidden", !on);
  runBtn.disabled = on;
  runBtn.innerHTML = on ? "working... <span>◌</span>" : 'run it <span>✦</span>';
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
}

function hideError() {
  errorBox.classList.add("hidden");
  errorBox.textContent = "";
}

copyBtn.addEventListener("click", async () => {
  if (!lastSummary) return;
  await navigator.clipboard.writeText(lastSummary);
  const old = copyBtn.textContent;
  copyBtn.textContent = "copied ✓";
  setTimeout(() => copyBtn.textContent = old, 1400);
});

downloadBtn.addEventListener("click", () => {
  if (!lastSummary) return;
  const blob = new Blob([lastSummary], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "tldr-summary.txt";
  a.click();
  URL.revokeObjectURL(url);
});

startOverBtn.addEventListener("click", () => {
  textInput.value = "";
  selectedFile = null;
  fileInput.value = "";
  filePreview.classList.add("hidden");
  result.classList.add("hidden");
  hideError();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

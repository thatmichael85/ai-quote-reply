// Minimal stand-ins for browser clipboard classes jsdom does not provide.
export class FakeDataTransfer {
  constructor() { this.store = {}; }
  setData(type, v) { this.store[type] = v; }
  getData(type) { return this.store[type] ?? ""; }
}
export class FakeClipboardEvent extends Event {
  constructor(type, init = {}) { super(type, init); this.clipboardData = init.clipboardData ?? null; }
}

// Emulates how a ProseMirror editor applies a pasted run of <p> elements at the end of the doc:
// a non-collapsed selection is replaced, the first pasted paragraph joins the paragraph the caret
// is in, the rest are appended, and the caret ends up after the pasted text.
export function emulateEditorPaste(el) {
  const seen = [];
  el.addEventListener("paste", (e) => {
    const html = e.clipboardData.getData("text/html");
    seen.push({ html, plain: e.clipboardData.getData("text/plain") });
    e.preventDefault();
    const sel = document.getSelection();
    if (sel.rangeCount && !sel.isCollapsed) el.innerHTML = "<p><br></p>";
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    const pasted = [...tmp.querySelectorAll("p")].map((p) => p.textContent);
    const last = el.lastElementChild;
    last.querySelector("br")?.remove();
    last.textContent += pasted[0];
    for (const t of pasted.slice(1)) {
      const p = document.createElement("p");
      p.textContent = t;
      el.appendChild(p);
    }
    const range = document.createRange();
    range.selectNodeContents(el.lastElementChild);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  });
  return seen;
}

// In-memory stand-in for chrome.storage.local + chrome.storage.onChanged shared across extension pages and tabs.
export function createFakeChromeStorage(initial = {}) {
  const data = structuredClone(initial);
  const listeners = new Set();

  return {
    data,
    listeners,
    chrome: {
      runtime: { id: "test-extension-id" },
      storage: {
        local: {
          async get(key) {
            if (key == null) return structuredClone(data);
            if (typeof key === "string") {
              return key in data ? { [key]: structuredClone(data[key]) } : {};
            }
            const out = {};
            for (const k of key) if (k in data) out[k] = structuredClone(data[k]);
            return out;
          },
          async set(items) {
            const changes = {};
            for (const [k, v] of Object.entries(items)) {
              const change = { newValue: structuredClone(v) };
              if (k in data) change.oldValue = structuredClone(data[k]);
              data[k] = structuredClone(v);
              changes[k] = change;
            }
            for (const fn of [...listeners]) fn(structuredClone(changes), "local");
          },
          async clear() {
            const changes = {};
            for (const k of Object.keys(data)) {
              changes[k] = { oldValue: structuredClone(data[k]) };
              delete data[k];
            }
            if (Object.keys(changes).length) {
              for (const fn of [...listeners]) fn(structuredClone(changes), "local");
            }
          },
        },
        onChanged: {
          addListener(fn) {
            listeners.add(fn);
          },
          removeListener(fn) {
            listeners.delete(fn);
          },
        },
      },
    },
  };
}


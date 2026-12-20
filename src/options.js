"use strict";
// Options page controller for managing quick replies (spec 005-R6..R10).
(() => {
  const QB = (globalThis.QuoteBar ??= {});

  let customCounter = 0;
  function createCustomId(existingIds) {
    let candidate = "";
    do {
      customCounter += 1;
      const rand = Math.random().toString(36).slice(2, 8);
      candidate = `custom-${Date.now().toString(36)}-${customCounter}-${rand}`;
    } while (existingIds.has(candidate));
    return candidate;
  }

  QB.initOptionsPage = async (doc = document, chromeApi = globalThis.chrome) => {
    const app = doc.getElementById("options-app");
    if (!app) return null;

    const form = doc.getElementById("options-form");
    const groupsContainer = doc.getElementById("groups-container");
    const addBtn = doc.getElementById("add-reply-btn");
    const resetBtn = doc.getElementById("reset-btn");
    const resetConfirm = doc.getElementById("reset-confirm");
    const confirmResetBtn = doc.getElementById("confirm-reset-btn");
    const cancelResetBtn = doc.getElementById("cancel-reset-btn");
    const errorSummary = doc.getElementById("error-summary");
    const saveStatus = doc.getElementById("save-status");

    let draft = QB.orderByGroup(await QB.loadQuickReplies(chromeApi));
    let dirty = false;
    let lastErrors = [];

    function setStatus(text, kind = "") {
      saveStatus.textContent = text;
      saveStatus.className = kind ? `save-status ${kind}` : "save-status";
    }

    function markDirty() {
      dirty = true;
      setStatus("Unsaved changes");
    }

    function renderErrors(errors) {
      lastErrors = errors;
      if (!errors.length) {
        errorSummary.hidden = true;
        errorSummary.replaceChildren();
        return;
      }
      errorSummary.replaceChildren();
      const title = doc.createElement("strong");
      title.textContent = "Please fix the following before saving:";
      const ul = doc.createElement("ul");
      for (const err of errors) {
        const li = doc.createElement("li");
        li.textContent = err.message;
        ul.appendChild(li);
      }
      errorSummary.append(title, ul);
      errorSummary.hidden = false;
    }

    function fieldErrorFor(actionId, index, field) {
      return (
        lastErrors.find(
          (e) => e.field === field && ((actionId && e.id === actionId) || e.index === index),
        ) ?? null
      );
    }

    function updatePreview(card, action) {
      const pre = card.querySelector("[data-preview]");
      const spaceBadge = card.querySelector("[data-trailing-space]");
      if (pre) {
        pre.textContent = QB.buildBlock({ text: action.text }, "Selected conversation snippet");
      }
      if (spaceBadge) {
        spaceBadge.hidden = !/[ \t]$/.test(action.text);
      }
    }

    function render(focusTarget = null) {
      draft = QB.orderByGroup(draft);
      groupsContainer.replaceChildren();

      let flatIndex = 0;
      for (const groupKey of QB.GROUPS) {
        const items = draft.filter((a) => a.group === groupKey);
        if (items.length === 0 && groupKey !== "custom") continue;

        const section = doc.createElement("section");
        section.className = "group-section";
        section.dataset.group = groupKey;
        section.setAttribute("aria-label", `${QB.GROUP_LABELS[groupKey]} group`);

        const header = doc.createElement("div");
        header.className = "group-header";
        const h2 = doc.createElement("h2");
        h2.className = "group-title";
        h2.textContent = `${QB.GROUP_LABELS[groupKey]} (${items.length})`;
        header.appendChild(h2);
        section.appendChild(header);

        if (items.length === 0) {
          const empty = doc.createElement("p");
          empty.className = "empty-group";
          empty.textContent = 'No custom quick replies yet. Click "+ Add quick reply" to create one.';
          section.appendChild(empty);
          groupsContainer.appendChild(section);
          continue;
        }

        const listEl = doc.createElement("div");
        listEl.className = "group-items";

        items.forEach((action, posInGroup) => {
          const currentIndex = flatIndex++;
          const uid = `act-${currentIndex}`;

          const card = doc.createElement("div");
          card.className = `action-card${action.hidden ? " is-hidden" : ""}`;
          card.dataset.actionId = action.id;

          // Card toolbar: title/badges + action buttons (Hide/Unhide, Move up/down, Delete)
          const toolbar = doc.createElement("div");
          toolbar.className = "card-toolbar";

          const badges = doc.createElement("div");
          badges.className = "card-badges";
          const titleSpan = doc.createElement("span");
          titleSpan.dataset.cardTitle = "";
          titleSpan.textContent = action.label || "New quick reply";
          badges.appendChild(titleSpan);

          if (action.hidden) {
            const hiddenBadge = doc.createElement("span");
            hiddenBadge.className = "badge";
            hiddenBadge.dataset.hiddenBadge = "";
            hiddenBadge.textContent = "Hidden";
            badges.appendChild(hiddenBadge);
          }

          const controls = doc.createElement("div");
          controls.className = "card-controls";

          const toggleBtn = doc.createElement("button");
          toggleBtn.type = "button";
          toggleBtn.className = "btn small";
          toggleBtn.dataset.cmd = "toggle-hidden";
          toggleBtn.textContent = action.hidden ? "Unhide" : "Hide";
          toggleBtn.setAttribute("aria-label", `${action.hidden ? "Unhide" : "Hide"} ${action.label || "quick reply"}`);
          toggleBtn.addEventListener("click", () => {
            action.hidden = !action.hidden;
            markDirty();
            render({ id: action.id, sub: '[data-cmd="toggle-hidden"]' });
          });

          const upBtn = doc.createElement("button");
          upBtn.type = "button";
          upBtn.className = "btn small";
          upBtn.dataset.cmd = "move-up";
          upBtn.textContent = "Move up";
          upBtn.disabled = posInGroup === 0;
          upBtn.setAttribute("aria-label", `Move ${action.label || "quick reply"} up`);
          upBtn.addEventListener("click", () => {
            if (posInGroup === 0) return;
            const prevAction = items[posInGroup - 1];
            const idxA = draft.indexOf(prevAction);
            const idxB = draft.indexOf(action);
            [draft[idxA], draft[idxB]] = [draft[idxB], draft[idxA]];
            markDirty();
            render({ id: action.id, sub: '[data-cmd="move-up"]' });
          });

          const downBtn = doc.createElement("button");
          downBtn.type = "button";
          downBtn.className = "btn small";
          downBtn.dataset.cmd = "move-down";
          downBtn.textContent = "Move down";
          downBtn.disabled = posInGroup === items.length - 1;
          downBtn.setAttribute("aria-label", `Move ${action.label || "quick reply"} down`);
          downBtn.addEventListener("click", () => {
            if (posInGroup >= items.length - 1) return;
            const nextAction = items[posInGroup + 1];
            const idxA = draft.indexOf(action);
            const idxB = draft.indexOf(nextAction);
            [draft[idxA], draft[idxB]] = [draft[idxB], draft[idxA]];
            markDirty();
            render({ id: action.id, sub: '[data-cmd="move-down"]' });
          });

          const delBtn = doc.createElement("button");
          delBtn.type = "button";
          delBtn.className = "btn small";
          delBtn.dataset.cmd = "delete";
          delBtn.textContent = "Delete";
          delBtn.setAttribute("aria-label", `Delete ${action.label || "quick reply"}`);
          delBtn.addEventListener("click", () => {
            draft = draft.filter((a) => a !== action);
            markDirty();
            renderErrors([]);
            render();
          });

          controls.append(toggleBtn, upBtn, downBtn, delBtn);
          toolbar.append(badges, controls);
          card.appendChild(toolbar);

          // Top fields row: Symbol, Label, Shortcut key, Group
          const row = doc.createElement("div");
          row.className = "fields-row";

          // 1. Symbol (glyph)
          const glyphField = doc.createElement("div");
          glyphField.className = "field";
          const glyphLabel = doc.createElement("label");
          glyphLabel.htmlFor = `${uid}-glyph`;
          glyphLabel.textContent = "Symbol";
          const glyphInput = doc.createElement("input");
          glyphInput.type = "text";
          glyphInput.id = `${uid}-glyph`;
          glyphInput.name = `${uid}-glyph`;
          glyphInput.dataset.field = "glyph";
          glyphInput.maxLength = 4;
          glyphInput.value = action.glyph;
          glyphInput.addEventListener("input", () => {
            action.glyph = glyphInput.value;
            markDirty();
          });
          glyphField.append(glyphLabel, glyphInput);

          // 2. Label (required)
          const labelField = doc.createElement("div");
          labelField.className = "field";
          const labelEl = doc.createElement("label");
          labelEl.htmlFor = `${uid}-label`;
          labelEl.textContent = "Label *";
          const labelInput = doc.createElement("input");
          labelInput.type = "text";
          labelInput.id = `${uid}-label`;
          labelInput.name = `${uid}-label`;
          labelInput.dataset.field = "label";
          labelInput.required = true;
          labelInput.value = action.label;
          const labelErr = fieldErrorFor(action.id, currentIndex, "label");
          if (labelErr) {
            labelInput.setAttribute("aria-invalid", "true");
            labelInput.setAttribute("aria-describedby", `${uid}-label-err`);
          }
          labelInput.addEventListener("input", () => {
            action.label = labelInput.value;
            titleSpan.textContent = action.label.trim() || "New quick reply";
            markDirty();
          });
          labelField.append(labelEl, labelInput);
          if (labelErr) {
            const errSpan = doc.createElement("span");
            errSpan.id = `${uid}-label-err`;
            errSpan.className = "field-error";
            errSpan.textContent = labelErr.message;
            labelField.appendChild(errSpan);
          }

          // 3. Shortcut key
          const keyField = doc.createElement("div");
          keyField.className = "field";
          const keyLabel = doc.createElement("label");
          keyLabel.htmlFor = `${uid}-key`;
          keyLabel.textContent = "Shortcut key";
          const keyInput = doc.createElement("input");
          keyInput.type = "text";
          keyInput.id = `${uid}-key`;
          keyInput.name = `${uid}-key`;
          keyInput.dataset.field = "key";
          keyInput.value = action.key ? action.key.toUpperCase() : "";
          const keyErr = fieldErrorFor(action.id, currentIndex, "key");
          if (keyErr) {
            keyInput.setAttribute("aria-invalid", "true");
            keyInput.setAttribute("aria-describedby", `${uid}-key-err`);
          }
          keyInput.addEventListener("input", () => {
            action.key = keyInput.value;
            markDirty();
          });
          keyField.append(keyLabel, keyInput);
          if (keyErr) {
            const errSpan = doc.createElement("span");
            errSpan.id = `${uid}-key-err`;
            errSpan.className = "field-error";
            errSpan.textContent = keyErr.message;
            keyField.appendChild(errSpan);
          }

          // 4. Group
          const groupField = doc.createElement("div");
          groupField.className = "field";
          const groupLabel = doc.createElement("label");
          groupLabel.htmlFor = `${uid}-group`;
          groupLabel.textContent = "Group";
          const groupSelect = doc.createElement("select");
          groupSelect.id = `${uid}-group`;
          groupSelect.name = `${uid}-group`;
          groupSelect.dataset.field = "group";
          for (const g of QB.GROUPS) {
            const opt = doc.createElement("option");
            opt.value = g;
            opt.textContent = QB.GROUP_LABELS[g];
            opt.selected = action.group === g;
            groupSelect.appendChild(opt);
          }
          groupSelect.addEventListener("change", () => {
            action.group = groupSelect.value;
            // Move moved item to the end of its new group cleanly
            draft = draft.filter((a) => a !== action);
            draft.push(action);
            markDirty();
            render({ id: action.id, sub: '[data-field="group"]' });
          });
          groupField.append(groupLabel, groupSelect);

          row.append(glyphField, labelField, keyField, groupField);
          card.appendChild(row);

          // Reply text textarea (multi-line, verbatim)
          const textField = doc.createElement("div");
          textField.className = "field";
          const textLabel = doc.createElement("label");
          textLabel.htmlFor = `${uid}-text`;
          textLabel.textContent = "Reply text (inserted under the quote)";
          const textarea = doc.createElement("textarea");
          textarea.id = `${uid}-text`;
          textarea.name = `${uid}-text`;
          textarea.dataset.field = "text";
          textarea.rows = 2;
          textarea.value = action.text;
          textarea.addEventListener("input", () => {
            action.text = textarea.value;
            updatePreview(card, action);
            markDirty();
          });
          textField.append(textLabel, textarea);
          card.appendChild(textField);

          // Live preview box (005-R10)
          const previewBox = doc.createElement("div");
          previewBox.className = "preview-box";
          const previewHeader = doc.createElement("div");
          previewHeader.className = "preview-header";
          const previewTitle = doc.createElement("span");
          previewTitle.textContent = "Inserted preview";
          const spaceBadge = doc.createElement("span");
          spaceBadge.className = "badge trailing-space";
          spaceBadge.dataset.trailingSpace = "";
          spaceBadge.textContent = "Trailing space preserved";
          previewHeader.append(previewTitle, spaceBadge);
          const pre = doc.createElement("pre");
          pre.className = "preview-pre";
          pre.dataset.preview = "";
          previewBox.append(previewHeader, pre);
          card.appendChild(previewBox);
          updatePreview(card, action);

          listEl.appendChild(card);
        });

        section.appendChild(listEl);
        groupsContainer.appendChild(section);
      }

      if (focusTarget) {
        const card = [...groupsContainer.querySelectorAll(".action-card")].find(
          (c) => c.dataset.actionId === focusTarget.id,
        );
        card?.querySelector(focusTarget.sub)?.focus();
      }
    }

    addBtn.addEventListener("click", () => {
      const ids = new Set(draft.map((a) => a.id));
      const newAction = {
        id: createCustomId(ids),
        label: "",
        glyph: "",
        key: "",
        text: "",
        group: "custom",
        hidden: false,
      };
      draft.push(newAction);
      markDirty();
      render({ id: newAction.id, sub: '[data-field="label"]' });
    });

    resetBtn.addEventListener("click", () => {
      resetConfirm.hidden = false;
      confirmResetBtn.focus();
    });

    cancelResetBtn.addEventListener("click", () => {
      resetConfirm.hidden = true;
      resetBtn.focus();
    });

    confirmResetBtn.addEventListener("click", async () => {
      const res = await QB.resetQuickReplies(chromeApi);
      resetConfirm.hidden = true;
      if (!res.ok) {
        renderErrors(res.errors);
        return;
      }
      draft = res.actions;
      dirty = false;
      renderErrors([]);
      render();
      setStatus("Reset to defaults — Saved", "saved");
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const res = await QB.saveQuickReplies(draft, chromeApi);
      if (!res.ok) {
        renderErrors(res.errors);
        render();
        setStatus("Fix validation errors to save");
        return;
      }
      draft = res.actions;
      dirty = false;
      renderErrors([]);
      render();
      setStatus("Saved", "saved");
    });

    const unsub = QB.subscribeQuickReplies((externalActions) => {
      if (!dirty) {
        draft = QB.orderByGroup(externalActions);
        renderErrors([]);
        render();
      }
    }, chromeApi);

    render();

    return {
      getDraft: () => draft.map((a) => ({ ...a })),
      destroy: () => unsub(),
    };
  };

  if (typeof document !== "undefined" && document.getElementById("options-app")) {
    QB.initOptionsPage(document, globalThis.chrome);
  }
})();

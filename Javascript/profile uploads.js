document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  /* 1. Upload Elements */
  const trigger = document.querySelector("#upload-trigger");
  const fileInput = document.querySelector("#video-upload");
  const dialog = document.querySelector("#upload-dialog");
  const preview = document.querySelector("#upload-preview");
  const filename = document.querySelector("#upload-filename");
  const content = dialog?.querySelector(".upload-dialog__content");

  if (!trigger || !fileInput || !dialog || !content) return;

  let selectedFile = null;
  let objectUrl = null;

  /* 2. Upload Form */
  let titleInput = document.querySelector("#upload-title");
  if (!titleInput) {
    titleInput = document.createElement("input");
    titleInput.id = "upload-title";
    titleInput.type = "text";
    titleInput.placeholder = "Give your video a title";
    titleInput.maxLength = 100;
    titleInput.setAttribute("aria-label", "Video title");
    titleInput.style.width = "100%";
    titleInput.style.margin = "12px 0";
    content.insertBefore(titleInput, preview || filename);
  }

  let saveButton = document.querySelector("#save-upload-btn");
  if (!saveButton) {
    saveButton = document.createElement("button");
    saveButton.id = "save-upload-btn";
    saveButton.type = "button";
    saveButton.textContent = "Save to My Uploads";
    saveButton.disabled = true;
    const actions = content.querySelector(".upload-dialog__actions");
    content.insertBefore(saveButton, actions || null);
  }

  trigger.addEventListener("click", () => fileInput.click());

  /* 3. File Selection */
  fileInput.addEventListener("change", () => {
    selectedFile = fileInput.files?.[0] || null;
    saveButton.disabled = !selectedFile;

    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;

    if (!selectedFile) return;

    if (!titleInput.value.trim()) {
      titleInput.value = selectedFile.name.replace(/\.[^.]+$/, "");
    }

    objectUrl = URL.createObjectURL(selectedFile);
    if (preview) {
      preview.src = objectUrl;
      preview.hidden = false;
    }
    if (filename) filename.textContent = selectedFile.name;
  });

  /* 4. Save Upload */
  saveButton.addEventListener("click", async () => {
    if (!selectedFile) {
      alert("Choose a video first.");
      return;
    }

    const title = titleInput.value.trim();
    if (!title) {
      alert("Please add a title for your video.");
      titleInput.focus();
      return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    try {
      const db = await KpakoData.openUploadsDB();

      await new Promise((resolve, reject) => {
        const transaction = db.transaction("uploads", "readwrite");
        const store = transaction.objectStore("uploads");

        store.put({
          id: "upload_" + Date.now(),
          title,
          fileName: selectedFile.name,
          fileType: selectedFile.type,
          fileSize: selectedFile.size,
          blob: selectedFile,
          kind: "video",
          createdAt: new Date().toISOString()
        });

        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
      });

      db.close();
      alert("Your video has been added to My Uploads on this browser.");
      dialog.close();
      fileInput.value = "";
      selectedFile = null;
      titleInput.value = "";
      saveButton.textContent = "Save to My Uploads";

      if (preview) {
        preview.pause();
        preview.removeAttribute("src");
        preview.load();
        preview.hidden = true;
      }
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    } catch (error) {
      console.error(error);
      alert("The video could not be saved. Try a smaller file or another browser.");
      saveButton.disabled = false;
      saveButton.textContent = "Save to My Uploads";
    }
  });

  /* 5. Cleanup */
  dialog.addEventListener("close", () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
    selectedFile = null;
    saveButton.disabled = true;
    saveButton.textContent = "Save to My Uploads";
  });
});

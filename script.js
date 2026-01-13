/*
/* =========================
   DOM HELPERS
========================= */
document.execCommand('defaultParagraphSeparator', false, 'div');
function $(selector) {
  return document.querySelector(selector);
}
function $$(selector) {
  return document.querySelectorAll(selector);
}

function resetEditorVerticalPosition() {
  setEditorVerticalPosition("top");
}

function updateEditorPlaceholder(editorEl) {
  if (editorEl.textContent.trim() === "") {
    editorEl.classList.add("empty");
  } else {
    editorEl.classList.remove("empty");
  }
}



/* =========================
   UTIL
========================= */
function generateUniqueId() {
  return `note_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}


// Find item in nested structure
function findItemById(items, id) {
  for (let item of items) {
    if (item.id === id) return item;
    if (item.type === "folder" && item.children && item.children.length) {
      const found = findItemById(item.children, id);
      if (found) return found;
    }
  }
  return null;
}

// Delete item recursively (nested safe)
function deleteItemById(items, id) {
  return items.filter(item => {
    if (item.id === id) return false; // remove this item
    if (item.type === "folder" && item.children && item.children.length) {
      item.children = deleteItemById(item.children, id);
    }
    return true;
  });
}

/* =========================
   DOM ELEMENTS
========================= */

const sideBarList = $(".notes-list");
const editor = $(".editor");
const createNewItem = $$(".hdr-btn");
const overlay = $(".modal-overlay");
const modal = $(".edit-modal");
const titleBox = $(".modal-title");
const tagBox = $(".modal-tag");
const saveBtn = $(".save-btn");
const cancleBtn = $(".cancel-btn");
const ulBtn = $(".ul-btn");
const archiveHeader = document.querySelector(".archive-header");
const archiveList = document.querySelector(".archive-list");

/* =========================
   STATE
========================= */
let notes = loadStorage();
let currentNoteId = null;
let currentFolderId = null;

/* =========================
   INIT
========================= */
renderSIDEBARUI();
updateEditorPlaceholder(editor);

/* =========================
   CREATE serc indeex
========================= */
function filterNotesByIds(notesArr, idSet) {
  const result = [];

  notesArr.forEach(item => {
    if (item.type === "folder") {
      const children = filterNotesByIds(item.children || [], idSet);

      if (children.length > 0) {
        result.push({
          ...item,
          children
        });
      }
    } else {
      if (idSet.has(item.id)) {
        result.push(item);
      }
    }
  });

  return result;
}

function renderSIDEBARUI_CUSTOM(data) {
  sideBarList.innerHTML = "";

  let html = "";
  data.forEach(item => {
    html += renderItem(item);
  });

  sideBarList.innerHTML = html;

  attachEditButtons();
}

function createIndex(notesArr) {
  const parser = new DOMParser();
  const arr = []
  notesArr.forEach(note => {
    if (note.type !== "folder") {
      const texts = parser.parseFromString(note.content, "text/html").body.textContent.length > 0 ? parser.parseFromString(note.content, "text/html").body.textContent.trim().toLowerCase() : "";
      let obj = {
        id: note.id,
        type: note.type,
        folderId: "",
        titleText: note.title.toLowerCase(),
        tagText: note.tag.toLowerCase(),
        bodyText: texts,
        combinedText: `${note.type.trim().toLowerCase()}${note.tag.trim().toLowerCase()}${texts}${note.title.trim().toLowerCase()}`
      };
      arr.push(obj);
    } else if (note.type === "folder") {
      const childArr = createIndex(note.children);
      arr.push(...childArr);
    }
  });
  return arr;
}

function searchNotes(query, index) {
  query = query.trim().toLowerCase(); // lowercase করে match করা সহজ হবে

  if (!query) return []; // যদি search খালি থাকে, খালি array return
  console.log(index);
  return index.filter(item => item.combinedText.includes(query));
}

let searchIndex = createIndex(notes);

$(".search-box input").addEventListener("input", (e) => {
  const query = e.currentTarget.value.toLowerCase().trim();

  // 🔄 search clear → full sidebar
  if (query.length < 2) {
    renderSIDEBARUI();
    return;
  }

  // 🔍 search
  const results = searchNotes(query, searchIndex);

  // matched ids
  const idSet = new Set(results.map(r => r.id));

  // filtered tree
  const filteredNotes = filterNotesByIds(notes, idSet);

  // render only matched
  renderSIDEBARUI_CUSTOM(filteredNotes);
});


/* =========================
   CREATE NOTE / FOLDER / FILE
========================= */
createNewItem.forEach(item => {
  item.addEventListener("click", (e) => {
    const type = e.currentTarget.dataset.type;
    if (type === "folder") {
      const folderOBJ = {
        id: generateUniqueId() + "FL",
        type: "folder",
        title: "New folder",
        children: [],
        pinned: false,
        archived: false,
      };
      currentFolderId = folderOBJ.id;
      notes.push(folderOBJ);
      editor.innerHTML = "";

      resetEditorVerticalPosition();
    } else if (type === "file") {
      const fileOBJ = {
        id: generateUniqueId() + "f",
        type: "file",
        title: "New file",
        tag: "",
        content: "",
        vAlign: "top",
        history: [],
        pinned: false,
        archived: false,
      };
      if (currentFolderId) {
        const foundCF = findItemById(notes, currentFolderId);
        if (foundCF) {
          foundCF.children.push(fileOBJ);
        } else {
          notes.push(fileOBJ);
        }
      } else {
        notes.push(fileOBJ);
      }
      currentNoteId = fileOBJ.id;
      editor.innerHTML = "";
      resetEditorVerticalPosition();
      updateEditorPlaceholder(editor);
    } else if (type === "note") {
      const newNote = {
        id: generateUniqueId(),
        type: "note",
        title: "New Note",
        tag: "",
        content: "",
        vAlign: "top",
        history: [],
        pinned: false,
        archived: false,
      };
      notes.unshift(newNote);
      currentNoteId = newNote.id;
      editor.innerHTML = "";
      resetEditorVerticalPosition();
      updateEditorPlaceholder(editor);
    }

    saveStorage(notes);
    renderSIDEBARUI();
  });
});

/* =========================
   SIDEBAR CLICK (EVENT DELEGATION)
   Handles folder expand, note select, 3-dot menu, delete
========================= */
sideBarList.addEventListener("click", (e) => {

  // 1️⃣ 3-dot menu toggle
  if (e.target.matches(".note-menu i")) {
    e.stopPropagation();
    $$(".menu-dropdown").forEach(d => d.style.display = "none");
    const dropdown = e.target.nextElementSibling;
    dropdown.style.display = dropdown.style.display === "block" ? "none" : "block";
    return;
  }

  // 2️⃣ Delete button
  if (e.target.classList.contains("dlt-btn")) {
    e.stopPropagation();
    const itemEl = e.target.closest(".note-item, .folder");
    const id = itemEl.dataset.id;

    notes = deleteItemById(notes, id);

    if (currentNoteId === id) currentNoteId = null;
    if (currentFolderId === id) currentFolderId = null;

    saveStorage(notes);
    renderSIDEBARUI();
    attachEditButtons();
    return;
  }

  // 3️⃣ Folder expand / select
  const folderHeader = e.target.closest(".folder-header");
  if (folderHeader) {
    // 2nd proses to save virsion history
    if (currentNoteId) saveVirsionHistory(currentNoteId);
    const folderEl = folderHeader.closest(".folder");
    currentFolderId = folderEl.dataset.id;

    folderEl.classList.toggle("expanded");
    $$(".folder").forEach(f => f.classList.remove("active"));
    $$(".note-item").forEach(n => n.classList.remove("active"));
    folderEl.classList.add("active");

    return;
  }

  // 4️⃣ Note / file select
  const noteItem = e.target.closest(".note-item");
  if (noteItem) {
    // আগের নোটের ভার্সন history সেভ করো
    if (currentNoteId) saveVirsionHistory(currentNoteId);

    // নতুন নোটকে currentNoteId হিসেবে সেট করো
    currentNoteId = noteItem.dataset.id;

    // sidebar এ active ক্লাস হ্যান্ডেল করো
    $$(".folder").forEach(f => f.classList.remove("active"));
    $$(".note-item").forEach(n => n.classList.remove("active"));
    noteItem.classList.add("active");

    const currentItem = findItemById(notes, currentNoteId);

    if (currentItem) {
      // কন্টেন্ট এডিটরে লোড করো

      editor.innerHTML = currentItem.content || "";

      // vertical alignment সেট করো
      if (currentItem.vAlign) setEditorVerticalPosition(currentItem.vAlign);
      else setEditorVerticalPosition("top");

      // placeholder হ্যান্ডেল করো
      updateEditorPlaceholder(editor);
    }

    return;
  }


});

/* =========================
   EDITOR AUTO SAVE
========================= */

/* Version history */
/* =========================
   VERSION CONTROL STATE
========================= */
let historyTimer = null;
const SAVE_DELAY = 3000;

function saveVersionHistoryBYTIME(noteId) {
  if (!noteId) return;
  let note = findItemById(notes, noteId);
  if (!note) return;
  if (!note.history) note.history = [];

  // বর্তমান কন্টেন্ট আর লাস্ট ভার্সনের কন্টেন্ট সেম হলে সেভ করার দরকার নেই
  const lastVersion = note.history[note.history.length - 1];
  if (lastVersion && lastVersion.content === editor.innerHTML) return;

  // ভার্সন পুশ করুন
  note.history.push({
    content: editor.innerHTML,
    timeStamp: new Date().toLocaleTimeString()
  });

  // মেমোরি সেভ করতে সর্বোচ্চ ১০-১৫টি ভার্সন রাখুন
  if (note.history.length > 15) note.history.shift();

  saveStorage(notes);
  console.log("Snapshot Version Saved!");
}
function saveVirsionHistory(noteId) {
  if (!noteId) return;
  let note = findItemById(notes, noteId);
  if (!note) return;
  if (!note.history) note.history = [];

  note.history.push({ content: note.content, timeStamp: Date.now() });
}
function getLastVersionLength(noteId) {
  const note = findItemById(notes, noteId);
  if (!note || !note.history || note.history.length === 0) return 0;

  return note.history[note.history.length - 1].content.length;
}

editor.addEventListener("input", () => {
  if (!currentNoteId) return;
  // 1st version saving process
  let length = getLastVersionLength(currentNoteId);
  if ((length + 20) <= editor.innerHTML.length) {
    saveVirsionHistory(currentNoteId);
  }
  const note = findItemById(notes, currentNoteId);
  if (!note) return;
  note.content = editor.innerHTML;
  saveStorage(notes);
  //3rd version saving prosecc
  clearTimeout(historyTimer); // ইউজার টাইপ করছে, তাই আগের টাইমার বাতিল
  historyTimer = setTimeout(() => {
    saveVersionHistoryBYTIME(currentNoteId); // ৩ সেকেন্ড লেখা বন্ধ থাকলেই ভার্সন সেভ হবে
  }, SAVE_DELAY);
});



/* =========================
   CLOSE ALL DROPDOWNS
========================= */
document.addEventListener("click", () => {
  $$(".menu-dropdown").forEach(d => (d.style.display = "none"));
});

/* =========================
   RENDER VERSION HISTORY
========================= */
function historyBtnHandler(e) {
  const btn = e.target.closest(".history-btn");
  if (!btn) return;

  e.stopPropagation();
  e.preventDefault();

  // 🔥 এখানে btn ব্যবহার করা জরুরি
  const itemEl = btn.closest(".note-item, .folder");
  if (!itemEl) return;
  console.log("clicked", btn);
  const id = itemEl.dataset.id;
  const dropdown = itemEl.querySelector(".history-dropdown");

  if (dropdown.style.display === "block") {
    dropdown.style.display = "none";
    return;
  }
  console.log("clicked : start");
  // অন্য সব history dropdown বন্ধ
  $$(".history-dropdown").forEach(d => d.style.display = "none");

  const note = findItemById(notes, id);
  console.log(note);
  dropdown.innerHTML = "";

  if (!note || !note.history || note.history.length === 0) {
    dropdown.innerHTML = "<div style='padding:5px'>No history</div>";
  } else {
    note.history.slice().reverse().forEach((version, index) => {
      const div = document.createElement("div");
      div.textContent = `
      Version:${note.history.length - index} 
      Time:${new Date(version.timeStamp).toLocaleTimeString()}`;
      div.style.padding = "2px";
      div.style.cursor = "pointer";
      console.log("clicked middl");
      div.onclick = (ev) => {
        ev.stopPropagation();
        editor.innerHTML = version.content;
        note.content = version.content;
        saveStorage(notes);
        updateEditorPlaceholder(editor);
        dropdown.style.display = "none";
      };

      dropdown.appendChild(div);
    });
  }
  console.log("clicked end");
  dropdown.style.display = "block";
}


/* =========================
   RENDER NOTES/FOLDERS
========================= */

function renderItem(item) {
  if (item.type === "folder") {
    return `
        <div class="folder" data-id="${item.id}" data-type="folder">
          <div class="folder-header">
            <div class="folder-title">
              <i class="fas fa-folder"></i>
              <span>${item.title}</span>
            </div>
              
            <div class="pin-arc-box">
            <button class="pin-btn ${item.pinned ? "pinned" : ""}"><i class="fas fa-thumbtack pin"></i></button>
            <button class="arc-btn"><i class="fas fa-box-archive arc"></i></button>
            </div>
              
            <div class="note-menu">      
              <i class="fas fa-ellipsis-v"></i>
              <div class="menu-dropdown">
                <button class="edit-btn">Edit</button>
                <button class="dlt-btn">Delete</button>
                <button class="history-btn">History</button>
                <div class="history-dropdown history"></div>
              </div>
            </div>
          </div>
          <div class="folder-children">
            ${renderItem(item.children || [])}
          </div>
        </div>
      `;
  } else if (item.type === "file" || item.type === "note") {
    return `
        <div class="note-item" data-id="${item.id}" data-type="${item.type}">
          <div class="note-info">
            <span class="note-title">${item.title}</span>
            <span class="note-tag">${item.tag || ""}</span>
          </div>
          <div class="pin-box">
            <button class="pin-btn ${item.pinned ? "pinned" : ""}"><i class="fas fa-thumbtack pin"></i></button>
            <button class="arc-btn"><i class="fas fa-box-archive arc"></i></button>
          </div>
          

          <div class="note-menu">
            <i class="fas fa-ellipsis-v"></i>
            <div class="menu-dropdown">
              <button class="edit-btn">Edit</button>
              <button class="dlt-btn">Delete</button>
              <button class="history-btn">History</button>
              <div class="history-dropdown history" ></div>
            </div>
          </div>
        </div>
      `;
  }

}

function renderSIDEBARUI() {
  genataretSIDEBAR_HTML();
  attachEditButtons();
  sideBarList.removeEventListener("click", historyBtnHandler);
  // নতুন handler বসাও
  sideBarList.addEventListener("click", historyBtnHandler);
}

/* =========================
   STORAGE
========================= */
function loadStorage() {
  return JSON.parse(localStorage.getItem("notes")) || [{
    id: generateUniqueId(),
    type: "note",          // ✅ এটা খুব জরুরি
    title: "Welcome Note",
    tag: "",
    content: "Start writing your notes here...",
    vAlign: "top",
    history: [],
    pinned: false,
    archived: false
  }
  ];
}
function saveStorage(data) {
  localStorage.setItem("notes", JSON.stringify(data));
}

/* =========================
   EDIT BUTTONS / MODAL
========================= */

function attachEditButtons() {
  $$(".edit-btn").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const itemEl = e.target.closest(".note-item, .folder");
      const id = itemEl.dataset.id;
      const item = findItemById(notes, id);
      if (!item) return;

      titleBox.value = item.title || "";
      tagBox.value = item.tag || "";
      editor.innerHTML = item.content || "";

      modal.classList.add("active");
      overlay.classList.add("active");

      currentNoteId = id;
    });
  });
}

saveBtn.addEventListener("click", () => {
  if (!currentNoteId) return;
  const item = findItemById(notes, currentNoteId);
  if (!item) return;

  item.title = titleBox.value;
  item.tag = tagBox.value;
  item.content = editor.innerHTML;

  item.vAlign = editor.dataset.vAlign || "top";

  saveStorage(notes);
  modal.classList.remove("active");
  overlay.classList.remove("active");

  renderSIDEBARUI();
  attachEditButtons();
});

cancleBtn.addEventListener("click", () => {
  modal.classList.remove("active");
  overlay.classList.remove("active");
});
/* =========================
   Toolbar Action Handle
========================= */
//Step	What it does
// 1	Get selected text
// 2	Get range of selection
// 3	Create new element
// 4	Apply styles (color, size)
// 5	Put selected text inside new element
// 6	Insert new element into DOM at same place
// 7	Clear selection highlight
function applyFormat(tagName, styles = {}) {
  // 1. Get the selected text from the user
  const selection = window.getSelection();
  if (!selection.rangeCount) return; // যদি কোনো selection না থাকে → exit

  // 2. Get the first Range (start-end point of selection)
  const range = selection.getRangeAt(0);
  if (range.collapsed) return; // যদি শুধু cursor থাকে, কোন text select না করা → exit

  // 3. Create the new element (like <strong>, <i>, <u>, <span>)
  const el = document.createElement(tagName);

  // 4. Apply styles (optional)
  // Example: {color: "red", fontSize: "18px"}
  Object.assign(el.style, styles);

  // 5. Wrap the selected text into the new element
  // extractContents() → remove the selected text from DOM and return it
  // appendChild() → put that text inside our new element
  el.appendChild(range.extractContents());

  // 6. Insert the new element at the same position
  range.insertNode(el);

  // 7. Clear the selection (so cursor won't stay highlighted)
  selection.removeAllRanges();
}


function boldBTN() {
  $(".bold-btn").addEventListener("click", () => {
    applyFormat("strong");
  });
}

function italicBTN() {
  $(".italic-btn").addEventListener("click", () => {
    applyFormat("i");
  });
}
function unerlineBTN() {
  $(".underline-btn").addEventListener("click", () => {
    applyFormat("u");
  });
}
function linkBTN() {
  $(".link-btn").addEventListener("click", () => {
    const selection = window.getSelection();
    const url = prompt("Enter link");
    if (!url) return;
    if (!selection.rangeCount) return;

    const range = selection.getRangeAt(0);
    const a = document.createElement("a");
    a.style.color = "rgb(41, 98, 243)";
    a.appendChild(range.extractContents());
    a.href = url;
    a.target = "_blank";
    range.insertNode(a);

    // Remove selection last
    selection.removeAllRanges();
  });
}

function colorBTN() {
  $(".font-color-picker").addEventListener("input", (e) => {
    applyFormat("span", {
      color: e.target.value
    });
  });
}

function fontSizeBTN() {
  $(".font-size-selector").addEventListener("change", (e) => {
    const value = e.target.value; // 
    applyFormat("span", {
      fontSize: value
    });
  });
}


boldBTN();
italicBTN();
unerlineBTN();
fontSizeBTN();
colorBTN();
linkBTN();

function getBlockParent(node) {
  while (node) {
    if (node.nodeType === 1) { // element node
      const display = window.getComputedStyle(node).display;
      if (display === "block" || ["DIV", "P", "LI"].includes(node.tagName)) {
        return node; // nearest block parent
      }
    }
    node = node.parentNode; // move up
  }
  return null;
}

editor.addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (a) {
    window.open(a.href, "_blank"); // open link in new tab
    e.preventDefault();            // stop editor from treating click as text selection
  }
});


////////////////
// =======================
// HELPER: get current line
// =======================
function getCurrentLine() {
  const sel = window.getSelection();
  if (!sel.rangeCount) return editor.firstChild || null;

  let node = sel.anchorNode;
  while (node && node !== editor) {
    if (node.nodeType === 1 && (node.tagName === 'LI' || node.tagName === 'DIV')) return node;
    node = node.parentNode;
  }
  return editor.firstChild || null;
}


/* =========================
   BULLET LIST HANDLER
========================= */
function bulletListBTN() {
  const btn = $(".ul-btn");
  if (!btn) return;

  btn.addEventListener("click", (e) => {
    e.preventDefault();
    editor.focus();
    document.execCommand("insertUnorderedList", false, null);
  });
}

// ফাংশনটি কল করুন
bulletListBTN();
editor.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const selection = window.getSelection();
    if (!selection.rangeCount) return;

    const range = selection.getRangeAt(0);
    let node = range.startContainer;
    if (node.nodeType === 3) node = node.parentElement;

    const listItem = node.closest("li");

    // যদি খালি বুলেট পয়েন্টে ইউজার এন্টার দেয়
    if (listItem && listItem.innerText.trim() === "") {
      e.preventDefault(); // ডিফল্ট আচরণ বন্ধ

      const ul = listItem.parentElement;
      const nextDiv = document.createElement("div");
      nextDiv.innerHTML = "<br>"; // প্লেসহোল্ডার

      // লিস্টের ঠিক পরে নতুন ডিভটি ইনসার্ট করা
      ul.parentNode.insertBefore(nextDiv, ul.nextSibling);

      // খালি লিস্ট আইটেম মুছে ফেলা
      listItem.remove();
      if (ul.children.length === 0) ul.remove();

      // কার্সর নতুন লাইনে পাঠানো
      const newRange = document.createRange();
      newRange.setStart(nextDiv, 0);
      newRange.collapse(true);
      selection.removeAllRanges();
      selection.addRange(newRange);

      editor.focus();
    }
  }
});

function orderedListBTN() {
  const btn = $(".ol-btn");
  if (!btn) return;

  btn.addEventListener("click", (e) => {
    e.preventDefault();
    editor.focus();
    // এটি নাম্বার লিস্ট তৈরি করবে
    document.execCommand("insertOrderedList", false, null);
  });
}

// ফাংশনটি কল করতে ভুলবেন না
orderedListBTN();

editor.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const selection = window.getSelection();
    if (!selection.rangeCount) return;

    const range = selection.getRangeAt(0);
    let node = range.startContainer;
    if (node.nodeType === 3) node = node.parentElement;

    // আমরা চেক করছি কার্সরটি li (লিস্ট আইটেম) এর ভেতরে আছে কি না
    const listItem = node.closest("li");

    if (listItem && listItem.innerText.trim() === "") {
      e.preventDefault();

      // ul অথবা ol যেকোনোটি হতে পারে
      const listParent = listItem.parentElement;

      const nextDiv = document.createElement("div");
      nextDiv.innerHTML = "<br>";

      // লিস্টের বাইরে (নিচে) নতুন লাইন পাঠানো
      listParent.parentNode.insertBefore(nextDiv, listParent.nextSibling);

      listItem.remove();

      // যদি পুরো লিস্ট খালি হয়ে যায় তবে লিস্টটি রিমুভ করা
      if (listParent.children.length === 0) {
        listParent.remove();
      }

      // কার্সর নতুন লাইনে সেট করা
      const newRange = document.createRange();
      newRange.setStart(nextDiv, 0);
      newRange.collapse(true);
      selection.removeAllRanges();
      selection.addRange(newRange);

      editor.focus();
    }
  }
});

function ensureLineBlock(node) {
  if (!node) return null;
  if (node.nodeType === 3) { // text node
    const div = document.createElement("div");
    div.appendChild(node.cloneNode(true));
    node.replaceWith(div);
    return div;
  } else if (node.tagName !== "DIV" && node.tagName !== "LI") {
    const div = document.createElement("div");
    div.appendChild(node.cloneNode(true));
    node.replaceWith(div);
    return div;
  }
  return node; // already block
}



function getCurrentLineSafe() {
  const sel = window.getSelection();
  if (!sel.rangeCount) return editor;

  let node = sel.anchorNode;

  // Jodi node text node hoy, tar parent-ke nite hobe
  if (node.nodeType === 3) node = node.parentNode;

  // Editor-er bhetore thaka nearest block element (DIV/LI) khunji
  while (node && node !== editor) {
    if (node.tagName === "DIV" || node.tagName === "LI") return node;
    node = node.parentNode;
  }

  // Jodi kono DIV na pawa jay (mane plain text-e cursor ache), tobe selection node-ta-i return koro
  return sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentNode : sel.anchorNode;
}

function applyAlignment(type) {
  const selection = window.getSelection();
  if (!selection.rangeCount) return;

  let line = getCurrentLineSafe();

  // Jodi line editor-er sorasori bhetore thake ebong seta DIV ba LI na hoy
  if (line === editor || (line.parentNode !== editor && line.tagName !== "LI")) {
    // Current text-ke DIV-e wrap kora
    document.execCommand('formatBlock', false, 'div');
    // Abar line-ta dhorun karon formatBlock-er por element change hoyeche
    line = getCurrentLineSafe();
  }

  if (line && line !== editor) {
    line.style.textAlign = type;
  }
}

function setEditorVerticalPosition(position, flag = "") {
  editor.style.display = "flex";
  editor.style.width = "100%";

  if (flag === "h") {
    editor.style.flexDirection = "row";

    if (position === "left") editor.style.justifyContent = "flex-start"; // left
    else if (position === "center") editor.style.justifyContent = "center"; // center
    else if (position === "right") editor.style.justifyContent = "flex-end"; // right

  } else {
    editor.style.flexDirection = "column";

    if (position === "top") editor.style.justifyContent = "flex-start"; // top
    else if (position === "center") editor.style.justifyContent = "center"; // middle
    else if (position === "bottom") editor.style.justifyContent = "flex-end"; // bottom
  }

  // last state মনে রাখা
  editor.dataset.vAlign = position;
}



$(".align-left").addEventListener("click", () => applyAlignment("left"));
$(".align-center").addEventListener("click", () => applyAlignment("center"));
$(".align-right").addEventListener("click", () => applyAlignment("right"));

$(".align-top").addEventListener("click", () => {
  setEditorVerticalPosition("top");
});

$(".align-middle").addEventListener("click", () => {
  setEditorVerticalPosition("center");
});

$(".align-bottom").addEventListener("click", () => {
  setEditorVerticalPosition("bottom");
});

$(".align-start").addEventListener("click", () => {
  setEditorVerticalPosition("left", "h");
});

$(".align-center-h").addEventListener("click", () => {
  setEditorVerticalPosition("center", "h");
});

$(".align-end").addEventListener("click", () => {
  setEditorVerticalPosition("right", "h");
});


editor.addEventListener("input", () => updateEditorPlaceholder(editor));




/* =========================
   Toolbar Action Handle
========================= */

archiveHeader?.addEventListener("click", () => {
  if (archiveList.style.display === "none") {
    archiveList.style.display = "block";
    archiveHeader.querySelector(".toggle-btn").textContent = "▲";
  } else {
    archiveList.style.display = "none";
    archiveHeader.querySelector(".toggle-btn").textContent = "▼";
  }
});

function attachPinBtn(e) {
  const btn = e.target.closest(".pin-btn");
  if (!btn) return;

  const item = btn.closest(".note-item, .folder");
  if (!item) return;

  const note = findItemById(notes, item.dataset.id);
  if (!note) return;

  note.pinned = !note.pinned;
  note.archived = false;
  saveStorage(notes);
  renderSIDEBARUI(); // rerender হলেও color থাকবে
}


function attachArcBtn(e) {
  const btn = e.target.closest(".arc-btn");
  if (!btn) return;
  console.log(btn, btn.classList.contains("arc-btn"))
  const item = btn.closest(".note-item, .folder");
  if (!item) return;

  const note = findItemById(notes, item.dataset.id);
  if (!note) return;

  note.archived = !note.archived;
  note.pinned = false;
  saveStorage(notes);
  renderSIDEBARUI();
}
sideBarList.addEventListener("click", (e) => {
  attachPinBtn(e);
  attachArcBtn(e);
});

function genataretSIDEBAR_HTML() {
  // 1️⃣ ভাগ করা
  const pinnedNotes = notes.filter(n => n.pinned && !n.archived);
  const archivedNotes = notes.filter(n => n.archived);
  const normalNotes = notes.filter(n => !n.pinned && !n.archived);

  sideBarList.innerHTML = "";
  // 2️⃣ HTML তৈরি
  let html = "";

  // pinned
  if (pinnedNotes.length > 0) {
    html += `<div class="pinned-section"><h3>Pinned</h3>`;
    pinnedNotes.forEach(note => html += renderItem(note));
    html += `</div>`;
  }

  // normal
  normalNotes.forEach(note => html += renderItem(note));

  sideBarList.innerHTML = html;

  // 3️⃣ Archived section
  let archiveHtml = "";
  archivedNotes.forEach(note => archiveHtml += renderItem(note));
  archiveList.innerHTML = archiveHtml;

  // 4️⃣ Event listeners attach
}

archiveList.addEventListener("click", (e) => {
  attachPinBtn(e);
  attachArcBtn(e);

  // 1️⃣ 3-dot menu toggle
  if (e.target.matches(".note-menu i")) {
    e.stopPropagation();
    $$(".menu-dropdown").forEach(d => d.style.display = "none");
    const dropdown = e.target.nextElementSibling;
    dropdown.style.display = dropdown.style.display === "block" ? "none" : "block";
    return;
  }

  // 2️⃣ Delete button
  if (e.target.classList.contains("dlt-btn")) {
    e.stopPropagation();
    const itemEl = e.target.closest(".note-item, .folder");
    const id = itemEl.dataset.id;

    notes = deleteItemById(notes, id);

    if (currentNoteId === id) currentNoteId = null;
    if (currentFolderId === id) currentFolderId = null;

    saveStorage(notes);
    renderSIDEBARUI();
    attachEditButtons();
    return;
  }

  // 3️⃣ Folder expand / select
  const folderHeader = e.target.closest(".folder-header");
  if (folderHeader) {
    // 2nd proses to save virsion history
    if (currentNoteId) saveVirsionHistory(currentNoteId);
    const folderEl = folderHeader.closest(".folder");
    currentFolderId = folderEl.dataset.id;

    folderEl.classList.toggle("expanded");
    $$(".folder").forEach(f => f.classList.remove("active"));
    $$(".note-item").forEach(n => n.classList.remove("active"));
    folderEl.classList.add("active");

    return;
  }

  // 4️⃣ Note / file select
  const noteItem = e.target.closest(".note-item");
  if (noteItem) {
    // আগের নোটের ভার্সন history সেভ করো
    if (currentNoteId) saveVirsionHistory(currentNoteId);

    // নতুন নোটকে currentNoteId হিসেবে সেট করো
    currentNoteId = noteItem.dataset.id;

    // sidebar এ active ক্লাস হ্যান্ডেল করো
    $$(".folder").forEach(f => f.classList.remove("active"));
    $$(".note-item").forEach(n => n.classList.remove("active"));
    noteItem.classList.add("active");

    const currentItem = findItemById(notes, currentNoteId);

    if (currentItem) {
      // কন্টেন্ট এডিটরে লোড করো

      editor.innerHTML = currentItem.content || "";

      // vertical alignment সেট করো
      if (currentItem.vAlign) setEditorVerticalPosition(currentItem.vAlign);
      else setEditorVerticalPosition("top");

      // placeholder হ্যান্ডেল করো
      updateEditorPlaceholder(editor);
    }

    return;
  }


});


/* =========================
   WORD AND TIME COUNT
========================= */
function getWordCount(text) {
  if (!text) return 0;
  // Multiple spaces, newlines remove koro & split by space
  const words = text.trim().split(/\s+/);
  return words.filter(word => word.length > 0).length;
}
function getReadTime(text) {
  const wordsPerMinute = 200; // average
  const wordCount = getWordCount(text);
  const time = Math.ceil(wordCount / wordsPerMinute); // minutes
  return time; // in minutes
}
editor.addEventListener("input", () => {
  const text = editor.textContent || "";
  const words = getWordCount(text);
  const readTime = getReadTime(text);

  document.getElementById("word-count").textContent = `${words} Words`;
  document.getElementById("read-time").textContent = `${readTime} min read`;
});

# 📝 Advanced Notes & Folder Management Web App

A feature-rich, interactive notes management application built with **HTML, CSS, and Vanilla JavaScript**. This app goes beyond simple note-taking by offering a nested folder structure, rich text editing, version history, and advanced organization features.

---

## ✨ Features

### 📂 Advanced Organization

* **Nested Folder System:** Create folders and sub-folders to organize your notes hierarchically.
* **Pin & Archive:** Keep important notes at the top with "Pin" or move old notes to the "Archive" section.
* **Dynamic Sidebar:** Expand or collapse folders and archives for a clean workspace.

### ✍️ Rich Text Editor

* **Full Text Formatting:** Bold, Italic, Underline, and custom Font Colors.
* **List Support:** Bulleted (UL) and Numbered (OL) lists.
* **Alignment Tools:**

  * **Horizontal:** Left, Center, Right
  * **Vertical:** Top, Middle, Bottom within the editor

### 🕒 Data Security & Intelligence

* **Version History:** Automatic snapshots of notes every 3 seconds or after significant changes.
* **One-Click Restore:** Browse previous versions and restore content instantly.
* **Smart Search Index:** Filters through Titles, Tags, and Content across all folders.
* **Word & Read Time Count:** Real-time statistics for your writing.

### ⚡ Basic Features (from original app)

* Modal-based note editing
* Auto-save note content
* Highlight active (selected) note
* Resizable sidebar layout
* Persistent data with `localStorage`

---

## 🛠️ Tech Stack

* **HTML5:** Semantic structure for accessibility
* **CSS3:** Advanced Flexbox layouts, interactive UI components
* **JavaScript (ES6+):** Core logic, recursive algorithms for folder nesting, and DOM manipulation
* **LocalStorage API:** Persistent client-side data storage

---

## 📂 Project Structure

```text
.
├── index.html   # Main application entry point
├── style.css    # UI styling and responsive design
├── script.js    # Core logic (state, UI, search, and version control)
└── README.md    # Project documentation
```

---

## ⚙️ Getting Started

1. **Clone the repository:**

```bash
git clone https://github.com/zisan77z/advanced-notes-app.git
```

2. **Open the project:**
   Simply open `index.html` in any modern web browser.
   *No dependencies or installations required.*

---

## 🔍 Key Concepts & Implementation

* **Recursive Operations:** Efficiently search, delete, or modify items in deeply nested folder structures.
* **Event Delegation:** Handles clicks and actions on dynamically generated notes and menu items.
* **State Management:** Centralized `notes` array synced with `localStorage` on every change.
* **Rich Text API:** Uses `document.execCommand` for WYSIWYG editing.
* **Search Logic:** Searches across Titles, Tags, and Content, not just titles.
* **Version History:** Automatically saves snapshots for quick restore.

---

## 🚧 Future Enhancements

* Dark / Light theme toggle
* Export notes as TXT or PDF
* Drag-and-drop note reordering
* Backend integration for cloud sync

---

## 📌 Project Purpose

This project is designed as a learning exercise to understand:

* Real-world JavaScript usage
* UI state handling
* Client-side data persistence
* Recursive algorithms for nested structures

---

## 📄 License

This project is **open source** and free to use for educational purposes.

---

## 👤 Author

**ZISAN** – Frontend Web Developer
[GitHub Profile](https://github.com/zisan77z)

---


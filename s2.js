/* =========================
   DOM HELPERS
========================= */
document.execCommand('defaultParagraphSeparator', false, 'div');
function $(selector) { return document.querySelector(selector); }
function $$(selector) { return document.querySelectorAll(selector); }

function resetEditorVerticalPosition() { setEditorVerticalPosition("top"); }
function updateEditorPlaceholder(editorEl) { 
  if(editorEl.textContent.trim()==="") editorEl.classList.add("empty"); 
  else editorEl.classList.remove("empty"); 
}

/* =========================
   UTILITIES
========================= */
function generateUniqueId() { return `note_${Date.now()}_${Math.floor(Math.random()*10000)}`; }

function findItemById(items,id){
  for(let item of items){
    if(item.id===id) return item;
    if(item.type==="folder" && item.children?.length){
      const found = findItemById(item.children,id);
      if(found) return found;
    }
  }
  return null;
}

function deleteItemById(items,id){
  return items.filter(item=>{
    if(item.id===id) return false;
    if(item.type==="folder" && item.children?.length){
      item.children = deleteItemById(item.children,id);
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
const archiveHeader = $(".archive-header");
const archiveList = $(".archive-list");

/* =========================
   STATE
========================= */
let notes = loadStorage();
let currentNoteId = null;
let currentFolderId = null;
let historyTimer = null;
const SAVE_DELAY = 3000;

/* =========================
   INIT
========================= */
renderSIDEBARUI();
updateEditorPlaceholder(editor);
let searchIndex = createIndex(notes);

/* =========================
   STORAGE FUNCTIONS
========================= */
function loadStorage(){
  return JSON.parse(localStorage.getItem("notes")) || [{
    id: generateUniqueId(),
    type:"note",
    title:"Welcome Note",
    tag:"",
    content:"Start writing your notes here...",
    vAlign:"top",
    history:[],
    pinned:false,
    archived:false
  }];
}

function saveStorage(data){ localStorage.setItem("notes",JSON.stringify(data)); }

/* =========================
   CREATE INDEX & SEARCH
========================= */
function createIndex(notesArr){
  const parser = new DOMParser();
  let arr=[];
  notesArr.forEach(note=>{
    if(note.type!=="folder"){
      const texts = parser.parseFromString(note.content,"text/html").body.textContent.trim().toLowerCase();
      arr.push({
        id:note.id,
        type:note.type,
        folderId:"",
        titleText:note.title.toLowerCase(),
        tagText:note.tag.toLowerCase(),
        bodyText:texts,
        combinedText:`${note.type}${note.tag}${texts}${note.title}`.toLowerCase()
      });
    } else arr.push(...createIndex(note.children));
  });
  return arr;
}

function searchNotes(query,index){
  query=query.trim().toLowerCase();
  if(!query) return [];
  return index.filter(item=>item.combinedText.includes(query));
}

$(".search-box input").addEventListener("input",(e)=>{
  const query=e.currentTarget.value.trim().toLowerCase();
  if(query.length<2){ renderSIDEBARUI(); return; }
  const results = searchNotes(query, searchIndex);
  const idSet = new Set(results.map(r=>r.id));
  const filteredNotes = filterNotesByIds(notes,idSet);
  renderSIDEBARUI_CUSTOM(filteredNotes);
});

function filterNotesByIds(notesArr,idSet){
  const result=[];
  notesArr.forEach(item=>{
    if(item.type==="folder"){
      const children = filterNotesByIds(item.children || [], idSet);
      if(children.length>0) result.push({...item,children});
    } else if(idSet.has(item.id)) result.push(item);
  });
  return result;
}

/* =========================
   CREATE NOTE/FOLDER/FILE
========================= */
createNewItem.forEach(item=>{
  item.addEventListener("click",(e)=>{
    const type = e.currentTarget.dataset.type;
    if(type==="folder"){
      const folderOBJ={id:generateUniqueId()+"FL",type:"folder",title:"New folder",children:[],pinned:false,archived:false};
      currentFolderId=folderOBJ.id;
      notes.push(folderOBJ);
      editor.innerHTML="";
      resetEditorVerticalPosition();
    } else if(type==="file"){
      const fileOBJ={id:generateUniqueId()+"f",type:"file",title:"New file",tag:"",content:"",vAlign:"top",history:[],pinned:false,archived:false};
      if(currentFolderId){
        const foundCF = findItemById(notes,currentFolderId);
        if(foundCF) foundCF.children.push(fileOBJ);
        else notes.push(fileOBJ);
      } else notes.push(fileOBJ);
      currentNoteId=fileOBJ.id;
      editor.innerHTML="";
      resetEditorVerticalPosition();
      updateEditorPlaceholder(editor);
    } else if(type==="note"){
      const newNote={id:generateUniqueId(),type:"note",title:"New Note",tag:"",content:"",vAlign:"top",history:[],pinned:false,archived:false};
      notes.unshift(newNote);
      currentNoteId=newNote.id;
      editor.innerHTML="";
      resetEditorVerticalPosition();
      updateEditorPlaceholder(editor);
    }
    saveStorage(notes);
    searchIndex=createIndex(notes);
    renderSIDEBARUI();
  });
});

/* =========================
   EDITOR FORMATTING & TOOLBAR
========================= */
function applyFormat(tagName,styles={}) {
  const selection=window.getSelection();
  if(!selection.rangeCount) return;
  const range=selection.getRangeAt(0);
  if(range.collapsed) return;
  const el=document.createElement(tagName);
  Object.assign(el.style,styles);
  el.appendChild(range.extractContents());
  range.insertNode(el);
  selection.removeAllRanges();
}

$(".bold-btn")?.addEventListener("click",()=>applyFormat("strong"));
$(".italic-btn")?.addEventListener("click",()=>applyFormat("i"));
$(".underline-btn")?.addEventListener("click",()=>applyFormat("u"));
$(".font-color-picker")?.addEventListener("input",(e)=>applyFormat("span",{color:e.target.value}));
$(".font-size-selector")?.addEventListener("change",(e)=>applyFormat("span",{fontSize:e.target.value}));

$(".link-btn")?.addEventListener("click",()=>{
  const selection = window.getSelection();
  const url = prompt("Enter link");
  if(!url || !selection.rangeCount) return;
  const range=selection.getRangeAt(0);
  const a=document.createElement("a");
  a.style.color="rgb(41, 98, 243)";
  a.href=url; a.target="_blank";
  a.appendChild(range.extractContents());
  range.insertNode(a);
  selection.removeAllRanges();
});

function insertList(type){
  document.execCommand(type==="ul"?"insertUnorderedList":"insertOrderedList",false,null);
  editor.focus();
}

$(".ul-btn")?.addEventListener("click",()=>insertList("ul"));
$(".ol-btn")?.addEventListener("click",()=>insertList("ol"));

editor.addEventListener("keydown",(e)=>{
  if(e.key!=="Enter") return;
  const sel=window.getSelection();
  if(!sel.rangeCount) return;
  const range=sel.getRangeAt(0);
  let node = range.startContainer.nodeType===3 ? range.startContainer.parentNode : range.startContainer;
  const listItem = node.closest("li");
  if(listItem && listItem.innerText.trim()===""){
    e.preventDefault();
    const listParent=listItem.parentNode;
    const nextDiv=document.createElement("div"); nextDiv.innerHTML="<br>";
    listParent.parentNode.insertBefore(nextDiv,listParent.nextSibling);
    listItem.remove();
    if(listParent.children.length===0) listParent.remove();
    const newRange=document.createRange();
    newRange.setStart(nextDiv,0); newRange.collapse(true);
    sel.removeAllRanges(); sel.addRange(newRange); editor.focus();
  }
});

/* =========================
   VERSION HISTORY
========================= */
function saveVirsionHistory(noteId){
  if(!noteId) return;
  const note = findItemById(notes,noteId);
  if(!note) return;
  note.history.push({content:note.content,timeStamp:Date.now()});
  if(note.history.length>15) note.history.shift();
  saveStorage(notes);
}

function saveVersionHistoryBYTIME(noteId){
  if(!noteId) return;
  const note = findItemById(notes,noteId);
  if(!note) return;
  const lastVersion = note.history[note.history.length-1];
  if(lastVersion && lastVersion.content===editor.innerHTML) return;
  note.history.push({content:editor.innerHTML,timeStamp:Date.now()});
  if(note.history.length>15) note.history.shift();
  saveStorage(notes);
}

editor.addEventListener("input",()=>{
  if(!currentNoteId) return;
  const note = findItemById(notes,currentNoteId);
  if(!note) return;
  note.content=editor.innerHTML;
  saveStorage(notes);
  clearTimeout(historyTimer);
  historyTimer=setTimeout(()=>saveVersionHistoryBYTIME(currentNoteId),SAVE_DELAY);
  updateEditorPlaceholder(editor);
  updateWordCount();
});

/* =========================
   ALIGNMENT & VERTICAL POSITION
========================= */
function setEditorVerticalPosition(position,flag=""){
  editor.style.display="flex"; editor.style.width="100%";
  if(flag==="h"){
    editor.style.flexDirection="row";
    if(position==="left") editor.style.justifyContent="flex-start";
    else if(position==="center") editor.style.justifyContent="center";
    else if(position==="right") editor.style.justifyContent="flex-end";
  } else {
    editor.style.flexDirection="column";
    if(position==="top") editor.style.justifyContent="flex-start";
    else if(position==="center") editor.style.justifyContent="center";
    else if(position==="bottom") editor.style.justifyContent="flex-end";
  }
  editor.dataset.vAlign=position;
}

function getCurrentLineSafe(){
  const sel=window.getSelection();
  if(!sel.rangeCount) return editor;
  let node = sel.anchorNode.nodeType===3 ? sel.anchorNode.parentNode : sel.anchorNode;
  while(node && node!==editor){
    if(node.tagName==="DIV" || node.tagName==="LI") return node;
    node=node.parentNode;
  }
  return sel.anchorNode.nodeType===3?sel.anchorNode.parentNode:sel.anchorNode;
}

function applyAlignment(type){
  let line=getCurrentLineSafe();
  if(line===editor || (line.parentNode!==editor && line.tagName!=="LI")){
    document.execCommand('formatBlock',false,'div');
    line=getCurrentLineSafe();
  }
  if(line && line!==editor) line.style.textAlign=type;
}

$(".align-left")?.addEventListener("click",()=>applyAlignment("left"));
$(".align-center")?.addEventListener("click",()=>applyAlignment("center"));
$(".align-right")?.addEventListener("click",()=>applyAlignment("right"));
$(".align-top")?.addEventListener("click",()=>setEditorVerticalPosition("top"));
$(".align-middle")?.addEventListener("click",()=>setEditorVerticalPosition("center"));
$(".align-bottom")?.addEventListener("click",()=>setEditorVerticalPosition("bottom"));
$(".align-start")?.addEventListener("click",()=>setEditorVerticalPosition("left","h"));
$(".align-center-h")?.addEventListener("click",()=>setEditorVerticalPosition("center","h"));
$(".align-end")?.addEventListener("click",()=>setEditorVerticalPosition("right","h"));

/* =========================
   WORD/READ COUNT
========================= */
function getWordCount(text){ if(!text) return 0; return text.trim().split(/\s+/).filter(w=>w.length>0).length; }
function getReadTime(text){ return Math.ceil(getWordCount(text)/200); }
function updateWordCount(){
  const text=editor.textContent||"";
  document.getElementById("word-count").textContent=`${getWordCount(text)} Words`;
  document.getElementById("read-time").textContent=`${getReadTime(text)} min read`;
}

/* =========================
   PIN & ARCHIVE
========================= */
function attachPinBtn(e){
  const btn=e.target.closest(".pin-btn"); if(!btn) return;
  const item = btn.closest(".note-item,.folder"); if(!item) return;
  const note = findItemById(notes,item.dataset.id); if(!note) return;
  note.pinned=!note.pinned; note.archived=false;
  saveStorage(notes); renderSIDEBARUI();
}

function attachArcBtn(e){
  const btn=e.target.closest(".arc-btn"); if(!btn) return;
  const item = btn.closest(".note-item,.folder"); if(!item) return;
  const note = findItemById(notes,item.dataset.id); if(!note) return;
  note.archived=!note.archived; note.pinned=false;
  saveStorage(notes); renderSIDEBARUI();
}

sideBarList.addEventListener("click",(e)=>{ attachPinBtn(e); attachArcBtn(e); });
archiveList.addEventListener("click",(e)=>{ attachPinBtn(e); attachArcBtn(e); });

/* =========================
   SIDEBAR RENDER
========================= */
function renderItem(item){
  if(item.type==="folder"){
    return `<div class="folder" data-id="${item.id}" data-type="folder">
      <div class="folder-header">
        <div class="folder-title"><i class="fas fa-folder"></i><span>${item.title}</span></div>
        <div class="pin-arc-box">
          <button class="pin-btn ${item.pinned?"pinned":""}"><i class="fas fa-thumbtack pin"></i></button>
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
      <div class="folder-children">${(item.children||[]).map(renderItem).join("")}</div>
    </div>`;
  } else return `<div class="note-item" data-id="${item.id}" data-type="${item.type}">
    <div class="note-info"><span class="note-title">${item.title}</span><span class="note-tag">${item.tag||""}</span></div>
    <div class="pin-box"><button class="pin-btn ${item.pinned?"pinned":""}"><i class="fas fa-thumbtack pin"></i></button>
    <button class="arc-btn"><i class="fas fa-box-archive arc"></i></button></div>
    <div class="note-menu">
      <i class="fas fa-ellipsis-v"></i>
      <div class="menu-dropdown">
        <button class="edit-btn">Edit</button>
        <button class="dlt-btn">Delete</button>
        <button class="history-btn">History</button>
        <div class="history-dropdown history"></div>
      </div>
    </div>
  </div>`;
}

function generateSIDEBAR_HTML(){
  const pinnedNotes = notes.filter(n=>n.pinned&&!n.archived);
  const archivedNotes = notes.filter(n=>n.archived);
  const normalNotes = notes.filter(n=>!n.pinned&&!n.archived);
  sideBarList.innerHTML="";
  let html="";
  if(pinnedNotes.length>0){ html+=`<div class="pinned-section"><h3>Pinned</h3>${pinnedNotes.map(renderItem).join("")}</div>`; }
  html+=normalNotes.map(renderItem).join("");
  sideBarList.innerHTML=html;
  archiveList.innerHTML=archivedNotes.map(renderItem).join("");
}

function renderSIDEBARUI(){
  generateSIDEBAR_HTML();
  attachEditButtons();
}

/* =========================
   EDIT BUTTONS / MODAL
========================= */
function attachEditButtons(){
  $$(".edit-btn").forEach(btn=>{
    btn.onclick=(e)=>{
      e.stopPropagation();
      const itemEl = e.target.closest(".note-item,.folder");
      const id=itemEl.dataset.id;
      const item=findItemById(notes,id); if(!item) return;
      titleBox.value=item.title||""; tagBox.value=item.tag||""; editor.innerHTML=item.content||"";
      modal.classList.add("active"); overlay.classList.add("active"); currentNoteId=id;
    };
  });
}

saveBtn.addEventListener("click",()=>{
  if(!currentNoteId) return;
  const item=findItemById(notes,currentNoteId); if(!item) return;
  item.title=titleBox.value; item.tag=tagBox.value; item.content=editor.innerHTML;
  item.vAlign=editor.dataset.vAlign||"top";
  saveStorage(notes); modal.classList.remove("active"); overlay.classList.remove("active");
  searchIndex=createIndex(notes);
  renderSIDEBARUI();
});

cancleBtn.addEventListener("click",()=>{
  modal.classList.remove("active"); overlay.classList.remove("active");
});

/* =========================
   SIDEBAR DELETE
========================= */
sideBarList.addEventListener("click",(e)=>{
  if(e.target.classList.contains("dlt-btn")){
    e.stopPropagation();
    const itemEl = e.target.closest(".note-item,.folder");
    const id = itemEl.dataset.id;
    notes = deleteItemById(notes, id);
    if(currentNoteId===id) currentNoteId=null;
    if(currentFolderId===id) currentFolderId=null;
    saveStorage(notes);
    renderSIDEBARUI();
  }
});

/* =========================
   HISTORY DROPDOWN
========================= */
sideBarList.addEventListener("click",(e)=>{
  const btn = e.target.closest(".history-btn");
  if(!btn) return;
  const itemEl = btn.closest(".note-item,.folder");
  const id = itemEl.dataset.id;
  const note = findItemById(notes,id); if(!note) return;
  const dropdown = btn.nextElementSibling;
  dropdown.innerHTML = note.history.map(h=>`<div class="history-item" data-content="${encodeURIComponent(h.content)}">${new Date(h.timeStamp).toLocaleString()}</div>`).join("");
  dropdown.classList.toggle("active");
});

sideBarList.addEventListener("click",(e)=>{
  const hItem = e.target.closest(".history-item");
  if(!hItem) return;
  const content = decodeURIComponent(hItem.dataset.content);
  editor.innerHTML = content;
  updateEditorPlaceholder(editor);
  updateWordCount();
  e.stopPropagation();
});
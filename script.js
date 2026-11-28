const KEY = "my-study-notes-v1";
const starter = [
  {id:"sample-1",title:"HTMLとは？",category:"プログラミング",body:"HTMLは、Webページの構造や内容を定義するためのマークアップ言語。見出し、段落、リンク、画像などを記述する。\n\n例：<h1>見出し</h1> は大きな見出しを表す。",tags:["HTML","Web制作"],date:"サンプル"},
  {id:"sample-2",title:"CSSの役割",category:"プログラミング",body:"CSSは、HTMLで作った要素の見た目を指定するためのスタイルシート言語。\n\n文字色、余白、配置、背景などを調整できる。",tags:["CSS","デザイン"],date:"サンプル"},
  {id:"sample-3",title:"リポジトリとは？",category:"IT基礎",body:"リポジトリは、ファイルや変更履歴をまとめて管理する保管場所。GitHubではプロジェクト単位で作成する。",tags:["GitHub","用語"],date:"サンプル"}
];
let notes = loadNotes();
let currentFilter = "すべて";
let editingId = null;
const $ = id => document.getElementById(id);
function loadNotes(){try{const saved=localStorage.getItem(KEY);return saved?JSON.parse(saved):starter;}catch{return starter;}}
function save(){localStorage.setItem(KEY,JSON.stringify(notes));render();}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function render(){
  const q=$("searchInput").value.trim().toLowerCase();
  const shown=notes.filter(n=>(currentFilter==="すべて"||n.category===currentFilter)&&[n.title,n.body,n.category,(n.tags||[]).join(" ")].join(" ").toLowerCase().includes(q));
  $("notes").innerHTML=shown.map(n=>`<article class="note-card" data-id="${escapeHTML(n.id)}"><div class="note-meta"><span class="category-pill">${escapeHTML(n.category)}</span><span class="note-date">${escapeHTML(n.date)}</span></div><h3>${escapeHTML(n.title)}</h3><p>${escapeHTML(n.body)}</p><div class="tags">${(n.tags||[]).map(t=>`<span class="tag">#${escapeHTML(t)}</span>`).join("")}</div></article>`).join("");
  $("emptyState").classList.toggle("show",shown.length===0);
  $("totalCount").textContent=notes.length;
  $("categoryCount").textContent=new Set(notes.map(n=>n.category)).size;
  $("allBadge").textContent=notes.length;
  document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b.dataset.filter===currentFilter));
}
function openDialog(note=null){
  editingId=note?.id||null;
  $("dialogTitle").textContent=note?"ノートを編集":"ノートを追加";
  $("titleInput").value=note?.title||"";
  $("categoryInput").value=note?.category||"プログラミング";
  $("bodyInput").value=note?.body||"";
  $("tagsInput").value=(note?.tags||[]).join(", ");
  $("noteDialog").showModal();
  $("titleInput").focus();
}
function closeDialog(){$("noteDialog").close();}
$("newNoteBtn").addEventListener("click",()=>openDialog());
$("emptyAddBtn").addEventListener("click",()=>openDialog());
$("closeDialog").addEventListener("click",closeDialog);
$("cancelBtn").addEventListener("click",closeDialog);
$("noteForm").addEventListener("submit",e=>{
  e.preventDefault();
  const old=notes.find(n=>n.id===editingId);
  const note={id:editingId||crypto.randomUUID(),title:$("titleInput").value.trim(),category:$("categoryInput").value,body:$("bodyInput").value.trim(),tags:$("tagsInput").value.split(",").map(x=>x.trim()).filter(Boolean),date:new Date().toLocaleDateString("ja-JP")};
  if(old)notes=notes.map(n=>n.id===editingId?note:n);else notes.unshift(note);
  save();closeDialog();
});
$("notes").addEventListener("click",e=>{
  const card=e.target.closest(".note-card");if(!card)return;
  const note=notes.find(n=>n.id===card.dataset.id);if(!note)return;
  if(confirm("このノートを編集しますか？\n「キャンセル」を選ぶと削除の確認に進みます。"))openDialog(note);
  else if(confirm("このノートを削除しますか？")){notes=notes.filter(n=>n.id!==note.id);save();}
});
document.querySelectorAll(".filter").forEach(b=>b.addEventListener("click",()=>{currentFilter=b.dataset.filter;render();}));
$("searchInput").addEventListener("input",render);
$("exportBtn").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify(notes,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="my-study-backup.json";a.click();URL.revokeObjectURL(url);
});
$("importInput").addEventListener("change",async e=>{
  const file=e.target.files[0];if(!file)return;
  try{const data=JSON.parse(await file.text());if(!Array.isArray(data)||!data.every(n=>n.title&&n.body&&n.category))throw Error();if(confirm("現在のノートを読み込んだ内容で置き換えますか？")){notes=data;save();}}
  catch{alert("読み込めませんでした。MY STUDYから書き出したJSONファイルを選んでください。");}
  e.target.value="";
});
render();

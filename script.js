const KEY="wish-map-places-v1";
let places=readPlaces(), editingId=null, pendingCoords=null, selectedId=null, markers={};
const $=id=>document.getElementById(id);
function readPlaces(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return []}}
function persist(){localStorage.setItem(KEY,JSON.stringify(places));renderAll()}
function safe(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
if (typeof L === "undefined") {
  document.getElementById("map").innerHTML =
    '<div style="padding:24px;color:#52645b;font:14px sans-serif">地図ライブラリを読み込めませんでした。インターネット接続を確認し、ページを再読み込みしてください。</div>';
  throw new Error("Leaflet library failed to load");
}
const map=L.map("map",{zoomControl:false}).setView([35.6812,139.7671],11);
L.control.zoom({position:"bottomright"}).addTo(map);
const tileLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{
  maxZoom:19,
  attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);
tileLayer.on("tileerror", () => {
  document.getElementById("mapHint").textContent =
    "地図画像を読み込めません。通信環境やコンテンツブロッカーを確認してください。";
});
function icon(visited=false){return L.divIcon({className:"",html:`<div class="custom-marker ${visited?"visited":""}"><span>✦</span></div>`,iconSize:[30,30],iconAnchor:[15,30],popupAnchor:[0,-28]})}
function renderMarkers(){
  Object.values(markers).forEach(m=>map.removeLayer(m));markers={};
  places.forEach(p=>{if(p.lat===""||p.lng===""||!Number.isFinite(Number(p.lat))||!Number.isFinite(Number(p.lng)))return;
    const m=L.marker([Number(p.lat),Number(p.lng)],{icon:icon(p.status==="訪問済み")}).addTo(map);
    m.bindPopup(`<b>${safe(p.name)}</b><br>${safe(p.category)} ・ ${safe(p.status)}`);
    m.on("click",()=>selectPlace(p.id));markers[p.id]=m;
  });
}
function renderStrip(){
  const filter=$("categoryFilter").value;
  const shown=places.filter(p=>filter==="すべて"||p.category===filter);
  $("placeStrip").innerHTML=shown.length?shown.map(p=>`<button class="place-chip ${p.id===selectedId?"active":""}" data-id="${safe(p.id)}">${p.status==="訪問済み"?"✓":"📍"} ${safe(p.name)}</button>`).join(""):'<span class="form-tip">まだ登録がありません。「場所を追加」から登録してください。</span>';
  $("placeCount").textContent=places.length;
}
function renderAll(){renderMarkers();renderStrip();renderList()}
function selectPlace(id){
  const p=places.find(x=>x.id===id);if(!p)return;selectedId=id;
  $("selectedPlace").classList.remove("empty-selected");
  $("selectedPlace").innerHTML=`<span class="selected-pin">⌖</span><div><strong>${safe(p.name)}</strong><div class="detail-line">${safe(p.address||p.category)} ・ ${safe(p.status)}<br>${p.duration?`所要 ${safe(p.duration)}分`:"所要時間未登録"}　${p.cost?`交通費 ¥${Number(p.cost).toLocaleString()}`:"交通費未登録"}</div></div><div class="selected-actions">${p.url?`<button class="mini-btn" id="openMapLink">地図アプリ</button>`:""}<button class="mini-btn" id="editSelected">編集</button></div>`;
  $("placeStrip").querySelectorAll(".place-chip").forEach(b=>b.classList.toggle("active",b.dataset.id===id));
  if(p.url)$("openMapLink")?.addEventListener("click",()=>window.open(p.url,"_blank","noopener"));
  $("editSelected")?.addEventListener("click",()=>openForm(p));
  if(p.lat!==""&&p.lng!=="")map.flyTo([Number(p.lat),Number(p.lng)],14,{duration:.5});
}
function renderList(){
  const q=$("search").value.toLowerCase();
  const arr=places.filter(p=>[p.name,p.address,p.memo].join(" ").toLowerCase().includes(q));
  $("allPlaces").innerHTML=arr.length?arr.map(p=>`<div class="place-row" data-id="${safe(p.id)}"><span class="row-pin">⌖</span><div><strong>${safe(p.name)}</strong><small>${safe(p.category)} ・ ${safe(p.address||"住所未登録")} ・ ${safe(p.status)}</small></div></div>`).join(""):'<p class="form-tip">該当する場所がありません。</p>';
}
function openForm(p=null,coords=null){
  editingId=p?.id||null;pendingCoords=coords||null;
  $("formHeading").textContent=p?"場所を編集":"行きたい場所を追加";
  ["name","address","url","lat","lng","duration","cost","routeNote","memo"].forEach(k=>$(k).value=p?.[k]??"");
  $("category").value=p?.category||"観光";$("status").value=p?.status||"行きたい";
  if(coords){$("lat").value=coords.lat.toFixed(6);$("lng").value=coords.lng.toFixed(6)}
  $("placeDialog").showModal();
}
function closeForm(){$("placeDialog").close()}
$("addBtn").onclick=()=>openForm();$("panelAddBtn").onclick=()=>openForm();
$("closeDialog").onclick=closeForm;$("cancelBtn").onclick=closeForm;
map.on("click",e=>{openForm(null,e.latlng);$("mapHint").textContent="地図で選んだ位置を登録できます";setTimeout(()=>$("mapHint").textContent="地図をタップして場所を追加することもできます",3000)});
$("placeForm").addEventListener("submit",e=>{
  e.preventDefault();
  const p={id:editingId||crypto.randomUUID(),name:$("name").value.trim(),category:$("category").value,status:$("status").value,address:$("address").value.trim(),url:$("url").value.trim(),lat:$("lat").value.trim(),lng:$("lng").value.trim(),duration:$("duration").value,cost:$("cost").value,routeNote:$("routeNote").value.trim(),memo:$("memo").value.trim()};
  if(p.lat!==""&&(!Number.isFinite(Number(p.lat))||Math.abs(Number(p.lat))>90)){alert("緯度は-90〜90で入力してください");return}
  if(p.lng!==""&&(!Number.isFinite(Number(p.lng))||Math.abs(Number(p.lng))>180)){alert("経度は-180〜180で入力してください");return}
  if(editingId)places=places.map(x=>x.id===editingId?p:x);else places.unshift(p);
  selectedId=p.id;persist();closeForm();selectPlace(p.id);
});
$("placeStrip").addEventListener("click",e=>{const b=e.target.closest("[data-id]");if(b){selectPlace(b.dataset.id);if(markers[b.dataset.id])markers[b.dataset.id].openPopup()}});
$("categoryFilter").onchange=renderStrip;
$("listBtn").onclick=()=>{$("listDialog").showModal();renderList()};
$("closeList").onclick=()=>$("listDialog").close();
$("search").oninput=renderList;
$("allPlaces").onclick=e=>{const row=e.target.closest("[data-id]");if(!row)return;const p=places.find(x=>x.id===row.dataset.id);$("listDialog").close();selectPlace(p.id);if(markers[p.id])markers[p.id].openPopup()};
$("allPinsBtn").onclick=()=>{const pts=places.filter(p=>p.lat!==""&&p.lng!=="").map(p=>[Number(p.lat),Number(p.lng)]);if(pts.length)map.fitBounds(pts,{padding:[45,45],maxZoom:13});else alert("地図上に表示できる場所がまだありません。登録時に地図をタップして位置を指定してください。")};
$("locateBtn").onclick=()=>{if(!navigator.geolocation){alert("このブラウザでは現在地を取得できません");return}navigator.geolocation.getCurrentPosition(pos=>map.flyTo([pos.coords.latitude,pos.coords.longitude],14),()=>alert("現在地を取得できませんでした。ブラウザの位置情報設定を確認してください。"))};
$("exportBtn").onclick=()=>{const blob=new Blob([JSON.stringify(places,null,2)],{type:"application/json"});const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download="wish-map-backup.json";a.click();URL.revokeObjectURL(u)};
$("importFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());if(!Array.isArray(data)||!data.every(p=>p.id&&p.name))throw Error();if(confirm("現在の登録データをバックアップの内容に置き換えますか？")){places=data;persist()}}catch{alert("WISH MAPのバックアップJSONを選択してください")}e.target.value=""};
renderAll();

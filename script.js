const KEY="wish-map-places-v1";
let places=readPlaces(), editingId=null, pendingCoords=null, selectedId=null, markers={};
const $=id=>document.getElementById(id);
function readPlaces(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return []}}
function persist(){localStorage.setItem(KEY,JSON.stringify(places));renderAll()}
function safe(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
// GoogleマップURLから座標を抽出する。
// 施設座標(!3d/!4d)を優先し、q/query/ll、最後に地図表示中心(@)を確認する。
function coordsFromGoogleUrl(raw){
  if(!raw)return null;
  try{
    const u=new URL(raw);
    const valid=(lat,lng)=>{
      const a=Number(lat),b=Number(lng);
      return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180
        ? {lat:String(a),lng:String(b)} : null;
    };
    const href=decodeURIComponent(u.href);

    // 1. 施設の座標
    const featureLat=href.match(/!3d(-?\d+(?:\.\d+)?)/);
    const featureLng=href.match(/!4d(-?\d+(?:\.\d+)?)/);
    if(featureLat&&featureLng){
      const point=valid(featureLat[1],featureLng[1]);
      if(point)return {...point,source:"facility"};
    }

    // 2. q / query / ll パラメータ内の座標
    for(const key of ["q","query","ll"]){
      const value=u.searchParams.get(key);
      if(!value)continue;
      const match=value.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
      if(match){
        const point=valid(match[1],match[2]);
        if(point)return {...point,source:key};
      }
    }

    // 3. @ は地図の表示中心。施設の位置とは限らないので確認を求める。
    const center=href.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)(?:,|\/|$)/);
    if(center){
      const point=valid(center[1],center[2]);
      if(point)return {...point,source:"map-center"};
    }
  }catch{}
  return null;
}
function applyGoogleMapsUrl(){
  const result=coordsFromGoogleUrl($("url").value.trim());
  if(!result){
    alert("URLから座標を読み取れませんでした。緯度・経度を手入力するか、地図をタップして指定してください。");
    return;
  }
  if(result.source==="map-center"){
    if(!confirm("URLから地図の表示中心の座標を取得しました。施設そのものの位置とは限りません。\n\nこの座標を入力しますか？"))return;
  }
  $("lat").value=result.lat;
  $("lng").value=result.lng;
}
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
    const mins=Number(p.duration);
    const durationText=p.duration!==""&&p.duration!=null&&Number.isFinite(mins)&&mins>=0?formatDuration(p.duration):"未登録";
    const durationWidth=p.duration!==""&&p.duration!=null&&Number.isFinite(mins)&&mins>=0?Math.max(5,Math.min(100,(mins/240)*100)):0;
    const costText=p.cost!==""&&p.cost!=null&&Number.isFinite(Number(p.cost))?`¥${Number(p.cost).toLocaleString()}`:"未登録";
    m.bindPopup(`<div class="wish-popup"><strong class="wish-popup-title">${safe(p.name)}</strong><div class="wish-popup-meta">${safe(p.category)} ・ ${safe(p.status)}</div><div class="wish-popup-row"><span>◷ 所要時間</span><b>${safe(durationText)}</b></div><span class="wish-popup-track"><i style="width:${durationWidth}%"></i></span><div class="wish-popup-row wish-popup-cost"><span>交通費</span><b>${safe(costText)}</b></div></div>`,{
      autoClose:false,
      closeOnClick:false,
      autoPan:false
    });
    m.on("click",()=>selectPlace(p.id,false));markers[p.id]=m;
  });
}
function renderStrip(){
  const filter=$("categoryFilter").value;
  const shown=places.filter(p=>filter==="すべて"||p.category===filter);
  $("placeStrip").innerHTML=shown.length?shown.map(p=>`<button class="place-chip ${p.id===selectedId?"active":""}" data-id="${safe(p.id)}">${p.status==="訪問済み"?"✓":"📍"} ${safe(p.name)}</button>`).join(""):'<span class="form-tip">まだ登録がありません。「場所を追加」から登録してください。</span>';
  $("placeCount").textContent=places.length;
}
function renderAll(){renderMarkers();renderStrip();renderList()}
function formatDuration(value){
  const mins=Number(value);
  if(!Number.isFinite(mins)||mins<0||value==="")return "未登録";
  if(mins===0)return "0分";
  const hours=Math.floor(mins/60), rest=mins%60;
  return hours ? (rest ? `${hours}時間${rest}分` : `${hours}時間`) : `${rest}分`;
}
function durationVisual(value){
  const mins=Number(value);
  if(value===""||!Number.isFinite(mins)||mins<0)
    return `<div class="duration-visual is-empty"><span class="duration-clock">◷</span><span>所要時間 未登録</span></div>`;
  const width=Math.max(5,Math.min(100,(mins/240)*100));
  return `<div class="duration-visual"><span class="duration-clock">◷</span><div class="duration-info"><div class="duration-heading"><strong>所要時間</strong><b>${safe(formatDuration(value))}</b></div><span class="duration-track"><i style="width:${width}%"></i></span></div></div>`;
}
function selectPlace(id,moveMap=true){
  const p=places.find(x=>x.id===id);if(!p)return;selectedId=id;
  const memoText=String(p.memo??"").replace(/\\r\\n|\\r|\\n/g,"<br>").replace(/\\\\n/g,"<br>");
  const routeText=String(p.routeNote??"");
  const extraLines=[
    routeText.trim()?`<div class="detail-note"><b>移動メモ</b><span>${safe(routeText)}</span></div>`:"",
    memoText.trim()?`<div class="detail-note memo-detail"><b>メモ</b><span>${safe(memoText).replace(/&lt;br&gt;/g,"<br>")}</span></div>`:""
  ].filter(Boolean).join("");
  $("selectedPlace").classList.remove("empty-selected");
  $("selectedPlace").innerHTML=`<span class="selected-pin">⌖</span><div class="selected-content"><strong>${safe(p.name)}</strong><div class="detail-line">${safe(p.address||p.category)} ・ ${safe(p.status)}${p.cost?` ・ 交通費 ¥${Number(p.cost).toLocaleString()}`:""}</div>${durationVisual(p.duration)}${extraLines}</div><div class="selected-actions">${p.url?`<button class="mini-btn" id="openMapLink">地図アプリ</button>`:""}${p.officialUrl?`<button class="mini-btn" id="openOfficialLink">公式サイト</button>`:""}<button class="mini-btn" id="editSelected">編集</button></div>`;
  $("placeStrip").querySelectorAll(".place-chip").forEach(b=>b.classList.toggle("active",b.dataset.id===id));
  if(p.url)$("openMapLink")?.addEventListener("click",()=>window.open(p.url,"_blank","noopener"));
  if(p.officialUrl)$("openOfficialLink")?.addEventListener("click",()=>window.open(p.officialUrl,"_blank","noopener"));
  $("editSelected")?.addEventListener("click",()=>openForm(p));
  if(moveMap&&p.lat!==""&&p.lng!=="")map.flyTo([Number(p.lat),Number(p.lng)],14,{duration:.5});
}
function renderList(){
  const q=$("search").value.toLowerCase();
  const arr=places.filter(p=>[p.name,p.address,p.memo,p.routeNote].join(" ").toLowerCase().includes(q));
  $("allPlaces").innerHTML=arr.length?arr.map(p=>`<div class="place-row" data-id="${safe(p.id)}"><span class="row-pin">⌖</span><div class="place-row-content"><strong>${safe(p.name)}</strong><small>${safe(p.category)} ・ ${safe(p.address||"住所未登録")} ・ ${safe(p.status)}</small>${p.memo?`<small class="row-memo">メモ：${safe(p.memo)}</small>`:""}${p.duration!==""&&p.duration!=null?`<small class="row-duration">◷ 所要時間 ${safe(formatDuration(p.duration))}</small>`:""}</div></div>`).join(""):'<p class="form-tip">該当する場所がありません。</p>';
}
function openForm(p=null,coords=null){
  editingId=p?.id||null;pendingCoords=coords||null;
  $("formHeading").textContent=p?"場所を編集":"行きたい場所を追加";
  ["name","address","url","officialUrl","lat","lng","duration","cost","routeNote","memo"].forEach(k=>$(k).value=p?.[k]??"");
  $("category").value=p?.category||"観光";$("status").value=p?.status||"行きたい";
  if(coords){$("lat").value=coords.lat.toFixed(6);$("lng").value=coords.lng.toFixed(6)}
  $("placeDialog").showModal();
}
function closeForm(){$("placeDialog").close()}
$("addBtn").onclick=()=>openForm();$("panelAddBtn").onclick=()=>openForm();
$("closeDialog").onclick=closeForm;$("cancelBtn").onclick=closeForm;
$("url").addEventListener("change",applyGoogleMapsUrl);
map.on("click",e=>{openForm(null,e.latlng);$("mapHint").textContent="地図で選んだ位置を登録できます";setTimeout(()=>$("mapHint").textContent="地図をタップして場所を追加することもできます",3000)});
$("placeForm").addEventListener("submit",e=>{
  e.preventDefault();
  const mapUrl=$("url").value.trim();
  const parsedCoords=coordsFromGoogleUrl(mapUrl);
  if(parsedCoords&&parsedCoords.source!=="map-center"){
    if(!$("lat").value.trim())$("lat").value=parsedCoords.lat;
    if(!$("lng").value.trim())$("lng").value=parsedCoords.lng;
  }
  if(parsedCoords&&parsedCoords.source==="map-center"&&!$("lat").value.trim()&&!$("lng").value.trim()){
    if(confirm("URLから取得できたのは地図の表示中心の座標です。施設そのものの位置とは限りません。この座標を使いますか？")){
      $("lat").value=parsedCoords.lat;$("lng").value=parsedCoords.lng;
    }
  }
  const p={id:editingId||crypto.randomUUID(),name:$("name").value.trim(),category:$("category").value,status:$("status").value,address:$("address").value.trim(),url:$("url").value.trim(),officialUrl:$("officialUrl").value.trim(),lat:$("lat").value.trim(),lng:$("lng").value.trim(),duration:$("duration").value,cost:$("cost").value,routeNote:$("routeNote").value.trim(),memo:$("memo").value.trim()};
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

(() => {
'use strict';
const $=id=>document.getElementById(id);
const chengdu=[30.657,104.065];
const chengduSnapshot=[{"id":"node/1695929995","osmId":1695929995,"osmType":"NODE","lat":30.6529107,"lng":104.0647573,"name":"喔喔超市","kind":"grocery","address":""},{"id":"node/5215399121","osmId":5215399121,"osmType":"NODE","lat":30.6484146,"lng":104.0648754,"name":"7-Eleven","kind":"grocery","address":""},{"id":"node/5522063654","osmId":5522063654,"osmType":"NODE","lat":30.654628,"lng":104.0689687,"name":"全家","kind":"grocery","address":""},{"id":"node/5530333723","osmId":5530333723,"osmType":"NODE","lat":30.6529358,"lng":104.0691699,"name":"全家","kind":"grocery","address":""},{"id":"node/5614569516","osmId":5614569516,"osmType":"NODE","lat":30.6514751,"lng":104.0572873,"name":"全家 FamilyMart","kind":"grocery","address":""},{"id":"node/5699819113","osmId":5699819113,"osmType":"NODE","lat":30.6596141,"lng":104.0521294,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/5732005599","osmId":5732005599,"osmType":"NODE","lat":30.6568142,"lng":104.0568263,"name":"舞东风","kind":"grocery","address":""},{"id":"node/6488052285","osmId":6488052285,"osmType":"NODE","lat":30.6562944,"lng":104.0578846,"name":"罗森","kind":"grocery","address":""},{"id":"node/6711370027","osmId":6711370027,"osmType":"NODE","lat":30.6548346,"lng":104.0629227,"name":"全家","kind":"grocery","address":""},{"id":"node/6711390735","osmId":6711390735,"osmType":"NODE","lat":30.6558131,"lng":104.0639437,"name":"全家","kind":"grocery","address":""},{"id":"node/9757710568","osmId":9757710568,"osmType":"NODE","lat":30.6581307,"lng":104.0541677,"name":"李记小超市","kind":"grocery","address":""},{"id":"node/10059204548","osmId":10059204548,"osmType":"NODE","lat":30.654702,"lng":104.0624035,"name":"全家","kind":"grocery","address":""},{"id":"node/10914424326","osmId":10914424326,"osmType":"NODE","lat":30.6674431,"lng":104.0739171,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/10914424327","osmId":10914424327,"osmType":"NODE","lat":30.6665387,"lng":104.0702693,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/11167155418","osmId":11167155418,"osmType":"NODE","lat":30.6612993,"lng":104.0696769,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/11745031856","osmId":11745031856,"osmType":"NODE","lat":30.6613735,"lng":104.0554624,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/11745031857","osmId":11745031857,"osmType":"NODE","lat":30.6563171,"lng":104.0695521,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/11745031858","osmId":11745031858,"osmType":"NODE","lat":30.6662832,"lng":104.0690478,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/12069198854","osmId":12069198854,"osmType":"NODE","lat":30.6663395,"lng":104.0677777,"name":"吉特便利店","kind":"grocery","address":""},{"id":"node/12407432846","osmId":12407432846,"osmType":"NODE","lat":30.6514732,"lng":104.0576805,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/12407432847","osmId":12407432847,"osmType":"NODE","lat":30.6521236,"lng":104.0598884,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/12545807807","osmId":12545807807,"osmType":"NODE","lat":30.6620672,"lng":104.0549185,"name":"高济药房（少城路店）","kind":"other","address":""},{"id":"node/12545807902","osmId":12545807902,"osmType":"NODE","lat":30.6611161,"lng":104.057975,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/12794534601","osmId":12794534601,"osmType":"NODE","lat":30.6479983,"lng":104.0765802,"name":"全家","kind":"grocery","address":""},{"id":"node/12809939012","osmId":12809939012,"osmType":"NODE","lat":30.6546021,"lng":104.0543636,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/13131227613","osmId":13131227613,"osmType":"NODE","lat":30.6560997,"lng":104.0581269,"name":"顺个路超市","kind":"grocery","address":""},{"id":"node/13173736942","osmId":13173736942,"osmType":"NODE","lat":30.6679064,"lng":104.0578309,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/13766117783","osmId":13766117783,"osmType":"NODE","lat":30.6590991,"lng":104.0667771,"name":"7-Eleven","kind":"grocery","address":""},{"id":"node/14031001307","osmId":14031001307,"osmType":"NODE","lat":30.654461,"lng":104.0609335,"name":"舞东风","kind":"grocery","address":""},{"id":"node/14189498175","osmId":14189498175,"osmType":"NODE","lat":30.6568052,"lng":104.0590856,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/14189498177","osmId":14189498177,"osmType":"NODE","lat":30.6570827,"lng":104.0615108,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/14189498178","osmId":14189498178,"osmType":"NODE","lat":30.6577933,"lng":104.0629586,"name":"全家","kind":"grocery","address":""},{"id":"node/14232230326","osmId":14232230326,"osmType":"NODE","lat":30.6594286,"lng":104.065617,"name":"全又佳便利店","kind":"grocery","address":""},{"id":"node/14232251784","osmId":14232251784,"osmType":"NODE","lat":30.6519422,"lng":104.0705803,"name":"红旗连锁","kind":"grocery","address":""},{"id":"node/14232257813","osmId":14232257813,"osmType":"NODE","lat":30.6663227,"lng":104.0534017,"name":"罗森","kind":"grocery","address":""},{"id":"node/14232259496","osmId":14232259496,"osmType":"NODE","lat":30.6542231,"lng":104.0761571,"name":"罗森","kind":"grocery","address":""},{"id":"node/14232265122","osmId":14232265122,"osmType":"NODE","lat":30.6507635,"lng":104.0715219,"name":"罗森","kind":"grocery","address":""},{"id":"node/14232277418","osmId":14232277418,"osmType":"NODE","lat":30.6579279,"lng":104.0732033,"name":"洽小可","kind":"grocery","address":""},{"id":"node/14232285733","osmId":14232285733,"osmType":"NODE","lat":30.6614892,"lng":104.068042,"name":"全家","kind":"grocery","address":""}];
const kindNames={grocery:'超市',hair:'理发店',other:'生活服务'};
const money=n=>new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'}).format(n/100);
const date=()=>{const now=new Date();return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');};
let month = date().slice(0, 7);
let householdId = "";
let regionKey = "";
let data = { stores: [], quotes: {}, months: {} };
let monthly = { items: [] };
let ledger = null;
const save = () => {
  if (!regionKey) return;
  try { localStorage.setItem(regionKey, JSON.stringify(data)); }
  catch { $('map-note').textContent = "浏览器无法保存数据。本次输入会在关闭页面后丢失。"; }
};
const amount=v=>Math.round(Number(v)*100);
const message=(id,str)=>{$(id).textContent=str;};
const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(text,fn)=>{const e=element('button',text,'btn');e.type='button';e.addEventListener('click',fn);return e;};

const map=L.map('map',{scrollWheelZoom:false,minZoom:4,maxZoom:19}).setView(chengdu,14);
const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
let tileFailed=false;
let usingAmap=true, amapKeyword='超市';
tiles.on('tileerror',()=>{
  if(tileFailed)return;
  tileFailed=true;
  if(!usingAmap)message('map-note','账本地图底图暂时无法加载，仍可使用商家列表和预算。');
});
const pins=L.layerGroup().addTo(map);
let filter='all', online=chengduSnapshot, selected=null, publicQuotes=[], checked='', searchEpoch=0, priceEpoch=0;
const cache=new Map(), storePrices=new Map(), knownStores=new Map();
let focusSpot={lat:chengdu[0],lng:chengdu[1]};
const km=(a,b)=>{
  const r=Math.PI/180,dLat=(b.lat-a.lat)*r,dLon=(b.lng-a.lng)*r;
  const s=Math.sin(dLat/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dLon/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,s)));
};
const distance=d=>d<1?Math.round(d*1000)+' 米':d.toFixed(1)+' 公里';

// Convert browser and OpenStreetMap coordinates (WGS84) for the GCJ-02 map in China.
function amapCoordinates({lat,lng}){
  if(lng<72.004||lng>137.8347||lat<0.8293||lat>55.8271)return {lat,lng};
  const x=lng-105, y=lat-35, pi=Math.PI;
  const common=(20*Math.sin(6*x*pi)+20*Math.sin(2*x*pi))*2/3;
  const latitudeOffset=-100+2*x+3*y+0.2*y*y+0.1*x*y+0.2*Math.sqrt(Math.abs(x))+common
    +(20*Math.sin(y*pi)+40*Math.sin(y*pi/3)+160*Math.sin(y*pi/12)+320*Math.sin(y*pi/30))*2/3;
  const longitudeOffset=300+x+2*y+0.1*x*x+0.1*x*y+0.1*Math.sqrt(Math.abs(x))+common
    +(20*Math.sin(x*pi)+40*Math.sin(x*pi/3)+150*Math.sin(x*pi/12)+300*Math.sin(x*pi/30))*2/3;
  const rad=lat*pi/180, eccentricity=0.006693421622965943;
  const magic=1-eccentricity*Math.sin(rad)**2, semiMajorAxis=6378245;
  return {
    lat:lat+latitudeOffset*180/(semiMajorAxis*(1-eccentricity)/magic**1.5*pi),
    lng:lng+longitudeOffset*180/(semiMajorAxis/Math.sqrt(magic)*Math.cos(rad)*pi),
  };
}
function updateAmap(){
  const center=map.wrapLatLng(map.getCenter());
  const point=amapCoordinates({lat:Number(center.lat.toFixed(3)),lng:Number(center.lng.toFixed(3))});
  const url=new URL('https://www.amap.com/ssr/embed/search');
  url.search=new URLSearchParams({keyword:amapKeyword,lng:point.lng.toFixed(5),lat:point.lat.toFixed(5),radius:'2000',zoom:'14',platform:'pc',src:'rongcheng-family-ledger'}).toString();
  if($('amap').src!==url.href)$('amap').src=url.href;
  $('amap-link').href=url.href;
  message('map-note','高德地图 · 搜索所选位置周围约 2 公里的'+amapKeyword+'。');
}
function showMap(amap, refresh=true){
  const center=map.getCenter();
  usingAmap=amap;
  $('amap-mode').setAttribute('aria-pressed',String(amap));
  $('ledger-map-mode').setAttribute('aria-pressed',String(!amap));
  for(const id of ['amap','amap-filters','amap-link','amap-store-help'])$(id).hidden=!amap;
  for(const id of ['map','ledger-map-controls','ledger-stores'])$(id).hidden=amap;
  if(amap){
    if(map.hasLayer(tiles))map.removeLayer(tiles);
    updateAmap();
    return;
  }
  map.invalidateSize({pan:false});
  map.setView(center,map.getZoom(),{animate:false});
  if(!map.hasLayer(tiles))tiles.addTo(map);
  message('map-note',tileFailed?'账本地图底图暂时无法加载，仍可使用商家列表和预算。':'账本地图 · 拖动地图后，点「搜索地图中心」更新下方商家。');
  if(refresh&&km(focusSpot,map.wrapLatLng(center))>0.1)findStores();
}
function setSearchCenter(center,zoom){
  map.setView(center,zoom,{animate:false});
  if(usingAmap)updateAmap();else findStores();
}

const supplier=async (url,options={})=>{
  const response=await fetch(url,{...options,signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error(String(response.status));
  return response.json();
};
const kind=t=>['supermarket','convenience','grocery'].includes(t.shop)?'grocery':t.shop==='hairdresser'?'hair':t.amenity==='pharmacy'||['laundry','dry_cleaning','beauty'].includes(t.shop)?'other':null;
function places(values){
  const nodes=new Map(values.filter(o=>o.type==='node').map(o=>[o.id,o]));
  return values.flatMap(e=>{
    const t=e.tags||{}, k=kind(t);
    if(!k)return [];
    const pts=(e.nodes||[]).map(n=>nodes.get(n)).filter(Boolean);
    const point=e.center||(e.lat!=null?e:pts.length?{lat:pts.reduce((a,p)=>a+p.lat,0)/pts.length,lon:pts.reduce((a,p)=>a+p.lon,0)/pts.length}:null);
    const name=t['name:zh']||t.name||t.brand||t.operator;
    if(!point||!name||!Number.isFinite(point.lat)||!Number.isFinite(point.lon))return [];
    return [{id:e.type+'/'+e.id,osmId:e.id,osmType:e.type.toUpperCase(),lat:point.lat,lng:point.lon,name,kind:k,address:[t['addr:district'],t['addr:street'],t['addr:housenumber']].filter(Boolean).join(' ')}];
  });
}
async function findStores(){
  const epoch=++searchEpoch;
  const c=map.getCenter();
  if(Math.abs(c.lat)>85){message('shops-status','这个区域暂不支持搜索。');return;}
  const lat=Number(c.lat.toFixed(3)), lon=Number(L.Util.wrapNum(c.lng,[-180,180]).toFixed(3));
  focusSpot={lat,lng:lon};
  message('shops-status','正在搜索周围约 2 公里的商家…');
  const key=lat+':'+lon;
  const hit=cache.get(key);
  if(hit&&Date.now()-hit.at<300000){online=hit.items;showSearch();return;}
  const query='[out:json][timeout:8];(nwr(around:2000,'+lat+','+lon+')["shop"~"^(supermarket|convenience|grocery|hairdresser|laundry|dry_cleaning|beauty)$"];nwr(around:2000,'+lat+','+lon+')["amenity"="pharmacy"];);out center 120;';
  const osm='https://overpass-api.de/api/interpreter?'+new URLSearchParams({data:query});
  try {
    let raw;
    try {raw=await supplier(osm);if(!Array.isArray(raw.elements)||raw.remark)throw new Error('Partial map result');}
    catch {
      if(epoch!==searchEpoch)return;
      const backup='https://overpass.private.coffee/api/interpreter?'+new URLSearchParams({data:query});
      raw=await supplier(backup);
      if(!Array.isArray(raw.elements)||raw.remark)throw new Error('Missing map result');
    }
    if(epoch!==searchEpoch)return;
    online=places(raw.elements);
    cache.set(key,{at:Date.now(),items:online});
    if(cache.size>24)cache.delete(cache.keys().next().value);
    showSearch();
  } catch {
    if(epoch!==searchEpoch)return;
    online=km({lat:chengdu[0],lng:chengdu[1]},focusSpot)<0.5?chengduSnapshot:[];
    message('shops-status',online.length?'在线搜索暂不可用，正在显示成都天府广场附近的地图快照（2026-11-30）。':'暂时无法获取附近商家。可以稍后重试，或添加你知道的门店。');
    renderShops();
  }
}
function showSearch(){
  message('shops-status',online.length?'显示地图数据中找到的商家，距离为直线估算。':'这一区域暂无匹配商家。可以移动地图重试，或手动添加门店。');
  renderShops();
}
function renderShops(){
  pins.clearLayers();
  $('shops').replaceChildren();
  const list=[...online,...data.stores].map(s=>({...s,distance:km(focusSpot,s)}))
    .filter(s=>(filter==='all'||s.kind===filter)&&s.distance<=2.05)
    .sort((a,b)=>a.distance-b.distance).slice(0,40);
  if(!list.length){$('shops').append(element('p','没有可显示的商家。','empty'));return;}
  for(const s of list){
    knownStores.set(s.id,s);
    const mark=L.divIcon({className:'pin '+(s.kind==='hair'?'hair ':'')+(s.id===selected?.id?'selected':''),html:'<span aria-hidden="true">'+(s.kind==='hair'?'剪':s.kind==='grocery'?'超':'便')+'</span>',iconSize:[29,29],iconAnchor:[14,14]});
    L.marker([s.lat,s.lng],{icon:mark,title:s.name,alt:s.name}).addTo(pins).on('click',()=>pick(s));
    const item=element('button',null,'store');
    item.type='button';item.setAttribute('aria-pressed',s.id===selected?.id?'true':'false');
    const info=element('span');
    info.append(element('strong',s.name),element('small',kindNames[s.kind]+(s.osmId?'':' · 手动添加')));
    item.append(info,element('span',distance(s.distance)));
    item.addEventListener('click',()=>{map.panTo([s.lat,s.lng]);pick(s);});$('shops').append(item);
  }
}
async function pick(s){
  selected=s;publicQuotes=[];checked='';
  renderShops();
  renderPrices();
  await refreshPrices();
}
async function refreshPrices(){
  const s=selected, epoch=++priceEpoch;
  if(!s)return;
  if(s.kind!=='grocery'||!s.osmId){
    checked='可录入当前门店的报价和日期。';renderPrices();return;
  }
  checked='正在查询该门店的公开价格记录…';renderPrices();
  const query=new URLSearchParams({location_osm_id:s.osmId,location_osm_type:s.osmType,currency:'CNY',order_by:'-date',size:'20'});
  try{
    const result=await supplier('https://prices.openfoodfacts.org/api/v1/prices?'+query);
    if(epoch!==priceEpoch)return;
    const seen=new Set();
    publicQuotes=(result.items||[]).flatMap(q=>{
      const cents=amount(q.price), name=q.product_name||q.product?.product_name||q.category_tag?.split(':').pop();
      if(q.currency!=='CNY'||q.price==null||!name||!q.date||!Number.isSafeInteger(cents)||cents<0||String(q.location_osm_id)!==String(s.osmId)||String(q.location_osm_type).toUpperCase()!==s.osmType)return [];
      const unit=q.price_per==='KILOGRAM'?'公斤':q.price_per==='UNIT'?'件':'计价单位未提供';
      const id=q.product_code||q.category_tag||name;
      if(seen.has(id+'|'+unit))return [];
      seen.add(id+'|'+unit);
      return [{id:'price-'+q.id,cents,name,unit,code:q.product_code||null,date:q.date,source:'公开记录',link:'https://prices.openfoodfacts.org/prices/'+encodeURIComponent(q.id),confirmed:unit!=='计价单位未提供'}];
    });
    storePrices.set(s.id,publicQuotes);
    checked=publicQuotes.length?'公开价格以实际记录日期为准，结账前请向店家确认。':'这家门店暂无公开报价。';
  } catch {if(epoch!==priceEpoch)return;checked='公开报价暂时无法刷新。';}
  renderPrices();
}
function renderPrices(){
  if(!selected)return;
  const s=selected;
  for(const el of ['picked','kind','quote-actions'])$(el).hidden=false;
  message('picked',s.name);message('kind',kindNames[s.kind]);message('address',s.address||'');
  $('address').hidden=!s.address;
  $('add-price').hidden=!ledger;
  $('refresh-price').hidden=!(s.kind==='grocery'&&s.osmId);
  message('price-status',checked||'查看本店报价和记录日期。');
  $('prices').replaceChildren();
  for(const q of [...(data.quotes[s.id]||[]),...publicQuotes].slice(0,25)){
    const line=element('div',null,'quote'), info=element('div'), a=element('div',null,'amount');
    const meta=element('small',q.source+' · '+q.date+(q.date<date()?' · 历史记录':''));
    if(q.link){const link=element('a',' · 来源');link.href=q.link;link.target='_blank';link.rel='noopener';meta.append(link);}
    info.append(element('strong',q.name),meta);
    a.append(element('div',money(q.cents)+' / '+q.unit));
    if(q.confirmed!==false){if(ledger)a.append(button('计入计划',()=>planDialog(q,s)));if(comparable(q,s).length>1)a.append(button('比价',()=>compareDialog(q,s)));}
    line.append(info,a);
    $('prices').append(line);
  }
}
const normalize=str=>str.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
function comparable(q,s){
  if(s.kind!=='grocery')return [];
  const all=[];
  for(const store of knownStores.values()){
    if(store.kind!==s.kind||km(focusSpot,store)>2.05)continue;
    const records=[...(data.quotes[store.id]||[]),...(storePrices.get(store.id)||[])].filter(a=>{
      if(a.confirmed===false||normalize(a.unit)!==normalize(q.unit))return false;
      return q.code ? a.code===q.code : !a.code&&normalize(a.name)===normalize(q.name);
    }).sort((a,b)=>b.date.localeCompare(a.date));
    if(records.length)all.push({store,quote:records[0]});
  }
  return all.sort((a,b)=>a.quote.cents-b.quote.cents);
}
function compareDialog(q,s){
  message('compare-title',q.name+' · 报价对比');
  $('compare-items').replaceChildren();
  for(const {store,quote} of comparable(q,s)){
    const row=element('div',null,'quote'), info=element('div');
    info.append(element('strong',store.name),element('small',quote.source+' · '+quote.date));
    row.append(info,element('span',money(quote.cents)+' / '+quote.unit,'amount'));
    $('compare-items').append(row);
  }
  $('compare-dialog').showModal();
}
$('compare-close').addEventListener('click',()=>$('compare-dialog').close());
function renderPlan(){
  const total=monthly.items.reduce((sum,p)=>sum+p.cents*p.count,0);
  const budget = ledger?.budgetCents ?? 0, spent = ledger?.spentCents ?? 0;
  $('budget').value = ledger ? (budget / 100).toFixed(2) : '';
  $('spent').value = ledger ? (spent / 100).toFixed(2) : '';
  message('total',money(total));message('month',month.replace('-',' 年 ')+' 月 · 预计还要花');
  const balance=$('balance');
  balance.classList.remove('bad');
  $('meter').value=budget>0?(spent+total)/budget:0;
  if (!ledger) balance.textContent = '打开家庭账本中的地图，即可计算计划后的余额。';
  else {
    const left=budget-spent-total;
    balance.textContent=(left<0?'超出预算 ':'计划后剩余 ')+money(Math.abs(left));
    balance.classList.toggle('bad',left<0);
  }
  $('plan-items').replaceChildren();
  if(!monthly.items.length){$('plan-items').append(element('p','从报价中选择一项，填入本月预计购买次数或数量。','empty'));return;}
  for(const p of monthly.items){
    const row=element('div',null,'quote'), detail=element('div'), sum=element('div',null,'amount');
    detail.append(element('strong',p.name),element('small',p.shop+' · '+p.count+' '+p.unit+' × '+money(p.cents)),element('small',p.source+' · '+p.date));
    sum.append(element('div',money(p.cents*p.count)),button('移除',()=>{monthly.items=monthly.items.filter(a=>a.id!==p.id);save();renderPlan();}));
    row.append(detail,sum);$('plan-items').append(row);
  }
}
let submit=null;
const fields={
  store:'<label class="wide">门店名称<input name="name" required maxlength="80" placeholder="门店或分店名"></label><label>分类<select name="kind"><option value="grocery">超市</option><option value="hair">理发店</option><option value="other">生活服务</option></select></label><label>地址（可选）<input name="address" maxlength="120"></label><p class="hint wide">门店会标在账本地图的中心。要调整标注位置，请先切换到账本地图并拖动。</p>',
  quote:'<label class="wide">商品或服务<input name="name" required maxlength="80" placeholder="例如：鲜牛奶 1 升 / 基础剪发"></label><label>价格（元）<input name="price" type="number" inputmode="decimal" required min="0" max="1000000" step="0.01"></label><label>每个计价单位<input name="unit" required maxlength="20" placeholder="瓶、公斤、次"></label><label class="wide">报价日期<input name="date" type="date" required></label>',
  plan:'<label class="wide">本月计划数量<input name="count" type="number" required min="1" max="1000" step="1" value="1"></label>'
};
function edit(title,type,doSave){
  message('form-title',title);$('fields').innerHTML=fields[type];
  $('form-error').hidden=true;
  if(type==='quote'){const input=$('form').elements.namedItem('date');input.value=date();input.max=date();}
  submit=doSave;$('editor').showModal();
}
$('form').addEventListener('submit',e=>{
  e.preventDefault();
  try{submit(new FormData($('form')));save();$('editor').close();}
  catch(err){message('form-error',err.message);$('form-error').hidden=false;}
});
$('cancel').addEventListener('click',()=>$('editor').close());
const clean=(f,k)=>String(f.get(k)||'').trim();
function planDialog(q,s){edit('计入计划：'+q.name,'plan',f=>{
  monthly.items.push({...q,id:crypto.randomUUID(),shop:s.name,count:Number(f.get('count'))});renderPlan();
});}
$('add-store').addEventListener('click',()=>edit('添加商家','store',f=>{
  const name=clean(f,'name'), c=map.wrapLatLng(map.getCenter()); if(!name)throw Error('请输入门店名称。');
  const s={id:'local-'+crypto.randomUUID(),name,kind:clean(f,'kind'),address:clean(f,'address'),lat:c.lat,lng:c.lng};
  data.stores.push(s);focusSpot=c;filter='all';document.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind==='all')));
  showMap(false,false);
  message('shops-status','已添加门店，可为它记录报价。');pick(s);
}));
$('add-price').addEventListener('click',()=>edit('记录'+selected.name+'的报价','quote',f=>{
  const name=clean(f,'name'),unit=clean(f,'unit');
  if(!name||!unit)throw Error('请输入名称和计价单位。');
  const entry={id:crypto.randomUUID(),name,unit,cents:amount(f.get('price')),date:clean(f,'date'),source:'手动录入'};
  (data.quotes[selected.id]??=[]).unshift(entry);renderPrices();
}));
$('refresh-price').addEventListener('click',refreshPrices);
$('search').addEventListener('click',findStores);
$('reset').addEventListener('click',()=>setSearchCenter(chengdu,14));
$('amap-mode').addEventListener('click',()=>{if(!usingAmap)showMap(true);});
$('ledger-map-mode').addEventListener('click',()=>{if(usingAmap)showMap(false);});
$('amap-filters').addEventListener('click',e=>{
  const b=e.target.closest('[data-amap]');if(!b||b.dataset.amap===amapKeyword)return;
  amapKeyword=b.dataset.amap;
  $('amap-filters').querySelectorAll('[data-amap]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  updateAmap();
});
$('locate').addEventListener('click',()=>{
  if(!navigator.geolocation){message('map-note','浏览器无法使用定位。可切换账本地图，手动搜索其他区域。');return;}
  const l=$('locate');l.disabled=true;message('map-note','正在读取位置…');
  navigator.geolocation.getCurrentPosition(p=>{
    l.disabled=false;setSearchCenter([p.coords.latitude,p.coords.longitude],15);
    if(!usingAmap)message('map-note','已定位。下方显示所选区域的账本商家。');
  },()=>{l.disabled=false;message('map-note','未获取定位。可授权定位，或切换账本地图手动搜索。');},{enableHighAccuracy:false,timeout:8000,maximumAge:60000});
});
$('filters').addEventListener('click',e=>{
  const b=e.target.closest('[data-kind]');if(!b)return;
  filter=b.dataset.kind;document.querySelectorAll('[data-kind]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  renderShops();
});
function applyLedger(next) {
  if (next?.type !== "rongcheng-map:ledger" || typeof next.householdId !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(next.householdId)
    || typeof next.month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(next.month)
    || ![next.budgetCents, next.spentCents].every(n => Number.isSafeInteger(n) && n >= 0)) return false;

  const changedHousehold = next.householdId !== householdId;
  if (changedHousehold) {
    householdId = next.householdId;
    regionKey = "rongcheng-spending-map:v1:" + householdId;
    data = { stores: [], quotes: {}, months: {} };
    try {
      const raw = JSON.parse(localStorage.getItem(regionKey));
      if (raw && Array.isArray(raw.stores) && raw.quotes && raw.months) data = raw;
    } catch { /* A new store is available for this family. */ }
    knownStores.clear();
  }
  if (changedHousehold || next.month !== month) {
    $('editor').close();
    $('compare-dialog').close();
  }
  ledger = next;
  month = next.month;
  monthly = data.months[month] ??= { items: [] };
  $('add-store').hidden = false;
  renderShops();
  renderPrices();
  renderPlan();
  return true;
}
async function loadStandaloneLedger() {
  $('map-header').hidden = false;
  document.body.classList.add('standalone-map');
  const requestedMonth = new URLSearchParams(window.location.search).get('month');
  const monthQuery = requestedMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth)
    ? '?' + new URLSearchParams({month: requestedMonth}).toString() : '';
  $('ledger-back').href = '/' + monthQuery;
  let code;
  try { code = localStorage.getItem('rongcheng-family-code'); } catch { /* The map can still browse places. */ }
  if (!code) {
    message('balance', '登录家庭账本后可在这里使用账期预算。');
    return;
  }
  message('balance', '正在读取账期预算…');
  const options = {headers: {Authorization: 'Bearer ' + code}, cache: 'no-store', redirect: 'error'};
  try {
    const [home, summary] = await Promise.all([
      supplier('/api/household', options),
      supplier('/api/dashboard' + monthQuery, options),
    ]);
    if (localStorage.getItem('rongcheng-family-code') !== code || !applyLedger({
      type: 'rongcheng-map:ledger', householdId: home.household?.id, month: summary.dashboard?.month,
      budgetCents: summary.dashboard?.budgetCents, spentCents: summary.dashboard?.totalCents,
    })) throw new Error('Missing ledger details');
  } catch {
    message('balance', '暂时无法读取账期预算。可以继续找店，或返回账本后重试。');
  }
}
if (window.parent !== window) {
  window.addEventListener('message', event => {
    if (event.origin === window.location.origin && event.source === window.parent) applyLedger(event.data);
  });
  const tellParent = (type, detail = {}) => window.parent.postMessage({ type, ...detail }, window.location.origin);
  tellParent("rongcheng-map:ready");
  let lastHeight = 0;
  new ResizeObserver(() => {
    const height = Math.ceil(document.querySelector("main").getBoundingClientRect().bottom) + 20;
    if (height === lastHeight) return;
    lastHeight = height;
    tellParent("rongcheng-map:height", { height });
  }).observe(document.querySelector("main"));
}
$('add-store').hidden = true;
message('shops-status',online.length?'正在显示成都天府广场附近的地图快照（2026-11-30）。可点“搜索地图中心”刷新。':'点“搜索地图中心”查询成都天府广场附近的门店。');
showMap(true);renderShops();renderPlan();
if (window.parent === window) void loadStandaloneLedger();
})();

import { flyerStoreId, localStores, type StoreId } from "../domain/promotion";
import type{PromotionDraft,PromotionFlyer,PromotionItem}from"../domain/promotion";import{getDB,getSetting,setSetting}from"./db";
const ACTIVE_KEY="activePromotionFlyerId",id=()=>crypto.randomUUID();
const safeTime=(f:PromotionFlyer)=>{const n=Date.parse(f.importedAt??"");return Number.isFinite(n)?n:0};
const stockholmToday=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Stockholm"}).format(new Date());
function isCalendarDate(value:unknown):value is string {
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const parsed=new Date(value);
 return Number.isFinite(+parsed)&&parsed.toISOString().slice(0,10)===value;
}
export const isExpiredFlyer=(flyer:Pick<PromotionFlyer,"validTo">,today=stockholmToday())=>isCalendarDate(flyer.validTo)&&flyer.validTo<today;

export async function listPromotionFlyers(today=stockholmToday()){
 const db=await getDB();
 const tx=db.transaction(["promotions","promotionFlyers","settings"],"readwrite");
 const flyerStore=tx.objectStore("promotionFlyers"),settings=tx.objectStore("settings");
 const flyers=(await flyerStore.getAll() as PromotionFlyer[]).filter(flyer=>flyer&&typeof flyer.id==="string");
 const expired=new Set(flyers.filter(flyer=>flyer.status==="confirmed"&&isExpiredFlyer(flyer,today)).map(flyer=>flyer.id));
 if(expired.size){
  const promotions=tx.objectStore("promotions");
  let cursor=await promotions.openCursor();
  while(cursor){
   if(expired.has((cursor.value as PromotionItem).flyerId))await cursor.delete();
   cursor=await cursor.continue();
  }
  for(const id of expired)await flyerStore.delete(id);
  const active=await settings.get(ACTIVE_KEY);
  if(typeof active==="string"&&expired.has(active))await settings.delete(ACTIVE_KEY);
 }
 await tx.done;
 return flyers.filter(flyer=>!expired.has(flyer.id)).sort((a,b)=>safeTime(b)-safeTime(a));
}
export async function savePromotionWeek(input:{flyer:Omit<PromotionFlyer,"promotionItemIds">;items:Array<PromotionDraft&{id?:string}>}){const db=await getDB(),now=new Date().toISOString(),flyerId=input.flyer.id||id(),items:PromotionItem[]=input.items.map(item=>({...item,id:item.id&&item.id!==flyerId?item.id:id(),flyerId,createdAt:now,updatedAt:now})),flyer:PromotionFlyer={...input.flyer,id:flyerId,importedAt:input.flyer.importedAt||now,promotionItemIds:items.map(x=>x.id)};const tx=db.transaction(["promotions","promotionFlyers","settings"],"readwrite");for(const item of(await tx.objectStore("promotions").getAll()as PromotionItem[]).filter(x=>x.flyerId===flyer.id))await tx.objectStore("promotions").delete(item.id);for(const item of items)await tx.objectStore("promotions").put(item,item.id);await tx.objectStore("promotionFlyers").put(flyer,flyer.id);await tx.objectStore("settings").put(flyer.id,ACTIVE_KEY);await tx.done;return{flyer,items}}
export async function getPromotionItems(flyerId:string){return((await(await getDB()).getAll("promotions"))as PromotionItem[]).filter(x=>x.flyerId===flyerId)}
export async function findFlyerByFingerprint(fingerprint:string,storeId?:StoreId){return(await listPromotionFlyers()).find(x=>x.fingerprint===fingerprint&&(!storeId||flyerStoreId(x)===storeId))}
export async function getActiveFlyerId(){const flyers=await listPromotionFlyers(),stored=await getSetting<string>(ACTIVE_KEY);if(stored&&flyers.some(x=>x.id===stored))return stored;const fallback=flyers[0]?.id;if(fallback)await setSetting(ACTIVE_KEY,fallback);return fallback}
export async function activatePromotionFlyer(flyerId:string){if(!(await listPromotionFlyers()).some(x=>x.id===flyerId))throw new Error("Reklambladet finns inte.");await setSetting(ACTIVE_KEY,flyerId)}
export async function deletePromotionFlyer(flyerId:string){const db=await getDB(),active=await getActiveFlyerId(),tx=db.transaction(["promotions","promotionFlyers","settings"],"readwrite");for(const item of(await tx.objectStore("promotions").getAll()as PromotionItem[]).filter(x=>x.flyerId===flyerId))await tx.objectStore("promotions").delete(item.id);await tx.objectStore("promotionFlyers").delete(flyerId);if(active===flyerId)await tx.objectStore("settings").delete(ACTIVE_KEY);await tx.done;if(active===flyerId){const fallback=(await listPromotionFlyers())[0];if(fallback)await setSetting(ACTIVE_KEY,fallback.id)}}
export async function getActivePromotionWeek(){const flyerId=await getActiveFlyerId();if(!flyerId)return;const flyer=(await listPromotionFlyers()).find(x=>x.id===flyerId);return flyer?{flyer,items:(await getPromotionItems(flyer.id)).map(x=>({...x,normalizedName:canonicalName(x.displayName)}))}:undefined}
export async function getSelectedPromotionWeeks(storeIds: readonly StoreId[], today = stockholmToday()) {
 const flyers = await listPromotionFlyers(today), activeId = await getSetting<string>(ACTIVE_KEY);
 const selected = storeIds.flatMap(storeId => {
  const eligible = flyers.filter(flyer => flyerStoreId(flyer) === storeId && flyer.status === "confirmed"
   && (!flyer.validFrom || flyer.validFrom <= today) && (!flyer.validTo || flyer.validTo >= today));
  const flyer = eligible.find(candidate => candidate.id === activeId) ?? eligible[0];
  return flyer ? [flyer] : [];
 });
 const groups = await Promise.all(selected.map(async flyer => {
  const storeName = flyer.storeId ? localStores.find(store => store.id === flyer.storeId)?.name : undefined;
  return (await getPromotionItems(flyer.id)).filter(item => !item.ignored).map(item => ({...item, storeName, normalizedName: canonicalName(item.displayName)}));
 }));
 return {flyer: selected[0], items: groups.flat()};
}
const canonicalName=(value:string)=>value.trim().toLocaleLowerCase("sv-SE").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ");

import { render,screen,within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach,describe,expect,it } from "vitest";
import { emptyRecipe } from "../domain/recipe";
import { emptyPromotion } from "../domain/promotion";
import { EMPTY_MACRO_FILTERS,emptyWeeklySelections,type MealCategory,type WeeklyPlan,type WeeklyRecommendation } from "../domain/weeklyPlan";
import { resetDBConnectionForTests } from "../storage/db";
import { saveRecipe } from "../storage/recipes";
import { savePromotionWeek } from "../storage/promotions";
import { saveWeeklyPlan } from "../storage/weeklyPlans";
import { buildShoppingList,makeWeeklySelection } from "../weekly/generator";
import { WeeklyGenerator } from "./WeeklyGenerator";

const title="Krämig kycklingpasta med en mycket lång titel som måste radbrytas på mobil";

beforeEach(async()=>{
 localStorage.clear();
 await resetDBConnectionForTests();
 await new Promise<void>((resolve,reject)=>{const request=indexedDB.deleteDatabase("meal-prep");request.onsuccess=()=>resolve();request.onerror=()=>reject(request.error)});
});

async function seedRecipe(){
 await saveRecipe({...emptyRecipe(),title,sourceType:"manual",originalServings:4,servings:4,mealTypes:["Lunch"],primaryProtein:"Kyckling",caloriesPerServing:600,proteinGramsPerServing:45,carbsGramsPerServing:60,fatGramsPerServing:20,ingredients:[{id:"i",name:"Kycklingfilé",quantity:"800",unit:"g"}],instructions:[]});
}
async function seedLunch(title:string,ingredients:string[]){await saveRecipe({...emptyRecipe(),title,sourceType:"manual",originalServings:4,servings:4,mealTypes:["Lunch"],primaryProtein:title,caloriesPerServing:600,proteinGramsPerServing:45,carbsGramsPerServing:60,fatGramsPerServing:20,ingredients:ingredients.map((name,index)=>({id:`${title}-${index}`,name,quantity:"1",unit:"st"})),instructions:[]})}

describe("weekly campaign and planner UI",()=>{
 it("matches the chicken mince offer only to the mince recipe in weekly suggestions",async()=>{
  await seedLunch("Filérätt",["Kyckling filé"]);
  await seedLunch("Färsrätt",["Kycklingfärs"]);
  await savePromotionWeek({flyer:{id:"mince",store:"Willys",fileName:"fars.pdf",fingerprint:"mince",importedAt:new Date().toISOString(),analysisVersion:"flyer-v1",provider:"manual",status:"confirmed"},items:[{...emptyPromotion(),displayName:"Färs av kycklingfilé",normalizedName:"kycklingfilé",price:49.9,priceType:"perUnit"}]});
  render(<WeeklyGenerator/>);
  await userEvent.click(await screen.findByRole("button",{name:"GENERERA FÖRSLAG"}));
  const lunch=(await screen.findByRole("button",{name:/Lunch.*0 recept valda/i})).closest("section")!;
  const cards=[...lunch.querySelectorAll<HTMLElement>(".recommendation-card")];
  expect(within(cards[0]).getByText("Färsrätt")).toBeInTheDocument();
  expect(within(cards[0]).getByText(/1 kampanjvara/)).toBeInTheDocument();
  expect(within(cards[1]).getByText("Filérätt")).toBeInTheDocument();
  expect(within(cards[1]).getByText("Inga kampanjträffar")).toBeInTheDocument();
 });
 it("shows one compact campaign row and no duplicate protein reason",async()=>{
  await seedRecipe();
  const promotion={...emptyPromotion(),displayName:"Kycklingfilé",normalizedName:"kycklingfile",price:89.9,priceType:"perKg"as const};
  await savePromotionWeek({flyer:{id:"f",store:"Willys",fileName:"vecka.pdf",fingerprint:"fp",importedAt:new Date().toISOString(),analysisVersion:"flyer-v1",provider:"OpenAI",status:"confirmed"},items:[promotion]});
  render(<WeeklyGenerator/>);await userEvent.click(await screen.findByRole("button",{name:"GENERERA FÖRSLAG"}));
  expect(await screen.findAllByText("Bäst match för veckan")).not.toHaveLength(0);
  expect(screen.getAllByText(/Kycklingfilé — 89,9 kr\/kg/).length).toBeGreaterThan(0);
  expect(screen.getAllByRole("button",{name:"VÄLJ"}).length).toBeGreaterThan(0);
  expect(screen.queryByText("45 g protein")).not.toBeInTheDocument();
  const card=screen.getAllByText(title)[0].closest("article")!;
  expect(within(card).getByRole("button",{name:"VÄLJ"}).closest(".recommendation-card-heading")).not.toBeNull();
 });

 it("lets the user register weekly home ingredients before recommendations are ranked",async()=>{
  await seedRecipe();const user=userEvent.setup();render(<WeeklyGenerator/>);expect(await screen.findByRole("heading",{name:"Vad har du hemma den här veckan?"})).toBeInTheDocument();expect(screen.queryByLabelText("Plats hemma")).not.toBeInTheDocument();await user.type(screen.getByRole("textbox",{name:"Vara hemma"}),"Kyckling");await user.clear(screen.getByRole("spinbutton",{name:"Mängd hemma"}));await user.type(screen.getByRole("spinbutton",{name:"Mängd hemma"}),"800");await user.click(screen.getByRole("button",{name:"+ LÄGG TILL HEMMA"}));expect(await screen.findByText(/800 g · Använd först/)).toBeInTheDocument();
  await user.click(screen.getByRole("button",{name:"GENERERA FÖRSLAG"}));expect(await screen.findAllByRole("heading",{name:"Matchar hemma och kampanjer"})).not.toHaveLength(0);const card=(await screen.findAllByText(title)).map(node=>node.closest("article")).find(Boolean)!;expect(within(card).getByText("🏠 1 ingrediens hemma")).toBeInTheDocument();expect(within(card).getByText(/Kycklingfilé → Kyckling · använd först/)).toBeInTheDocument();
 });

 it("filters and sorts each meal category independently",async()=>{
  await seedLunch("Kycklingrätt",["Kycklingfilé"]);await seedLunch("Fläskrätt",["Fläskytterfilé"]);const user=userEvent.setup();render(<WeeklyGenerator/>);await user.click(await screen.findByRole("button",{name:"GENERERA FÖRSLAG"}));const lunch=(await screen.findByRole("button",{name:/Lunch.*0 recept valda/i})).closest("section")!,dinner=screen.getByRole("button",{name:/Middag.*0 recept valda/i}).closest("section")!,lunchFilter=within(lunch).getByRole("textbox",{name:"Filtrera lunchrecept"}),dinnerFilter=within(dinner).getByRole("textbox",{name:"Filtrera middagrecept"});await user.type(lunchFilter,"kyckling");expect(within(lunch).getByText("Kycklingrätt")).toBeInTheDocument();expect(within(lunch).queryByText("Fläskrätt")).not.toBeInTheDocument();expect(within(dinner).getByText("Kycklingrätt")).toBeInTheDocument();expect(within(dinner).getByText("Fläskrätt")).toBeInTheDocument();await user.type(dinnerFilter,"fläskfilé");expect(within(dinner).getByText("Fläskrätt")).toBeInTheDocument();expect(within(dinner).queryByText("Kycklingrätt")).not.toBeInTheDocument();expect(lunchFilter).toHaveValue("kyckling");await user.selectOptions(within(lunch).getByRole("combobox",{name:"Sortera lunchrecept"}),"protein");expect(within(lunch).getByText("Sorterade recept")).toBeInTheDocument();
 });

 it("keeps selection, portions and live macros when Lunch collapses and expands",async()=>{
  await seedRecipe();const user=userEvent.setup();render(<WeeklyGenerator/>);await user.click(await screen.findByRole("button",{name:"GENERERA FÖRSLAG"}));
  const lunchToggle=screen.getByRole("button",{name:/Lunch.*0 recept valda/i}),lunchSection=lunchToggle.closest("section")!;
  await user.click(within(lunchSection).getByRole("button",{name:"VÄLJ"}));
  const macroBar=screen.getByText("DAGLIGT SNITT").closest("aside")!;
  expect(within(macroBar).getByText(/🔥 600 \/ 2.?500 kcal/)).toBeInTheDocument();
  expect(within(lunchSection).getByText(/1 recept valda · 5 portioner/)).toBeInTheDocument();
  await user.click(screen.getByRole("button",{name:/Lunch.*1 recept valda/i}));
  expect(screen.queryByText("Ta bort valet")).not.toBeInTheDocument();
  expect(within(macroBar).getByText(/🔥 600 \/ 2.?500 kcal/)).toBeInTheDocument();
  await user.click(screen.getByRole("button",{name:/Lunch.*1 recept valda/i}));
  expect(screen.getByText("Ta bort valet")).toBeInTheDocument();
  await user.click(screen.getByRole("button",{name:`Öka portioner ${title}`}));
  expect(within(macroBar).getByText(/🔥 720 \/ 2.?500 kcal/)).toBeInTheDocument();
  expect(screen.getByRole("status",{name:`portioner ${title}`})).toHaveTextContent("6");
 });

 it("previews smart scaling before approval and supports expand or collapse all",async()=>{
  await seedRecipe();const user=userEvent.setup();render(<WeeklyGenerator/>);await user.click(await screen.findByRole("button",{name:"GENERERA FÖRSLAG"}));const lunch=(await screen.findByRole("button",{name:/Lunch.*0 recept valda/i})).closest("section")!;await user.click(within(lunch).getByRole("button",{name:"VÄLJ"}));const macroBar=screen.getByText("DAGLIGT SNITT").closest("aside")!;
  const adjustmentTarget=screen.getByRole("spinbutton",{name:"Kalorimål för anpassningen"});await user.clear(adjustmentTarget);await user.type(adjustmentTarget,"2200");expect(screen.getByText(/300 kcal lämnas fritt/)).toBeInTheDocument();await user.click(screen.getByRole("button",{name:"ANPASSA MIN MATVECKA"}));expect(screen.getByText(/600 → 900 kcal\/dag mot målet 2200 kcal/)).toBeInTheDocument();expect(within(macroBar).getByText(/🔥 600 \/ 2.?500 kcal/)).toBeInTheDocument();await user.click(screen.getByRole("button",{name:"GODKÄNN FÖRSLAG"}));expect(within(macroBar).getByText(/🔥 900 \/ 2.?500 kcal/)).toBeInTheDocument();expect(screen.getByText("× 1.50")).toBeInTheDocument();
  await user.click(screen.getByRole("button",{name:"Minimera alla"}));expect(screen.getAllByRole("button",{expanded:false}).length).toBeGreaterThanOrEqual(4);expect(screen.queryByText("Ta bort valet")).not.toBeInTheDocument();await user.click(screen.getByRole("button",{name:"Visa alla"}));expect(screen.getByText("Ta bort valet")).toBeInTheDocument();
 });

 it("shows unique campaign counts, ingredient mappings and stable strongest-first order on every lunch card",async()=>{
  await seedLunch("Lunch A",["Kycklingfilé, strimlad","Basmatiris, kokt","Paprika","Crème fraîche"]);await seedLunch("Lunch B",["Kycklingfilé"]);await seedLunch("Lunch C",["Kokosmjölk"]);await seedLunch("Lunch D",["Kycklingfilé","Paprika","Crème fraîche"]);
  const offer=(id:string,displayName:string,price:number)=>({...emptyPromotion(),id,displayName,normalizedName:displayName.toLocaleLowerCase("sv-SE"),price,priceType:"perKg"as const});await savePromotionWeek({flyer:{id:"active",store:"Willys",fileName:"aktiv.pdf",fingerprint:"active-fp",importedAt:new Date().toISOString(),analysisVersion:"flyer-v1",provider:"OpenAI",status:"confirmed"},items:[offer("chicken-a","Garant Kycklingfilé Sverige ca 900 g",89.9),offer("chicken-b","Kycklingfilé Sverige ca 900 g",79.9),offer("rice","Garant Jasminris 1 kg",29.9),offer("pepper","Paprika mix 500 g",24.9),offer("fraiche","Crème Fraîche 34% 2 dl",15)]});
   const user=userEvent.setup();render(<WeeklyGenerator/>);await user.click(await screen.findByRole("button",{name:"GENERERA FÖRSLAG"}));const toggle=await screen.findByRole("button",{name:/Lunch.*0 recept valda/i}),section=toggle.closest("section")!,titles=()=>[...section.querySelectorAll(".recommendation-title")].map(node=>node.textContent);expect(titles()).toEqual(["Lunch D","Lunch A","Lunch B","Lunch C"]);
   const cards=[...section.querySelectorAll<HTMLElement>(".recommendation-card")],a=cards.find(card=>within(card).queryByText("Lunch A"))!,d=cards.find(card=>within(card).queryByText("Lunch D"))!,b=cards.find(card=>within(card).queryByText("Lunch B"))!,c=cards.find(card=>within(card).queryByText("Lunch C"))!;expect(within(a).getByText("💰 3 kampanjvaror")).toBeInTheDocument();expect(within(d).getByText("💰 3 kampanjvaror")).toBeInTheDocument();expect(within(b).getByText("💰 1 kampanjvara")).toBeInTheDocument();expect(within(c).getByText("Inga kampanjträffar")).toBeInTheDocument();const rows=[...a.querySelectorAll(".campaign-ingredients span")].map(node=>node.textContent);expect(rows).toHaveLength(3);expect(rows.some(row=>row?.includes("Basmatiris"))).toBe(false);expect(rows.filter(row=>row?.includes("Kycklingfilé"))).toEqual(["✓ Kycklingfilé, strimlad — 79,9 kr/kg"]);
   await user.click(toggle);expect(section.querySelectorAll(".recommendation-card")).toHaveLength(0);await user.click(toggle);expect(titles()).toEqual(["Lunch D","Lunch A","Lunch B","Lunch C"]);expect(within(section).getAllByText("💰 3 kampanjvaror")).toHaveLength(2);
 });

 it("previews full-week macros in change mode, cancels cleanly and confirms consistently",async()=>{
  const replacement=await saveRecipe({...emptyRecipe(),title:"Middag ny",sourceType:"manual",originalServings:5,servings:5,mealTypes:["Middag"],primaryProtein:"Kyckling",caloriesPerServing:900,proteinGramsPerServing:65,carbsGramsPerServing:85,fatGramsPerServing:28,ingredients:[{id:"new-i",name:"Potatis",quantity:"1000",unit:"g"}],instructions:[]});
  const rec=(id:string,category:MealCategory,calories:number,protein:number,carbs:number,fat:number,ingredient:string):WeeklyRecommendation=>({id,category,title:id,sourceName:"Mina recept",sourceUrl:"",sourceType:"personal",calories,protein,carbs,fat,servings:5,originalServings:5,ingredients:[{name:ingredient,quantity:"500",unit:"g"}],primaryProtein:id,cuisine:"",favorite:false,score:0,campaignRelevance:0,reasons:[]});
  const selections=emptyWeeklySelections(),values:[MealCategory,number,number,number,number,string][]=[["breakfast",400,30,45,10,"Havregryn"],["lunch",600,50,65,18,"Ris"],["dinner",700,55,70,22,"Pasta"],["snack",300,20,30,8,"Kvarg"]];for(const[category,calories,protein,carbs,fat,ingredient]of values)selections[category]=[makeWeeklySelection(rec(category==="dinner"?"Middag original":category,category,calories,protein,carbs,fat,ingredient),5)];
  const plan={id:"active-week",createdAt:"2026-08-21T10:00:00.000Z",updatedAt:"2026-08-21T10:00:00.000Z",dietPhaseSnapshot:"maintenance",calorieTargetSnapshot:2500,macroFiltersSnapshot:EMPTY_MACRO_FILTERS,plannedDays:5,recommendations:{breakfast:[],lunch:[],dinner:[],snack:[]},selections,shoppingList:buildShoppingList(selections,[],[]),status:"finalized"}as WeeklyPlan;await saveWeeklyPlan(plan);
  const user=userEvent.setup();render(<WeeklyGenerator/>);const macroBar=(await screen.findByText("DAGLIGT SNITT")).closest("aside")!;expect(within(macroBar).getByText(/🔥 2.?000 \/ 2.?500 kcal/)).toBeInTheDocument();
  const originalCard=(await screen.findAllByText("Middag original")).map(node=>node.closest("article")).find(article=>article&&within(article).queryByRole("button",{name:"BYT"}))!;await user.click(within(originalCard).getByRole("button",{name:"BYT"}));await user.click(await screen.findByRole("button",{name:"FÖRHANDSVISA"}));expect(within(macroBar).getByText(/🔥 2.?200 \/ 2.?500 kcal/)).toBeInTheDocument();expect(within(macroBar).getByText("💪 165 g")).toBeInTheDocument();
  await user.click(screen.getByRole("button",{name:"Avbryt"}));expect(within(macroBar).getByText(/🔥 2.?000 \/ 2.?500 kcal/)).toBeInTheDocument();expect(screen.getAllByText("Middag original").length).toBeGreaterThan(0);
  await user.click(within(originalCard).getByRole("button",{name:"BYT"}));await user.click(await screen.findByRole("button",{name:"FÖRHANDSVISA"}));await user.click(screen.getByRole("button",{name:"BEKRÄFTA BYTE"}));expect(await within(macroBar).findByText(/🔥 2.?200 \/ 2.?500 kcal/)).toBeInTheDocument();expect((await screen.findAllByText(replacement.title)).length).toBeGreaterThan(0);expect(screen.queryAllByText("Middag original")).toHaveLength(0);
 });

 it("opens the weekly recipe with the exact scaled amount used by the shopping list",async()=>{
  const recipe:WeeklyRecommendation={id:"scaled-lunch",category:"lunch",title:"Skalad risrätt",sourceName:"Mina recept",sourceUrl:"",sourceType:"personal",calories:500,protein:40,carbs:60,fat:12,servings:5,originalServings:5,ingredients:[{name:"Ris",quantity:"500",unit:"g"}],instructions:["Koka riset.","Servera varmt."],primaryProtein:"Kyckling",cuisine:"",favorite:false,score:0,campaignRelevance:0,reasons:[]};
  const selections=emptyWeeklySelections(),selection={...makeWeeklySelection(recipe,4),portionScale:1.5};selections.lunch=[selection];const shoppingList=buildShoppingList(selections,[],[]),plan={id:"scaled-week",createdAt:"2026-10-11T10:00:00.000Z",updatedAt:"2026-10-11T10:00:00.000Z",dietPhaseSnapshot:"maintenance",calorieTargetSnapshot:2500,macroFiltersSnapshot:EMPTY_MACRO_FILTERS,plannedDays:5,recommendations:{breakfast:[],lunch:[recipe],dinner:[],snack:[]},selections,shoppingList,status:"finalized"}as WeeklyPlan;await saveWeeklyPlan(plan);
  const user=userEvent.setup();render(<WeeklyGenerator/>);const card=(await screen.findAllByText(recipe.title)).map(node=>node.closest("article")).find(article=>article&&within(article).queryByRole("button",{name:"VISA RECEPT"}))!;await user.click(within(card).getByRole("button",{name:"VISA RECEPT"}));
  expect(screen.getByRole("heading",{name:recipe.title})).toBeInTheDocument();expect(screen.getByText("× 1.50")).toBeInTheDocument();expect(screen.getByText("4 portioner")).toBeInTheDocument();const macros=screen.getByLabelText(`Makron per portion för ${recipe.title}`);expect(within(macros).getByText("750 kcal")).toBeInTheDocument();expect(within(macros).getByText("60 g")).toBeInTheDocument();expect(within(macros).getByText("90 g")).toBeInTheDocument();expect(within(macros).getByText("18 g")).toBeInTheDocument();expect(screen.getByText("3000 kcal")).toBeInTheDocument();const ingredientRow=screen.getByText("Ris").closest("li")!;expect(within(ingredientRow).getByText("600 g")).toBeInTheDocument();expect(screen.getByText("Koka riset.")).toBeInTheDocument();
  await user.click(screen.getAllByRole("button",{name:/TILLBAKA TILL VECKAN/})[0]);const shoppingRow=screen.getByText("Ris").closest("li")!;expect(within(shoppingRow).getByText("600 g")).toBeInTheDocument();
 });
});

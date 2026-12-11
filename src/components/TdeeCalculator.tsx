import { useState } from "react";
import { activityLevels, estimateTdee } from "../domain/tdee";

export function TdeeCalculator({ onApply }: { onApply: (calories: number) => void }) {
  const [values, setValues] = useState({ age: "", height: "", weight: "", sex: "", activity: "" });
  const [result, setResult] = useState<ReturnType<typeof estimateTdee>>();
  const number = (value: string) => value.trim() === "" ? NaN : Number(value.trim().replace(",", "."));
  function update(key: keyof typeof values, value: string) {
    setValues(current => ({ ...current, [key]: value }));
    setResult(undefined);
  }
  return <section className="settings-card">
    <h2>Energibehov (TDEE)</h2>
    <p>Uppskatta hur mycket energi du förbrukar per dag för att hålla vikten. För vuxna 19–78 år, inte vid graviditet eller amning.</p>
    <form onSubmit={event => {
      event.preventDefault();
      setResult(estimateTdee({ age: number(values.age), height: number(values.height), weight: number(values.weight),
        sex: values.sex, activity: number(values.activity) }));
    }}>
      <div className="target-grid">
        <label>Ålder (år)<input inputMode="numeric" required value={values.age} onChange={event => update("age", event.target.value)}/></label>
        <label>Längd (cm)<input inputMode="decimal" required value={values.height} onChange={event => update("height", event.target.value)}/></label>
        <label>Vikt (kg)<input inputMode="decimal" required value={values.weight} onChange={event => update("weight", event.target.value)}/></label>
        <label>Formelns könskoefficient<select required value={values.sex} onChange={event => update("sex", event.target.value)}>
          <option value="">Välj</option><option value="female">Kvinna</option><option value="male">Man</option>
        </select></label>
      </div>
      <label>Aktivitetsnivå<select required value={values.activity} onChange={event => update("activity", event.target.value)}>
        <option value="">Välj en typisk vecka</option>
        {activityLevels.map(level => <option value={level.factor} key={level.factor}>{level.label}</option>)}
      </select></label>
      <p className="help">Räkna in både vardagsrörelse och träning. Kroppsuppgifterna sparas inte.</p>
      <button className="secondary" type="submit">Beräkna energibehov</button>
    </form>
    {result === null ? <p role="alert">Kontrollera ålder (19–78 år), längd (100–250 cm), vikt (30–350 kg) och aktivitetsnivå.</p> : null}
    {result ? <div>
      <p role="status"><strong>Cirka {result.maintenance.toLocaleString("sv-SE")} kcal/dag för att hålla vikten</strong><br/>
      Uppskattad viloförbrukning: {result.resting.toLocaleString("sv-SE")} kcal/dag.</p>
      <p>Värdet är en startpunkt. Om vikten har varit stabil i flera veckor är ditt genomsnittliga faktiska energiintag ett bättre personligt riktmärke, förutsatt att det är tillförlitligt registrerat.</p>
      <button className="secondary" type="button" onClick={() => onApply(result.maintenance)}>Fyll i som kalorimål</button>
      <p className="help">Spara sedan kostprofilen. Protein, kolhydrater, fett och kostfas ändras inte.</p>
    </div> : null}
    <p className="help"><a href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noreferrer">Mifflin–St Jeor</a> för viloförbrukning, multiplicerad med en uppskattad aktivitetsnivå.</p>
  </section>;
}

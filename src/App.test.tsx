import { render,screen,waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach,describe,expect,it } from 'vitest'
import App from './App'
import { resetDBConnectionForTests } from './storage/db'
import { getActiveDietProfile } from './storage/personalization'
beforeEach(async()=>{location.hash='';await resetDBConnectionForTests();await new Promise<void>((resolve,reject)=>{const request=indexedDB.deleteDatabase('meal-prep');request.onsuccess=()=>resolve();request.onerror=()=>reject(request.error)})})
describe('Meal Prep',()=>{
 it('öppnar och fäller ihop kalkylatorn direkt från bottenmenyn',async()=>{
  const user=userEvent.setup();render(<App/>);
  await user.click(screen.getByRole('button',{name:'TDEE'}));
  expect(await screen.findByRole('heading',{name:'TDEE'})).toBeInTheDocument();
  const toggle=screen.getByRole('button',{name:'TDEE-kalkylator'});
  await user.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded','false');
  await user.click(toggle);
  expect(screen.getByRole('button',{name:'Beräkna energibehov'})).toBeVisible();
 });
 it('för över TDEE till kalorimålet först på begäran och sparar det via kostprofilen',async()=>{
  const user=userEvent.setup();
  render(<App/>);
  await user.click(screen.getByRole('button',{name:'Mer'}));
  await user.click(screen.getByRole('button',{name:'Öppna kostprofil'}));
  const target=await screen.findByLabelText('Kalorimål per dag');
  await user.type(screen.getByLabelText('Ålder (år)'),'30');
  await user.type(screen.getByLabelText('Längd (cm)'),'180');
  await user.type(screen.getByLabelText('Vikt (kg)'),'80');
  await user.selectOptions(screen.getByLabelText('Formelns könskoefficient'),'male');
  await user.selectOptions(screen.getByLabelText('Aktivitetsnivå'),'1.6');
  await user.click(screen.getByRole('button',{name:'Beräkna energibehov'}));
  expect(screen.getByText(/kcal\/dag för att hålla vikten/)).toBeInTheDocument();
  expect(target).toHaveValue(2500);
  await user.click(screen.getByRole('button',{name:'Fyll i som kalorimål'}));
  expect(target).toHaveValue(2850);
  expect((await getActiveDietProfile()).dailyCalories).toBe(2500);
  await user.click(screen.getByRole('button',{name:'Spara kostprofil'}));
  await screen.findByText('Allt är sparat lokalt.');
  expect((await getActiveDietProfile()).dailyCalories).toBe(2850);
 });
 it('öppnar Hemma utan platsval och sedan Kostprofil',async()=>{render(<App/>);await userEvent.click(screen.getByRole('button',{name:'Hemma'}));expect(screen.getByRole('heading',{name:'Hemma'})).toBeInTheDocument();expect(screen.queryByText('Frys')).not.toBeInTheDocument();expect(screen.queryByText('Kyl')).not.toBeInTheDocument();expect(screen.queryByText('Skafferi')).not.toBeInTheDocument();expect(screen.queryByLabelText('Plats')).not.toBeInTheDocument();await userEvent.click(screen.getByRole('button',{name:'Mer'}));await userEvent.click(screen.getByRole('button',{name:'Öppna kostprofil'}));expect(await screen.findByRole('heading',{name:'Kostprofil'})).toBeInTheDocument();expect(screen.getByText(/12.?500 kcal för 5 dagar/)).toBeInTheDocument()})
 it('använder Mina recept utan extern upptäcktsyta',async()=>{render(<App/>);await userEvent.click(screen.getByRole('button',{name:'Recept'}));expect(screen.getByText('Mina recept')).toBeInTheDocument();expect(screen.queryByText('Upptäck')).not.toBeInTheDocument()})
 it('navigerar mellan huvudvyerna',async()=>{render(<App/>);expect(await screen.findByRole('heading',{name:'Skapa veckans mat'})).toBeInTheDocument();await userEvent.click(screen.getByRole('button',{name:'Recept'}));expect(screen.getByText('Din receptbank är tom')).toBeInTheDocument();await userEvent.click(screen.getByRole('button',{name:'Favoriter'}));expect(screen.getByText('Inga recept matchar')).toBeInTheDocument()})
 it('sparar profilen permanent i IndexedDB',async()=>{const view=render(<App/>);await userEvent.click(screen.getByRole('button',{name:'Mer'}));const field=screen.getByLabelText('Namn');await waitFor(()=>expect(field).toBeEnabled());await userEvent.type(field,'Victor');await userEvent.click(screen.getByRole('button',{name:'Spara'}));expect(await screen.findByText('Namnet är sparat lokalt.')).toBeInTheDocument();view.unmount();render(<App/>);await waitFor(()=>expect(screen.getByLabelText('Namn')).toHaveValue('Victor'))})
 it('öppnar AI-bildimport från plusmenyn',async()=>{render(<App/>);await userEvent.click(screen.getByRole('button',{name:'Lägg till'}));const button=screen.getByRole('button',{name:/Importera från bilder/});expect(button).toBeEnabled();await userEvent.click(button);expect(await screen.findByRole('heading',{name:'Importera recept'})).toBeInTheDocument();expect(screen.getByText('Du bestämmer när bilder skickas')).toBeInTheDocument()})
})

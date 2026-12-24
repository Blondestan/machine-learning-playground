import '@fontsource/alegreya/400.css';
import '@fontsource/alegreya/700.css';
import '@fontsource/almendra/700.css';
import './style.css';
import { chosenTime } from './daylight';
import { Playground } from './playground';
import { chosenSeason, isSouthernZone, pickLayout, seasonOn } from './season';
import { Store } from './store/store';
import { layoutCount } from './world/scenery';

const { search } = window.location;
const isSouthern = isSouthernZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
const automatic = seasonOn(new Date(), isSouthern);
const chosen = chosenSeason(search);
const season = chosen ?? automatic;
const setting = {
  season,
  automatic,
  isAutomatic: chosen === null,
  seasonAt: (date: Date) => chosen ?? seasonOn(date, isSouthern),
  layout: pickLayout(search, layoutCount(season)),
  time: chosenTime(search),
};
void new Playground(setting, new Store(import.meta.env.VITE_STORE_URL ?? '')).start();

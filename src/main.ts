import '@fontsource/alegreya/400.css';
import '@fontsource/alegreya/700.css';
import '@fontsource/almendra/700.css';
import './style.css';
import { Playground } from './playground';
import { chosenSeason, isSouthernZone, pickLayout, seasonOn } from './season';
import { Store } from './store/store';
import { layoutCount } from './world/world';

const { search } = window.location;
const automatic = seasonOn(new Date(), isSouthernZone(Intl.DateTimeFormat().resolvedOptions().timeZone));
const chosen = chosenSeason(search);
const season = chosen ?? automatic;
const setting = { season, automatic, isAutomatic: chosen === null, layout: pickLayout(search, layoutCount(season)) };
void new Playground(setting, new Store(import.meta.env.VITE_STORE_URL ?? '')).start();

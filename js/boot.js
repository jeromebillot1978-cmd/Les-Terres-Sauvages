// Démarrage : la plateforme (Bridge) s'initialise d'abord, puis le moteur et le jeu se chargent.
import {platformInit,loadingProgress} from './platform.js';
await platformInit();const{startI18n}=await import('./i18n.js');startI18n();
loadingProgress(15);
await import('./main.js');

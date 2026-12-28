import { about, contact, podejscie, zakres } from './site';
import {
  bazaWiedzyPage,
  edukacja,
  kacikCzytelniczy,
  kacikFilmowy,
  sekcjeBazyWiedzy,
  tematyBazyWiedzy,
} from './baza-wiedzy';
import { kategoriePrzepisow, przepisy } from './przepisy';
import { produkty, produktyPage, sekcjeProduktow } from './produkty';
import { professions, wspolpraca } from './wspolpraca';
import { opinie, opiniePage } from './opinie';

export const singletons = {
  about,
  podejscie,
  zakres,
  contact,
  wspolpraca,
  produktyPage,
  bazaWiedzyPage,
  opiniePage,
};

export const collections = {
  edukacja,
  kacikCzytelniczy,
  kacikFilmowy,
  kategoriePrzepisow,
  przepisy,
  produkty,
  sekcjeProduktow,
  professions,
  sekcjeBazyWiedzy,
  tematyBazyWiedzy,
  opinie,
};

export { navigation } from './navigation';

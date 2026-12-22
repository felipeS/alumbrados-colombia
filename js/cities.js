import { medellin } from './city-a.js';
import { quimbaya, cartagena, bogota } from './city-b.js';
import { armenia, cali, villa, barranquilla } from './city-c.js';
import { manizales, pereira, tunja, bucaramanga } from './city-d.js';
import { rMedellin, rQuimbaya, rCartagena, rBogota } from './rooms-a.js';
import { rArmenia, rCali, rVilla, rBarranquilla } from './rooms-b.js';
import { rManizales, rPereira, rTunja, rBucaramanga } from './rooms-c.js';
// The order of the journey: each city, and the room inside its house.
export const CITIES = [[medellin, rMedellin], [quimbaya, rQuimbaya], [cartagena, rCartagena], [bogota, rBogota], [armenia, rArmenia], [cali, rCali], [villa, rVilla], [barranquilla, rBarranquilla], [manizales, rManizales], [pereira, rPereira], [tunja, rTunja], [bucaramanga, rBucaramanga]].map(([c, r]) => ({ ...c, room: { ...r, build: r.build } }));

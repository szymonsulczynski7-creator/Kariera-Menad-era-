import type { Player, Position } from '../types';

/**
 * Supplemental pool of REAL international footballers playing outside
 * the 15 European club leagues in the base database (e.g., MLS, Liga MX,
 * Saudi Pro League, K-League, South American / African leagues), or real
 * national team goalkeepers missing from those leagues.
 *
 * Used exclusively to complete authentic 23–26 player national team rosters
 * with zero fictional or mismatched-nationality players.
 */
interface RawNatPlayer {
  name: string;
  p: Position;
  o: number;
  a: number;
  num: number;
}

const RAW_SUPPLEMENTAL: Record<string, RawNatPlayer[]> = {
  // USA (MLS / non-EU clubs) — needs real GKs
  US: [
    { name: 'Matt Turner', p: 'B', o: 76, a: 32, num: 1 },
    { name: 'Ethan Horvath', p: 'B', o: 72, a: 31, num: 18 },
    { name: 'Patrick Schulte', p: 'B', o: 73, a: 25, num: 22 },
    { name: 'Zack Steffen', p: 'B', o: 73, a: 31, num: 13 },
  ],
  // Maroko — needs extra real GKs
  MA: [
    { name: 'Yassine Bounou', p: 'B', o: 84, a: 35, num: 1 },
    { name: 'Munir Mohamedi', p: 'B', o: 74, a: 37, num: 12 },
    { name: 'Mehdi Benabid', p: 'B', o: 70, a: 28, num: 22 },
  ],
  // Kolumbia — needs extra real GKs
  CO: [
    { name: 'Camilo Vargas', p: 'B', o: 78, a: 37, num: 12 },
    { name: 'David Ospina', p: 'B', o: 76, a: 38, num: 1 },
    { name: 'Álvaro Montero', p: 'B', o: 74, a: 31, num: 22 },
  ],
  // Algieria — needs real GKs
  DZ: [
    { name: 'Anthony Mandrea', p: 'B', o: 74, a: 29, num: 1 },
    { name: 'Alexis Guendouz', p: 'B', o: 72, a: 30, num: 16 },
    { name: 'Alexandre Oukidja', p: 'B', o: 73, a: 38, num: 23 },
  ],
  // Kamerun — needs real GKs
  CM: [
    { name: 'André Onana', p: 'B', o: 83, a: 30, num: 24 },
    { name: 'Devis Epassy', p: 'B', o: 72, a: 33, num: 16 },
    { name: 'Simon Ngapandouetnbu', p: 'B', o: 68, a: 23, num: 1 },
  ],
  // Mali — needs real GKs
  ML: [
    { name: 'Djigui Diarra', p: 'B', o: 74, a: 31, num: 16 },
    { name: 'Ismael Diawara', p: 'B', o: 71, a: 31, num: 1 },
    { name: 'Mamadou Samassa', p: 'B', o: 70, a: 36, num: 22 },
  ],
  // Ghana — needs extra real GKs
  GH: [
    { name: 'Lawrence Ati-Zigi', p: 'B', o: 75, a: 29, num: 1 },
    { name: 'Jojo Wollacott', p: 'B', o: 70, a: 30, num: 16 },
    { name: 'Abdul Manaf Nurudeen', p: 'B', o: 69, a: 27, num: 12 },
  ],
  // Bośnia i Hercegowina — needs extra real GKs
  BA: [
    { name: 'Nikola Vasilj', p: 'B', o: 75, a: 30, num: 1 },
    { name: 'Kenan Pirić', p: 'B', o: 72, a: 32, num: 12 },
    { name: 'Osman Hadžikić', p: 'B', o: 70, a: 30, num: 22 },
  ],
  // Korea Płd. — K-League / MLS / Middle East stars + real GKs
  KR: [
    { name: 'Jo Hyeon-woo', p: 'B', o: 76, a: 35, num: 21 },
    { name: 'Kim Seung-gyu', p: 'B', o: 75, a: 36, num: 1 },
    { name: 'Song Bum-keun', p: 'B', o: 71, a: 29, num: 12 },
    { name: 'Son Heung-min', p: 'N', o: 86, a: 34, num: 7 },
    { name: 'Hwang Hee-chan', p: 'N', o: 78, a: 30, num: 11 },
    { name: 'Hwang In-beom', p: 'P', o: 79, a: 30, num: 6 },
    { name: 'Cho Gue-sung', p: 'N', o: 75, a: 28, num: 9 },
    { name: 'Seol Young-woo', p: 'O', o: 74, a: 27, num: 22 },
    { name: 'Kim Young-gwon', p: 'O', o: 74, a: 36, num: 19 },
    { name: 'Jung Woo-young', p: 'P', o: 74, a: 36, num: 5 },
    { name: 'Kim Jin-su', p: 'O', o: 73, a: 34, num: 3 },
    { name: 'Paik Seung-ho', p: 'P', o: 73, a: 29, num: 8 },
    { name: 'Cho Yu-min', p: 'O', o: 73, a: 30, num: 14 },
    { name: 'Lee Myung-jae', p: 'O', o: 72, a: 33, num: 13 },
  ],
  // Węgry
  HU: [
    { name: 'Dénes Dibusz', p: 'B', o: 75, a: 36, num: 1 },
    { name: 'Péter Szappanos', p: 'B', o: 71, a: 35, num: 12 },
    { name: 'Barnabás Varga', p: 'N', o: 76, a: 32, num: 19 },
    { name: 'Roland Sallai', p: 'N', o: 78, a: 29, num: 20 },
    { name: 'Ádám Nagy', p: 'P', o: 73, a: 31, num: 8 },
    { name: 'Loïc Négo', p: 'O', o: 73, a: 35, num: 7 },
    { name: 'Endre Botka', p: 'O', o: 72, a: 32, num: 21 },
    { name: 'Ádám Lang', p: 'O', o: 72, a: 33, num: 2 },
    { name: 'Callum Styles', p: 'P', o: 72, a: 26, num: 17 },
    { name: 'Martin Ádám', p: 'N', o: 72, a: 32, num: 9 },
  ],
  // Walia
  WA: [
    { name: 'Danny Ward', p: 'B', o: 73, a: 33, num: 12 },
    { name: 'Adam Davies', p: 'B', o: 70, a: 34, num: 1 },
    { name: 'Karl Darlow', p: 'B', o: 71, a: 36, num: 21 },
    { name: 'Ethan Ampadu', p: 'P', o: 76, a: 26, num: 15 },
    { name: 'Kieffer Moore', p: 'N', o: 74, a: 34, num: 13 },
    { name: 'Aaron Ramsey', p: 'P', o: 73, a: 35, num: 10 },
    { name: 'Joe Rodon', p: 'O', o: 75, a: 29, num: 6 },
    { name: 'Jordan James', p: 'P', o: 73, a: 22, num: 17 },
    { name: 'Connor Roberts', p: 'O', o: 73, a: 31, num: 14 },
    { name: 'Chris Mepham', p: 'O', o: 73, a: 29, num: 22 },
  ],
  // Rumunia
  RO: [
    { name: 'Florin Niță', p: 'B', o: 74, a: 39, num: 1 },
    { name: 'Horațiu Moldovan', p: 'B', o: 73, a: 28, num: 12 },
    { name: 'Denis Alibec', p: 'N', o: 73, a: 35, num: 7 },
    { name: 'Denis Drăguș', p: 'N', o: 75, a: 27, num: 19 },
    { name: 'George Pușcaș', p: 'N', o: 72, a: 30, num: 9 },
    { name: 'Daniel Bîrligea', p: 'N', o: 74, a: 26, num: 11 },
    { name: 'Valentin Mihăilă', p: 'N', o: 74, a: 26, num: 13 },
    { name: 'Răzvan Marin', p: 'P', o: 76, a: 30, num: 18 },
    { name: 'Marius Marin', p: 'P', o: 74, a: 28, num: 6 },
    { name: 'Ianis Hagi', p: 'P', o: 74, a: 28, num: 10 },
    { name: 'Darius Olaru', p: 'P', o: 75, a: 28, num: 8 },
    { name: 'Nicușor Bancu', p: 'O', o: 73, a: 34, num: 11 },
  ],
  // Ekwador
  EC: [
    { name: 'Hernán Galíndez', p: 'B', o: 74, a: 39, num: 1 },
    { name: 'Moisés Ramírez', p: 'B', o: 72, a: 26, num: 12 },
    { name: 'Alexander Domínguez', p: 'B', o: 73, a: 39, num: 22 },
    { name: 'Enner Valencia', p: 'N', o: 78, a: 37, num: 13 },
    { name: 'Piero Hincapié', p: 'O', o: 81, a: 24, num: 3 },
    { name: 'Gonzalo Plata', p: 'N', o: 76, a: 26, num: 19 },
    { name: 'Ángelo Preciado', p: 'O', o: 75, a: 28, num: 17 },
    { name: 'Félix Torres', p: 'O', o: 75, a: 29, num: 2 },
    { name: 'Carlos Gruezo', p: 'P', o: 73, a: 31, num: 8 },
    { name: 'Alan Franco', p: 'P', o: 74, a: 28, num: 21 },
    { name: 'Kendry Páez', p: 'P', o: 74, a: 19, num: 10 },
    { name: 'Kevin Rodríguez', p: 'N', o: 73, a: 26, num: 11 },
  ],
  // Chile
  CL: [
    { name: 'Brayan Cortés', p: 'B', o: 75, a: 31, num: 23 },
    { name: 'Gabriel Arias', p: 'B', o: 74, a: 39, num: 12 },
    { name: 'Lawrence Vigouroux', p: 'B', o: 72, a: 32, num: 1 },
    { name: 'Paulo Díaz', p: 'O', o: 78, a: 32, num: 5 },
    { name: 'Mauricio Isla', p: 'O', o: 73, a: 38, num: 4 },
    { name: 'Igor Lichnovsky', p: 'O', o: 74, a: 32, num: 16 },
    { name: 'Benjamín Kuscevic', p: 'O', o: 73, a: 30, num: 2 },
    { name: 'Thomas Galdames', p: 'O', o: 72, a: 27, num: 6 },
    { name: 'Erick Pulgar', p: 'P', o: 76, a: 32, num: 13 },
    { name: 'Marcelino Núñez', p: 'P', o: 75, a: 26, num: 7 },
    { name: 'Rodrigo Echeverría', p: 'P', o: 74, a: 31, num: 18 },
    { name: 'Diego Valdés', p: 'P', o: 76, a: 32, num: 15 },
    { name: 'Darío Osorio', p: 'N', o: 75, a: 22, num: 8 },
    { name: 'Alexis Sánchez', p: 'N', o: 79, a: 38, num: 10 },
    { name: 'Eduardo Vargas', p: 'N', o: 74, a: 37, num: 11 },
    { name: 'Ben Brereton Díaz', p: 'N', o: 75, a: 27, num: 22 },
    { name: 'Víctor Dávila', p: 'N', o: 74, a: 29, num: 9 },
    { name: 'Arturo Vidal', p: 'P', o: 74, a: 39, num: 23 },
  ],
  // Kanada
  CA: [
    { name: 'Maxime Crépeau', p: 'B', o: 74, a: 32, num: 16 },
    { name: 'Dayne St. Clair', p: 'B', o: 74, a: 29, num: 1 },
    { name: 'Tom McGill', p: 'B', o: 68, a: 26, num: 18 },
    { name: 'Alphonso Davies', p: 'O', o: 84, a: 26, num: 19 },
    { name: 'Alistair Johnston', p: 'O', o: 77, a: 28, num: 2 },
    { name: 'Moïse Bombito', p: 'O', o: 76, a: 26, num: 15 },
    { name: 'Derek Cornelius', p: 'O', o: 75, a: 29, num: 13 },
    { name: 'Kamal Miller', p: 'O', o: 72, a: 29, num: 4 },
    { name: 'Stephen Eustáquio', p: 'P', o: 79, a: 30, num: 7 },
    { name: 'Jonathan Osorio', p: 'P', o: 74, a: 34, num: 21 },
    { name: 'Jacob Shaffelburg', p: 'N', o: 73, a: 27, num: 14 },
    { name: 'Cyle Larin', p: 'N', o: 76, a: 31, num: 9 },
    { name: 'Richie Laryea', p: 'O', o: 73, a: 31, num: 22 },
  ],
  // Meksyk
  MX: [
    { name: 'Luis Malagón', p: 'B', o: 77, a: 29, num: 1 },
    { name: 'Guillermo Ochoa', p: 'B', o: 75, a: 41, num: 13 },
    { name: 'Raúl Rangel', p: 'B', o: 73, a: 26, num: 12 },
    { name: 'Edson Álvarez', p: 'P', o: 81, a: 29, num: 4 },
    { name: 'César Montes', p: 'O', o: 77, a: 29, num: 3 },
    { name: 'Jesús Gallardo', p: 'O', o: 74, a: 32, num: 23 },
    { name: 'Jorge Sánchez', p: 'O', o: 74, a: 29, num: 2 },
    { name: 'Israel Reyes', p: 'O', o: 74, a: 26, num: 15 },
    { name: 'Luis Romo', p: 'P', o: 75, a: 31, num: 7 },
    { name: 'Luis Chávez', p: 'P', o: 76, a: 30, num: 24 },
    { name: 'Orbelín Pineda', p: 'P', o: 77, a: 30, num: 17 },
    { name: 'Erick Sánchez', p: 'P', o: 74, a: 27, num: 14 },
    { name: 'Hirving Lozano', p: 'N', o: 78, a: 31, num: 22 },
    { name: 'Alexis Vega', p: 'N', o: 75, a: 29, num: 10 },
    { name: 'Uriel Antuna', p: 'N', o: 74, a: 29, num: 15 },
    { name: 'Henry Martín', p: 'N', o: 75, a: 34, num: 21 },
  ],
  // Egipt
  EG: [
    { name: 'Mohamed El Shenawy', p: 'B', o: 77, a: 38, num: 1 },
    { name: 'Mohamed Awad', p: 'B', o: 73, a: 34, num: 16 },
    { name: 'Oufa Shobeir', p: 'B', o: 71, a: 26, num: 23 },
    { name: 'Mohamed Abdelmonem', p: 'O', o: 77, a: 27, num: 24 },
    { name: 'Ahmed Hegazi', p: 'O', o: 74, a: 35, num: 6 },
    { name: 'Mohamed Hany', p: 'O', o: 73, a: 30, num: 3 },
    { name: 'Rami Rabia', p: 'O', o: 73, a: 33, num: 5 },
    { name: 'Ahmed Fatouh', p: 'O', o: 73, a: 28, num: 13 },
    { name: 'Hamdy Fathy', p: 'P', o: 74, a: 32, num: 14 },
    { name: 'Emam Ashour', p: 'P', o: 76, a: 28, num: 8 },
    { name: 'Marwan Attia', p: 'P', o: 73, a: 28, num: 19 },
    { name: 'Mohamed Elneny', p: 'P', o: 74, a: 34, num: 17 },
    { name: 'Zizo', p: 'N', o: 77, a: 30, num: 25 },
    { name: 'Trézéguet', p: 'N', o: 77, a: 32, num: 7 },
    { name: 'Mostafa Mohamed', p: 'N', o: 77, a: 29, num: 19 },
    { name: 'Ibrahim Adel', p: 'N', o: 74, a: 25, num: 20 },
    { name: 'Ramadan Sobhi', p: 'N', o: 73, a: 29, num: 18 },
    { name: 'Omar Kamal', p: 'O', o: 72, a: 33, num: 2 },
    { name: 'Yasser Ibrahim', p: 'O', o: 72, a: 33, num: 4 },
    { name: 'Nasser Maher', p: 'P', o: 72, a: 29, num: 21 },
  ],
  // Tunezja
  TN: [
    { name: 'Aymen Dahmen', p: 'B', o: 73, a: 29, num: 16 },
    { name: 'Bechir Ben Saïd', p: 'B', o: 72, a: 32, num: 1 },
    { name: 'Amenallah Memmiche', p: 'B', o: 70, a: 22, num: 22 },
    { name: 'Yassine Meriah', p: 'O', o: 73, a: 33, num: 4 },
    { name: 'Dylan Bronn', p: 'O', o: 73, a: 31, num: 6 },
    { name: 'Wajdi Kechrida', p: 'O', o: 71, a: 31, num: 21 },
    { name: 'Nader Ghandri', p: 'O', o: 71, a: 31, num: 15 },
    { name: 'Aïssa Laïdouni', p: 'P', o: 75, a: 30, num: 14 },
    { name: 'Mohamed Ali Ben Romdhane', p: 'P', o: 74, a: 27, num: 15 },
    { name: 'Hannibal Mejbri', p: 'P', o: 73, a: 23, num: 10 },
    { name: 'Hamza Rafia', p: 'P', o: 72, a: 27, num: 8 },
    { name: 'Youssef Msakni', p: 'N', o: 73, a: 36, num: 7 },
    { name: 'Seifeddine Jaziri', p: 'N', o: 72, a: 33, num: 19 },
    { name: 'Naïm Sliti', p: 'N', o: 72, a: 34, num: 23 },
    { name: 'Elias Achouri', p: 'N', o: 74, a: 27, num: 9 },
  ],
  // Albania
  AL: [
    { name: 'Thomas Strakosha', p: 'B', o: 76, a: 31, num: 1 },
    { name: 'Etrit Berisha', p: 'B', o: 73, a: 37, num: 12 },
    { name: 'Elhan Kastrati', p: 'B', o: 71, a: 29, num: 23 },
    { name: 'Elseid Hysaj', p: 'O', o: 74, a: 32, num: 4 },
    { name: 'Mario Mitaj', p: 'O', o: 74, a: 23, num: 3 },
    { name: 'Marash Kumbulla', p: 'O', o: 74, a: 26, num: 13 },
    { name: 'Jasir Asani', p: 'N', o: 73, a: 31, num: 9 },
    { name: 'Nedim Bajrami', p: 'P', o: 75, a: 27, num: 10 },
    { name: 'Armando Broja', p: 'N', o: 76, a: 25, num: 11 },
    { name: 'Rey Manaj', p: 'N', o: 74, a: 29, num: 7 },
    { name: 'Myrto Uzuni', p: 'N', o: 74, a: 31, num: 11 },
    { name: 'Taulant Seferi', p: 'N', o: 72, a: 30, num: 15 },
  ],
  // Gruzja
  GE: [
    { name: 'Giorgi Loria', p: 'B', o: 71, a: 40, num: 1 },
    { name: 'Luka Gugeshashvili', p: 'B', o: 70, a: 27, num: 12 },
    { name: 'Guram Kashia', p: 'O', o: 73, a: 39, num: 4 },
    { name: 'Otar Kakabadze', p: 'O', o: 73, a: 31, num: 2 },
    { name: 'Lasha Dvali', p: 'O', o: 72, a: 31, num: 3 },
    { name: 'Giorgi Gvelesiani', p: 'O', o: 72, a: 35, num: 15 },
    { name: 'Irakli Azarov', p: 'O', o: 72, a: 24, num: 16 },
    { name: 'Otar Kiteishvili', p: 'P', o: 76, a: 30, num: 17 },
    { name: 'Giorgi Kochorashvili', p: 'P', o: 75, a: 27, num: 6 },
    { name: 'Giorgi Chakvetadze', p: 'P', o: 75, a: 27, num: 10 },
    { name: 'Zuriko Davitashvili', p: 'N', o: 76, a: 25, num: 9 },
    { name: 'Budu Zivzivadze', p: 'N', o: 74, a: 32, num: 8 },
    { name: 'Nika Kvekveskiri', p: 'P', o: 71, a: 34, num: 16 },
  ],
  // Finlandia
  FI: [
    { name: 'Jesse Joronen', p: 'B', o: 73, a: 33, num: 12 },
    { name: 'Viljami Sinisalo', p: 'B', o: 71, a: 25, num: 23 },
    { name: 'Robert Ivanov', p: 'O', o: 72, a: 32, num: 4 },
    { name: 'Arttu Hoskonen', p: 'O', o: 71, a: 29, num: 5 },
    { name: 'Nikolai Alho', p: 'O', o: 71, a: 33, num: 17 },
    { name: 'Jere Uronen', p: 'O', o: 72, a: 32, num: 18 },
    { name: 'Rasmus Schüller', p: 'P', o: 72, a: 35, num: 11 },
    { name: 'Kaan Kairinen', p: 'P', o: 74, a: 28, num: 14 },
    { name: 'Robin Lod', p: 'P', o: 74, a: 33, num: 8 },
    { name: 'Teemu Pukki', p: 'N', o: 74, a: 36, num: 10 },
    { name: 'Joel Pohjanpalo', p: 'N', o: 76, a: 32, num: 20 },
    { name: 'Marcus Forss', p: 'N', o: 72, a: 27, num: 9 },
  ],
  // Irlandia Płn.
  NI: [
    { name: 'Bailey Peacock-Farrell', p: 'B', o: 72, a: 30, num: 1 },
    { name: 'Pierce Charles', p: 'B', o: 68, a: 21, num: 12 },
    { name: 'Paddy McNair', p: 'O', o: 73, a: 31, num: 17 },
    { name: 'Ciaron Brown', p: 'O', o: 71, a: 28, num: 20 },
    { name: 'Shea Charles', p: 'P', o: 74, a: 23, num: 6 },
    { name: 'George Saville', p: 'P', o: 72, a: 33, num: 8 },
    { name: 'Isaac Price', p: 'P', o: 73, a: 23, num: 14 },
    { name: 'Dion Charles', p: 'N', o: 72, a: 31, num: 10 },
    { name: 'Josh Magennis', p: 'N', o: 70, a: 36, num: 21 },
  ],
  // Japonia — ensure GK depth
  JP: [
    { name: 'Zion Suzuki', p: 'B', o: 77, a: 24, num: 23 },
    { name: 'Keisuke Osako', p: 'B', o: 73, a: 27, num: 1 },
    { name: 'Kosei Tani', p: 'B', o: 72, a: 26, num: 12 },
  ],
  // Szwecja — ensure GK depth
  SE: [
    { name: 'Viktor Johansson', p: 'B', o: 75, a: 28, num: 1 },
    { name: 'Robin Olsen', p: 'B', o: 74, a: 36, num: 12 },
  ],
  // Norwegia — ensure GK depth
  NO: [
    { name: 'Ørjan Nyland', p: 'B', o: 76, a: 36, num: 1 },
    { name: 'Egil Selvik', p: 'B', o: 73, a: 29, num: 12 },
  ],
  // Kosowo — ensure GK depth
  XK: [
    { name: 'Amir Saipi', p: 'B', o: 73, a: 26, num: 16 },
    { name: 'Visar Bekaj', p: 'B', o: 71, a: 29, num: 12 },
  ],
  // Urugwaj — ensure GK depth
  UY: [
    { name: 'Sergio Rochet', p: 'B', o: 78, a: 33, num: 1 },
    { name: 'Franco Israel', p: 'B', o: 74, a: 26, num: 23 },
    { name: 'Santiago Mele', p: 'B', o: 74, a: 29, num: 12 },
  ],
  // Australia — complete real midfield & depth
  AU: [
    { name: 'Jackson Irvine', p: 'P', o: 75, a: 33, num: 22 },
    { name: "Aiden O'Neill", p: 'P', o: 73, a: 28, num: 13 },
    { name: 'Connor Metcalfe', p: 'P', o: 73, a: 27, num: 14 },
    { name: 'Riley McGree', p: 'P', o: 73, a: 28, num: 10 },
    { name: 'Craig Goodwin', p: 'N', o: 74, a: 35, num: 23 },
    { name: 'Cameron Burgess', p: 'O', o: 72, a: 31, num: 4 },
  ],
};

function makeId(nationCode: string, idx: number): number {
  const c1 = nationCode.charCodeAt(0) || 65;
  const c2 = nationCode.charCodeAt(1) || 65;
  return 900000 + ((c1 - 65) * 26 + (c2 - 65)) * 100 + idx;
}

export function getSupplementalNationPlayers(
  nationCode: string,
  natName: string
): Player[] {
  const raw = RAW_SUPPLEMENTAL[nationCode] || [];
  return raw.map((r, idx) => ({
    id: makeId(nationCode, idx),
    n: r.name,
    p: r.p,
    o: r.o,
    pot: r.a <= 23 ? Math.min(92, r.o + 6) : r.a <= 27 ? Math.min(90, r.o + 2) : r.o,
    a: r.a,
    f: 92,
    m: 78,
    inj: 0,
    num: r.num,
    g: 0,
    as: 0,
    nat: natName,
    cappedFor: nationCode,
  }));
}

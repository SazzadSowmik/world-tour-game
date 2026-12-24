/* World Tour: the road.
   150 stops from Dhaka to Makkah, and the special stops with their stories.
   To change a story, edit the text here. {name} becomes the player's name. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Route = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // [name, latitude, longitude]. Stop 1 is the first line.
  const STOPS = [
    ['Dhaka', 23.8, 90.4],
    ['Kolkata', 22.6, 88.4],
    ['Hyderabad', 17.4, 78.5],
    ['Chennai', 13.1, 80.3],
    ['Mumbai', 19.1, 72.9],
    ['Agra', 27.2, 78],
    ['Delhi', 28.6, 77.2],
    ['Srinagar', 34.1, 74.8],
    ['Lahore', 31.5, 74.3],
    ['Karachi', 24.9, 67],
    ['Panaji', 15.5, 73.8],
    ['Malé', 4.2, 73.5],
    ['Colombo', 6.9, 79.9],
    ['Port Blair', 11.7, 92.7],
    ['Yangon', 16.8, 96.2],
    ['Bangkok', 13.8, 100.5],
    ['Kuala Lumpur', 3.1, 101.7],
    ['Singapore', 1.35, 103.8],
    ['Jakarta', -6.2, 106.8],
    ['Denpasar', -8.7, 115.2],
    ['Darwin', -12.5, 130.8],
    ['Broome', -18, 122.2],
    ['Onslow', -21.6, 115.1],
    ['Fremantle', -32.1, 115.8],
    ['Esperance', -33.9, 121.9],
    ['Adelaide', -34.9, 138.6],
    ['Melbourne', -37.8, 145],
    ['Sydney', -33.9, 151.2],
    ['Townsville', -19.3, 146.8],
    ['Port Moresby', -9.4, 147.2],
    ['Koror', 7.3, 134.5],
    ['Manila', 14.6, 121],
    ['Taipei', 25, 121.5],
    ['Osaka', 34.7, 135.5],
    ['Tokyo', 35.7, 139.7],
    ['Seoul', 37.5, 127],
    ['Shanghai', 31.2, 121.5],
    ['Guangzhou', 23.1, 113.3],
    ['Chongqing', 29.6, 106.5],
    ['Lhasa', 29.7, 91.1],
    ['Yarkand', 38.4, 77.2],
    ['Jiuquan', 39.7, 98.5],
    ['Xi\'an', 34.3, 108.9],
    ['Beijing', 39.9, 116.4],
    ['Ulaanbaatar', 47.9, 106.9],
    ['Irkutsk', 52.3, 104.3],
    ['Olekminsk', 60.4, 120.4],
    ['Zhigansk', 66.8, 123.4],
    ['Udachny', 66.4, 112.3],
    ['Boyarka', 70.8, 97.5],
    ['Golchikha', 71.7, 83.5],
    ['Turukhansk', 65.8, 88],
    ['Yeniseysk', 58.5, 92.2],
    ['Novosibirsk', 55, 82.9],
    ['Omsk', 55, 73.4],
    ['Surgut', 61.3, 73.4],
    ['Novy Port', 67.7, 72.9],
    ['Ust-Usa', 66, 56.9],
    ['Lalsk', 60.7, 47.6],
    ['St Petersburg', 59.9, 30.3],
    ['Moscow', 55.8, 37.6],
    ['Volgograd', 48.7, 44.5],
    ['Shalkar', 47.8, 59.6],
    ['Tashkent', 41.3, 69.2],
    ['Kabul', 34.5, 69.2],
    ['Mashhad', 36.3, 59.6],
    ['Tehran', 35.7, 51.4],
    ['Baghdad', 33.3, 44.4],
    ['Ankara', 39.9, 32.9],
    ['Bucharest', 44.4, 26.1],
    ['Athens', 38, 23.7],
    ['Rome', 41.9, 12.5],
    ['Zurich', 47.4, 8.5],
    ['Berlin', 52.5, 13.4],
    ['Paris', 48.9, 2.3],
    ['London', 51.5, -0.1],
    ['Copenhagen', 55.7, 12.6],
    ['Bergen', 60.4, 5.3],
    ['Reykjavik', 64.1, -21.9],
    ['Nuuk', 64.2, -51.7],
    ['Ilulissat', 69.2, -51.1],
    ['Pond Inlet', 72.7, -78],
    ['Iqaluit', 63.7, -68.5],
    ['Ottawa', 45.4, -75.7],
    ['New York', 40.7, -74],
    ['Miami', 25.8, -80.2],
    ['Tampa', 28, -82.5],
    ['Birmingham', 33.5, -86.8],
    ['Chicago', 41.9, -87.6],
    ['Rapid City', 44.1, -103.2],
    ['Salt Lake City', 40.8, -111.9],
    ['San Francisco', 37.8, -122.4],
    ['Phoenix', 33.4, -112.1],
    ['Chihuahua', 28.6, -106],
    ['Mexico City', 19.4, -99.1],
    ['Cancun', 21.2, -86.8],
    ['Havana', 23.1, -82.4],
    ['Kingston', 18, -76.8],
    ['Port of Spain', 10.7, -61.5],
    ['Georgetown', 6.8, -58.2],
    ['Caracas', 10.5, -66.9],
    ['Bogotá', 4.7, -74.1],
    ['Quito', -0.2, -78.5],
    ['Lima', -12, -77],
    ['La Paz', -16.5, -68.1],
    ['Antofagasta', -23.7, -70.4],
    ['Santiago', -33.4, -70.7],
    ['Puerto Montt', -41.5, -73],
    ['Puerto Natales', -51.7, -72.5],
    ['Ushuaia', -54.8, -68.3],
    ['Puerto Madryn', -42.8, -65],
    ['Montevideo', -34.9, -56.2],
    ['Buenos Aires', -34.6, -58.4],
    ['Asunción', -25.3, -57.6],
    ['Rio de Janeiro', -22.9, -43.2],
    ['Belém', -1.5, -48.5],
    ['Recife', -8, -35],
    ['Praia', 14.9, -23.5],
    ['Las Palmas', 28.1, -15.4],
    ['Marrakesh', 31.6, -8],
    ['Tamanrasset', 22.8, 5.5],
    ['Timbuktu', 16.8, -3],
    ['Laayoune', 27.1, -13.2],
    ['Banjul', 13.4, -16.6],
    ['Monrovia', 6.3, -10.8],
    ['Accra', 5.6, -0.2],
    ['Lagos', 6.5, 3.4],
    ['Libreville', 0.4, 9.5],
    ['Lobito', -12.4, 13.5],
    ['Walvis Bay', -22.9, 14.5],
    ['Cape Town', -33.9, 18.4],
    ['Durban', -29.9, 31],
    ['Beira', -19.8, 34.8],
    ['Harare', -17.8, 31],
    ['Lusaka', -15.4, 28.3],
    ['Kisangani', 0.5, 25.2],
    ['Kigali', -1.9, 30],
    ['Dar es Salaam', -6.8, 38.5],
    ['Nairobi', -1.3, 36.8],
    ['Mogadishu', 2, 45.3],
    ['Addis Ababa', 9, 38.8],
    ['Khartoum', 15.6, 32.5],
    ['N\'Djamena', 12.1, 15],
    ['Tripoli', 32.9, 13.2],
    ['Cairo', 30, 31.2],
    ['Tel Aviv', 32.1, 34.8],
    ['Damascus', 33.5, 36.3],
    ['Amman', 32, 35.9],
    ['Madinah', 24.5, 39.6],
    ['Makkah', 21.4, 39.8],
  ];

  // exit: the dice you need to leave (two numbers = you need both, on any turns)
  // rest: turns you miss.  to: the stop you jump to.
  const SPECIAL = {
    6: { exit: [1], story: '400 photos at the Taj Mahal. Eyes closed in all of them. Take them again!' },   // Agra
    10: { to: 24, story: '{name} fell asleep on a cargo ship. Good morning, Australia!' },   // Karachi to Fremantle
    13: { to: 29, story: '{name} went inside a ship to smell the tea. The ship left. More tea?' },   // Colombo to Townsville
    16: { exit: [3], story: 'The tuk-tuk is in a traffic jam. It has not moved since lunch.' },   // Bangkok
    18: { exit: [4], story: '{name} dropped gum on the street. Now {name} must clean the whole street.' },   // Singapore
    21: { to: 34, story: '{name} went for a swim. A crocodile was already swimming. {name} jumped on the first ship out.' },   // Darwin to Osaka
    26: { exit: [3], story: '{name} came to see kangaroos jump. They sleep all day. {name} won’t leave until one jumps.' },   // Adelaide
    28: { exit: [5], story: 'A seagull stole {name}’s chips at the Opera House. {name} won’t leave without them.' },   // Sydney
    31: { to: 20, story: 'Visitors must promise to protect nature. {name} stood on the coral. Goodbye, {name}.' },   // Koror to Denpasar
    35: { exit: [3], story: 'Shinjuku Station has about 200 exits. {name} has tried 46. None of them is the right one.' },   // Tokyo
    37: { to: 42, story: 'The train goes over 300 km an hour. {name} blinked and missed 4 cities.' },   // Shanghai to Jiuquan
    43: { exit: [2], story: '{name} stood very still with the clay soldiers for a photo. The guard locked up, with {name} inside.' },   // Xi'an
    44: { exit: [5], story: 'The Great Wall is over 20,000 km long. {name} said, “Let’s walk all of it!”' },   // Beijing
    48: { to: 64, story: 'In winter, the frozen river is the road. {name} found a truck going south.' },   // Zhigansk to Tashkent
    57: { exit: [1], story: '{name} is waiting for a ship. The sea is frozen. The next ship comes in summer.' },   // Novy Port
    61: { to: 46, story: '{name} got on the Trans-Siberian train to buy a snack. The doors closed. See you in 4 days!' },   // Moscow to Irkutsk
    72: { exit: [2], story: '{name} asked for pineapple on pizza. The cook is so angry that he won’t bring the bill.' },   // Rome
    75: { exit: [5], story: 'The Louvre museum shows about 35,000 things. {name} wants a selfie with every one.' },   // Paris
    76: { exit: [4], story: '{name} joined a long line. Nobody knows what it is for, but nobody wants to lose their place.' },   // London
    79: { to: 84, story: 'Many planes to America stop here. {name} got the last seat to Canada.' },   // Reykjavik to Ottawa
    81: { to: 73, story: '{name} slipped on the ice and hurt a leg. The best ski doctors are in Switzerland.' },   // Ilulissat to Zurich
    85: { exit: [4], story: '{name} took the stairs in the Empire State Building. 1,576 steps. {name} is on step 412.' },   // New York
    86: { to: 97, story: '{name} rented a boat. An alligator was sleeping under the seat. {name} drove very fast.' },   // Miami to Havana
    88: { rest: 1, story: '{name} came to see the Statue of Liberty. This is the small copy. {name} needs a minute.' },   // Birmingham
    96: { exit: [5], story: '{name} fell asleep in the sun. Now {name} is too red to move.' },   // Cancun
    98: { to: 104, story: 'Big cruise ships stop here. {name} got on the wrong one. Nice buffet, though.' },   // Kingston to Lima
    103: { to: 97, story: 'Quito is 2,850 meters high. {name} ran up the stairs. The doctor said, “Go to the beach.”' },   // Quito to Havana
    106: { to: 89, story: 'This is the driest desert on Earth. {name} drank all the water. The first plane out goes to Chicago.' },   // Antofagasta to Chicago
    113: { exit: [4], story: '{name} said football is “just a game”. Now the whole street is explaining why it isn’t.' },   // Buenos Aires
    115: { exit: [2], story: 'It’s carnival. The streets are full of dancers, and no taxi can get through.' },   // Rio de Janeiro
    116: { exit: [6], story: '{name} got a job collecting rubber from trees. It comes out drop by drop. The bucket must be full.' },   // Belém
    118: { to: 122, story: '{name} met a music band from Mali. They were flying home, with one free seat.' },   // Praia to Timbuktu
    121: { exit: [6, 6], story: '{name} turned left at the sand. Then right at the sand. It’s all sand.' },   // Tamanrasset
    124: { to: 110, story: '{name} saw a python in the boat and jumped into another one. It was going to the end of the world.' },   // Banjul to Ushuaia
    126: { exit: [5], story: 'Whose jollof rice is better, Nigeria’s or Ghana’s? Nobody may leave until {name} answers.' },   // Accra
    132: { exit: [2], story: '{name} went to see the hippos. Now one is standing at the hotel door. Nobody tells a hippo to move.' },   // Durban
    136: { to: 139, story: '{name} looked a gorilla in the eyes. Big mistake. {name} ran all the way to Kenya.' },   // Kisangani to Nairobi
    140: { exit: [2], story: 'A camel sat down in front of {name}’s car. It will get up when it wants to.' },   // Mogadishu
    145: { to: 132, story: '{name} got on a bus to the pyramids. It was the Cairo to Cape Town tour.' },   // Cairo to Durban
  };

  const stops = [null].concat(STOPS.map(([name, lat, lon], i) => Object.assign({ no: i + 1, name, lat, lon }, SPECIAL[i + 1])));
  const at = name => stops.findIndex(s => s && s.name === name);
  const exits = {}, jumps = {};
  for (const k in SPECIAL) { if (SPECIAL[k].to) jumps[k] = SPECIAL[k].to; else exits[k] = SPECIAL[k].exit || []; }

  return {
    stops, special: SPECIAL, exits, jumps,
    DHAKA: 1, AGRA: at('Agra'), DELHI: at('Delhi'), SAHARA: at('Tamanrasset'),
    MADINAH: at('Madinah'), MAKKAH: at('Makkah'),
    LAST: at('Makkah') - 7,                               // from here only real rolls: nobody lies their way into Madinah or Makkah
  };
});

/* World Tour: the words on the city cards, one card for every city that holds you.
   city: [the story, told to the reader, the objective]. The dice to leave come from route.js.
   test/rules.test.js checks that every city that holds a player has a card. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Cards = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  return {
    'Agra': ['400 photos at the Taj Mahal. Your eyes are closed in all of them. Take them again!', 'Take one photo with your eyes open.'],
    'Bangkok': ['The tuk-tuk is in a traffic jam. It has not moved since lunch.', 'Move the tuk-tuk. One meter is fine.'],
    'Singapore': ['You dropped gum on the street. Now you must clean the whole street.', 'Clean until you can see your face in the road.'],
    'Adelaide': ['You came to see kangaroos jump. They sleep all day. You won’t leave until one jumps.', 'See one kangaroo jump. Just one.'],
    'Sydney': ['A seagull stole your chips at the Opera House. You won’t leave without them.', 'Get your chips back from the seagull.'],
    'Davao': ['Davao is famous for durian, a very smelly fruit. You have three in your bag. No bus wants you.', 'Find a bus driver with a blocked nose.'],
    'Tokyo': ['Shinjuku Station has about 200 exits. You have tried 46. None of them is the right one.', 'Find the right exit. Only about 154 to go.'],
    'Chengdu': ['Pandas eat about 12 hours a day. You promised to wait until this one is finished.', 'Wait until the panda is full.'],
    'Xi\'an': ['You stood very still with the clay soldiers for a photo. The guard locked up, with you inside.', 'Find a key. The soldiers don’t have one.'],
    'Beijing': ['The Great Wall is over 20,000 km long. You said, “Let’s walk all of it!”', 'Walk to the end of the wall. Or find a bus.'],
    'Novy Port': ['You are waiting for a ship. The sea is frozen. The next ship comes in summer.', 'Stay warm until the ship comes.'],
    'Istanbul': ['The Grand Bazaar has about 4,000 shops. You need one lamp and want to see them all first.', 'Buy one lamp. Only one.'],
    'Rome': ['You asked for pineapple on pizza. The cook is so angry that he won’t bring the bill.', 'Say sorry to the cook and get the bill.'],
    'Paris': ['The Louvre museum shows about 35,000 things. You want a selfie with every one.', 'Take 35,000 selfies. Keep smiling.'],
    'London': ['You joined a long line. Nobody knows what it is for, but nobody wants to lose their place.', 'Get to the front and find out what the line is for.'],
    'Tórshavn': ['There are more sheep than people here. Today all of them are on the road.', 'Get past the sheep. Say please.'],
    'Quebec City': ['The hotel is made of ice, and the bed too. You are under nine blankets and won’t come out.', 'Warm up both feet.'],
    'New York': ['You took the stairs in the Empire State Building. 1,576 steps. You are on step 412.', 'Climb the last 1,164 steps.'],
    'Birmingham': ['You came to see the Statue of Liberty. This is the small copy. You need a minute.', 'Take a photo where it looks big.'],
    'Oaxaca': ['You ate a whole bag of the crunchy snack. It was grasshoppers. You must sit down now.', 'Drink some water. Don’t think about the legs.'],
    'Cancun': ['You fell asleep in the sun. Now you are too red to move.', 'Get to the shade without saying “ouch”.'],
    'Buenos Aires': ['You said football is “just a game”. Now the whole street is explaining why it isn’t.', 'Listen to everybody. Then shout “Goal!”'],
    'Rio de Janeiro': ['It’s carnival. The streets are full of dancers, and no taxi can get through.', 'Dance all the way to a taxi.'],
    'Belém': ['You got a job collecting rubber from trees. It comes out drop by drop. The bucket must be full.', 'Fill the bucket.'],
    'Natal': ['One cashew tree here is bigger than a football field. You walked in and got lost in one tree.', 'Find the way out of the tree.'],
    'Tamanrasset': ['You turned left at the sand. Then right at the sand. It’s all sand.', 'Find something that is not sand.'],
    'Accra': ['Whose jollof rice is better, Nigeria’s or Ghana’s? Nobody may leave until you answer.', 'Give an answer that makes nobody angry.'],
    'Durban': ['You went to see the hippos. Now one is standing at the hotel door. Nobody tells a hippo to move.', 'Wait until the hippo goes home. Be polite.'],
    'Mogadishu': ['A camel sat down in front of your car. It will get up when it wants to.', 'Ask the camel nicely. Then ask again.'],
  };
});

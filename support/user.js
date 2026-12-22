const FAUX_DATA = {
  userId: [1111, 2222, 3333, 4444, 5555],
  firstName: ['Teddy', 'Kate', 'Cleo', 'Zane', 'Lewis', 'Emma', 'Ricky'],
  loginStatus: ['Anonymous', 'Registered', 'Authenticated', 'Registered', 'Authenticated'],
  membershipLevel: ['None', 'Design Rewards VIP', 'Design Rewards Pro', 'Design Rewards', 'Design Rewards VIP'],
  totalPoints: [133, 0, 242, 88, 199],
  nextReward: ['$190', '$200', '$250', "$10", '$28'],
  wishlistItems: [0, '(3)', '(8)', '(14)', '(7)'],
  cartItems: [0, 1, 2, 3, 4, 0, 1, 2],
  zipCode: ['75214', '67110', '90210', '11203', '76104'],
  storeId: ['Texas-Lewisville', 'Texas-Fort Worth', 'Texas-Euless', 'Texas-Alliance', 'Florida-Kissimmee']
}
const colorRandom = () => COLORS[Math.floor(Math.random() * COLORS.length)];
function getRandom(prop, userId){
  if ( userId ) {
    const index = FAUX_DATA.userId.findIndex( d => d === userId);
    return FAUX_DATA[prop][index] || '';
  } else {
    const options = FAUX_DATA[prop];
    return options[(Math.floor(Math.random() * options.length))] || '';
  }
}

export function getData(userId){
  return {
    userId: userId || getRandom('userId'),
    firstName: getRandom('firstName', userId),
    loginStatus: getRandom('loginStatus', userId),
    membershipLevel: getRandom('membershipLevel'),
    totalPoints: getRandom('totalPoints', userId),
    nextReward: getRandom('nextReward', userId),
    wishlistItems: getRandom('wishlistItems', userId),
    cartItems: getRandom('cartItems', userId),
    zipCode: getRandom('zipCode', userId),
    storeId: getRandom('storeId', userId)
  };
}
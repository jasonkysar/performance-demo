const profiles = [
  {
    "userId": 1111,
    "firstName": "Teddy",
    "loginStatus": "Anonymous",
    "membershipLevel": "None",
    "totalPoints": 133,
    "nextReward": "$190",
    "wishlistItems": 0,
    "cartItems": 0,
    "zipCode": "75214",
    "storeId": "Texas-Lewisville"
  },
  {
    "userId": 2222,
    "firstName": "Kate",
    "loginStatus": "Registered",
    "membershipLevel": "Design Rewards VIP",
    "totalPoints": 0,
    "nextReward": "$200",
    "wishlistItems": "(3)",
    "cartItems": 1,
    "zipCode": "67110",
    "storeId": "Texas-Fort Worth"
  },
  {
    "userId": 3333,
    "firstName": "Cleo",
    "loginStatus": "Authenticated",
    "membershipLevel": "Design Rewards Pro",
    "totalPoints": 242,
    "nextReward": "$250",
    "wishlistItems": "(8)",
    "cartItems": 2,
    "zipCode": "90210",
    "storeId": "Texas-Euless"
  },
  {
    "userId": 4444,
    "firstName": "Zane",
    "loginStatus": "Registered",
    "membershipLevel": "Design Rewards",
    "totalPoints": 88,
    "nextReward": "$10",
    "wishlistItems": "(14)",
    "cartItems": 3,
    "zipCode": "11203",
    "storeId": "Texas-Alliance"
  },
  {
    "userId": 5555,
    "firstName": "Lewis",
    "loginStatus": "Authenticated",
    "membershipLevel": "Design Rewards VIP",
    "totalPoints": 199,
    "nextReward": "$28",
    "wishlistItems": "(7)",
    "cartItems": 4,
    "zipCode": "76104",
    "storeId": "Florida-Kissimmee"
  }
];

/** @param {string|number} [id] */
export function getData(id) {
  return profiles.find(profile => profile.userId === Number(id))
    ?? profiles[Math.floor(Math.random() * profiles.length)];
}
